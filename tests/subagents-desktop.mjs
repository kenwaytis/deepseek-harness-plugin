// Exercise the packed bundle in a disposable DSH profile with an offline LLM.
import assert from 'node:assert/strict'
import { mkdtemp, realpath } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
const home = await realpath(process.env.DSH_HOME),
  rel = relative(await realpath(tmpdir()), home)
assert(rel && !rel.startsWith('..') && !rel.startsWith('/'))
const anchor = join(process.env.DSH_INSTALL_DIR, 'package.json'),
  host = createRequire(anchor)
const { loadProfileDirectory, loadLayeredEnv } = host(
  '@deepseek-ai/dsh-app-boot',
)
const { runProfile } = host('@deepseek-ai/dsh/profile-boot'),
  { LlmAdapter } = host('@deepseek-ai/dsh-llm')
const profile = loadProfileDirectory(
  'dsh',
  join(home, 'profiles/desktop'),
  anchor,
)
const { ctx } = await runProfile({
  profile: 'desktop',
  resolvedProfile: { profile, installAnchor: anchor },
  environment: loadLayeredEnv('dsh'),
  patchFiles: [],
  args: ['--no-open', '--host', '127.0.0.1', '--port', '0'],
})
try {
  const handler = ctx.connection.createSharedFetchHandler('/api')
  const api = async (action, params = {}) => {
    const resp = await handler.fetch(
      new Request('http://localhost/api/paidax-subagents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...params }),
      }),
      ctx.connection.browserPeer,
    )
    const text = await resp.text()
    assert.equal(resp.status, 200, text)
    return JSON.parse(text)
  }
  const requests = []
  class Offline extends LlmAdapter {
    async listModels(provider) {
      return [{ provider, id: 'probe', name: 'Probe' }]
    }
    async resolveModel(provider, id) {
      return { provider, id, name: id, contextWindow: 128000 }
    }
    async *stream(req) {
      requests.push(req)
      yield { type: 'block-start', index: 0, blockType: 'text' }
      yield { type: 'text-delta', index: 0, text: 'OK' }
      yield { type: 'block-end', index: 0, block: { type: 'text', text: 'OK' } }
      yield { type: 'finish', reason: { kind: 'stop' } }
    }
  }
  ctx.llm.registerAdapter(['test-offline'], new Offline())
  let state = await api('state')
  assert(state.roles.some((r) => r.id === 'scout'))
  const cwd = await mkdtemp(join(home, 'work-')),
    a = (
      await ctx.agents.create({
        sessionId: `probe-${randomUUID()}`,
        meta: { cwd, agentPreset: 'standard' },
        agentOptions: { provider: 'test-offline', model: 'probe' },
        setup: (c) => ctx.agentPresets.mount(c, 'standard').then(() => {}),
      })
    ).agent
  const call = async (name, args) =>
    (
      await ctx.tools.execute({
        agent: a,
        signal: AbortSignal.timeout(20000),
        calls: [
          {
            type: 'tool-call',
            id: randomUUID(),
            name,
            arguments: JSON.stringify(args),
          },
        ],
      })
    ).results[0].result
  assert.match(
    (await call('list_subagent_presets', {})).content[0].text,
    /scout/,
  )
  assert(ctx.tools.get('subagent', a), 'existing native delegation must remain')
  const override = await call('delegate_subagent', {
    subagent: 'scout',
    task: 'probe',
    tools: ['bash'],
  })
  assert.equal(override.isError, true, 'callers cannot override the preset')
  async function delegate(role, expected) {
    const task = 'Probe ' + randomUUID(),
      res = await call('delegate_subagent', { subagent: role.id, task })
    assert.equal(res.isError, false, JSON.stringify(res))
    await ctx.subagents.waitForTreeWork(a)
    await a.whenIdle()
    const req = requests.find((req) =>
      JSON.stringify(req.messages).includes(task),
    )
    assert(req, 'child model request missing')
    assert.deepEqual(req.tools.map((t) => t.name).sort(), expected.sort())
    assert(
      JSON.stringify(req.systemPrompt ?? req.system ?? req.messages).includes(
        role.prompt.split('\n')[0],
      ),
    )
    return req
  }
  for (const role of state.roles.filter((r) =>
    ['scout', 'commit-log'].includes(r.id),
  )) {
    assert.equal(role.route, null)
    await delegate(role, role.tools)
  }
  if (process.env.PAIDAX_WEB_TEST_ANCHOR) {
    const { chromium } = createRequire(process.env.PAIDAX_WEB_TEST_ANCHOR)(
      'playwright',
    )
    await ctx.settings.mutate('ui-settings-general', [
      { op: 'set', path: ['welcomeNoticeVersion'], value: '2026-09-28.1' },
    ])
    const urls = []
    ctx.emit(
      ctx.webServer,
      'webserver/entry-url',
      ctx.webApp.getAdvertisedUrl(),
      urls,
    )
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        locale: 'zh-CN',
      })
      page.setDefaultTimeout(12000)
      page.on('pageerror', (err) => console.error('Page error:', err.message))
      page.on('console', (m) => {
        if (m.type() === 'error')
          console.error('Client:', m.text().slice(0, 360))
      })
      await page.goto(
        urls.find((u) => new URL(u.url).searchParams.has('token')).url,
      )
      await page.getByRole('button', { name: /^(职位|Roles)$/ }).click()
      const scout = page.locator('.px-card').filter({ hasText: '快速侦查员' })
      await scout.waitFor()
      await scout.click()
      await page.locator('.px-editor[open]').waitFor()
      await page.keyboard.press('Escape')
      if (process.env.PAIDAX_SUBAGENT_SCREENSHOT)
        await page.screenshot({ path: process.env.PAIDAX_SUBAGENT_SCREENSHOT })
      await page
        .locator('.px-roster button')
        .filter({ hasText: '快速侦查员' })
        .click()
      await page.locator('.px-editor[open]').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('.px-editor').waitFor({ state: 'detached' })
      assert.equal(
        await page.locator('[data-slot="sidebar.workspaces"]').isVisible(),
        false,
      )
      await page.locator('.px-roles header button').click()
      const d = page.locator('.px-editor')
      await d.locator('input:not([type=checkbox])').nth(0).fill('Browser probe')
      await d
        .locator('input:not([type=checkbox])')
        .nth(1)
        .fill('browser-' + randomUUID().slice(0, 8))
      await d.locator('textarea').nth(0).fill('Browser description')
      await d.locator('textarea').nth(1).fill('Browser system instruction')
      await d.locator('button:not([type=button])').click()
      await page
        .locator('.px-card')
        .filter({ hasText: 'Browser probe' })
        .last()
        .waitFor()
      await page.locator('.px-editor').waitFor({ state: 'detached' })
      await page.getByRole('button', { name: /^(插件|Plugins)$/ }).click()
      await page.locator('.px-roster').waitFor({ state: 'detached' })
      assert.notEqual(
        await page
          .locator('[data-slot="sidebar.workspaces"]')
          .evaluate((el) => getComputedStyle(el).display),
        'none',
      )
      console.log(
        'PASS: Chromium navigation, roster editing, Escape, create/save, workspace restoration',
      )
    } finally {
      await browser.close()
    }
  }
  state = await api('state')
  const role = {
    id: 'probe-' + randomUUID().slice(0, 8),
    name: 'Probe',
    description: 'Offline test',
    tools: ['grep'],
    prompt: 'SYSTEM_ONLY_MARKER',
    route: { provider: 'test-offline', model: 'explicit-probe' },
  }
  state = await api('create', { revision: state.revision, role })
  const req = await delegate(role, ['grep'])
  assert.equal(req.model, 'explicit-probe')
  role.tools = ['read']
  role.prompt = 'UPDATED_SYSTEM_ONLY_MARKER'
  await api('update', { revision: state.revision, role })
  await delegate(role, ['read'])
  console.log(
    'PASS: owner API, roster, saved routes and revisions, native spawn, prompt and exact child tool sets; no live model requests',
  )
} finally {
  await ctx.fiber.dispose()
}
