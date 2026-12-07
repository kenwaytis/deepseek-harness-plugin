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
const profileName = process.env.PAIDAX_TEST_PROFILE ?? 'desktop'
const profile = loadProfileDirectory(
  'dsh',
  join(home, 'profiles', profileName),
  anchor,
)
const { ctx } = await runProfile({
  profile: profileName,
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
  assert(state.subagents.some((r) => r.id === 'scout'))
  const cwd = await mkdtemp(join(home, 'work-')),
    createAgent = async (preset) => (
      await ctx.agents.create({
        sessionId: `probe-${randomUUID()}`,
        meta: { cwd, agentPreset: preset },
        agentOptions: { provider: 'test-offline', model: 'probe' },
        setup: (c) => ctx.agentPresets.mount(c, preset).then(() => {}),
      })
    ).agent,
    a = await createAgent('standard')
  const call = async (name, args, agent = a) =>
    (
      await ctx.tools.execute({
        agent,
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
  const blocked = ['subagent', 'subagent_fork', 'workflow', 'list_subagent_models']
  for (const name of blocked) {
    assert.equal(ctx.tools.get(name, a), undefined, name)
    const rejected = await call(name, {})
    assert.equal(rejected.isError, true, name)
    assert.match(JSON.stringify(rejected), /UNKNOWN_TOOL|unknown tool/i)
  }
  assert(ctx.tools.get('send_message', a))
  const plain = []
  for (const preset of ['cordis', 'minimal', ...(process.argv.includes('--paidax') ? ['paidax'] : [])]) {
    const agent = await createAgent(preset)
    assert(ctx.tools.get('delegate_subagent', agent), preset)
    for (const name of blocked) assert.equal(ctx.tools.get(name, agent), undefined, preset)
    if (preset !== 'cordis') plain.push(agent)
  }
  const alias = 'custom_worker'
  const unregister = await ctx.agentPresets.register({
    id: 'probe-alias', plugins: [{ id: 'worker', name: '@deepseek-ai/dsh-tool-subagent', config: { provider: 'spawn', toolName: alias } }],
  })
  const custom = await createAgent('probe-alias')
  assert.equal(ctx.tools.get(alias, custom), undefined)
  const ptc = await createAgent('ptc')
  async function checkBindings(expected) {
    const result = await call('run_code', {
      code: `console.log([${['subagent', 'subagent_fork', 'delegate_subagent'].map(n => `typeof tools.${n}`).join(',')}].join('/'))`,
      description: 'Check subagent delegation bindings',
    }, ptc)
    assert.equal(result.isError, false, JSON.stringify(result))
    assert.match(result.content[0].text, expected)
  }
  await checkBindings(/undefined\/undefined\/function/)
  const override = await call('delegate_subagent', {
    subagent: 'scout',
    task: 'probe',
    tools: ['bash'],
  })
  assert.equal(override.isError, true, 'callers cannot override the preset')
  async function delegate(subagent, expected) {
    const task = 'Probe ' + randomUUID(),
      res = await call('delegate_subagent', { subagent: subagent.id, task })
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
        subagent.prompt.split(/\r?\n/)[0],
      ),
    )
    return req
  }
  for (const subagent of state.subagents.filter((r) =>
    ['scout', 'commit-log'].includes(r.id),
  )) {
    assert.equal(subagent.route, null)
    await delegate(subagent, subagent.tools)
  }
  if (process.env.PAIDAX_WEB_TEST_ANCHOR) {
    const { chromium } = createRequire(process.env.PAIDAX_WEB_TEST_ANCHOR)(
      'playwright',
    )
    await ctx.settings.mutate('ui-settings-general', [
      { op: 'set', path: ['welcomeNoticeVersion'], value: '2026-09-28.1' },
    ])
    const url = ctx.connection.authenticatedUrl(ctx.webApp.getAdvertisedUrl())
    const browser = await chromium.launch({ executablePath: process.env.PAIDAX_CHROMIUM })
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
      await page.goto(url)
      await page.getByRole('button', { name: 'subagents', exact: true }).click()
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
      await page.locator('.px-subagents header button').click()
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
  const subagent = {
    id: 'probe-' + randomUUID().slice(0, 8),
    name: 'Probe',
    description: 'Offline test',
    tools: ['grep'],
    prompt: 'SYSTEM_ONLY_MARKER',
    route: { provider: 'test-offline', model: 'explicit-probe' },
  }
  state = await api('create', { revision: state.revision, subagent })
  const req = await delegate(subagent, ['grep'])
  assert.equal(req.model, 'explicit-probe')
  const grepOnly = await createAgent(`paidax-subagent-${subagent.id}`)
  const sibling = await call('glob', { pattern: '*' }, grepOnly)
  assert.equal(sibling.isError, true)
  assert.match(JSON.stringify(sibling), /UNKNOWN_TOOL|unknown tool/i)
  subagent.tools = ['read']
  subagent.prompt = 'UPDATED_SYSTEM_ONLY_MARKER'
  await api('update', { revision: state.revision, subagent })
  await delegate(subagent, ['read'])
  // Direct dispatch must enforce the same list as the model-facing schema.
  const restricted = await createAgent(`paidax-subagent-${subagent.id}`)
  const denied = await call('list_subagent_presets', {}, restricted)
  assert.equal(denied.isError, true)
  assert.match(JSON.stringify(denied), /UNKNOWN_TOOL|unknown tool/i)
  const runtime = [...ctx.registry.values()].find(r => r.name === 'paidax-subagents')
  const [fiber] = runtime.fibers
  await fiber.dispose()
  for (const name of blocked) assert(ctx.tools.get(name, a), name)
  assert.equal(ctx.tools.get('delegate_subagent', a), undefined)
  await checkBindings(/function\/function\/undefined/)
  for (const agent of plain) {
    assert.equal(ctx.tools.get('delegate_subagent', agent), undefined)
    assert.equal(ctx.tools.get('subagent', agent), undefined)
  }
  assert(ctx.tools.get(alias, custom))
  // Re-enable with the same live Agents: neither a new session nor a preset
  // rewrite should be necessary to reapply the restriction.
  const subagentsPlugin = createRequire(join(home, 'profiles', profileName, 'package.json'))('@paidax/dsh-subagents')
  const reload = ctx.plugin(subagentsPlugin)
  await reload
  assert(ctx.tools.get('delegate_subagent', a))
  assert.equal(ctx.tools.get(alias, custom), undefined)
  await checkBindings(/undefined\/undefined\/function/)
  await reload.dispose()
  await unregister()
  console.log(
    'PASS: reversible takeover on Standard and PTC, control tools preserved, owner API, roster, saved routes and revisions, native spawn, prompt and exact child tool sets; no live model requests',
  )
} finally {
  await ctx.fiber.dispose()
}
