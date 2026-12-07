// Run from a disposable built Harness checkout, as apps/web/tests/paidax-bundles.e2e.ts.
import { mkdtemp, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { basename, join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { chromium } from 'playwright'
import { launchWebScaffold } from './scaffold.ts'
import { openSettings, newEnglishPage } from './support.ts'

it('loads alpha.3 model-center bundles, preserves subscription settings and edits messages in a new branch', async () => {
  const root = process.env.PAIDAX_PLUGIN_ROOT!
  const packages = ['appearance', 'chatgpt', 'model-center', 'subscription-quota', 'discuss', 'todo', 'reader', 'message-actions', 'paidax-agent', 'subagents', 'session-delete', 'session-phosphor', 'source-control'].map((n) => ({
    dir: join(root, n),
    enabled: true,
  }))
  const scaffold = await launchWebScaffold({ profile: { packages } })
  const original = globalThis.fetch
  const requests: Record<string, unknown>[] = []
  const tasks = ['代码', '测试'].map((content) => ({
    content,
    status: 'in_progress',
  }))
  const replay = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url === 'https://auth.openai.com/api/accounts/oauth/token') {
        expect(String(init?.body)).toContain('code_verifier=')
        return Response.json({
          access_token: 'subscription-test',
          id_token: 'test',
          refresh_token: 'refresh-test',
          expires_in: 3600,
          scope: 'chatgpt.tokens.use.direct',
        })
      }
      if (url === 'https://api.openai.com/v1/models') {
        expect(new Headers(init?.headers).get('authorization')).toBe(
          'Bearer subscription-test',
        )
        return Response.json({
          models: [
            {
              slug: 'gpt-6.2-sol',
              display_name: 'GPT-6.2 Sol',
              visibility: 'list',
            },
          ],
        })
      }
      if (url === 'https://api.openai.com/v1/responses') {
        const req = new Request(input, init)
        const body = await req.json()
        // The Host can also request a session title; only Agent steps carry tools.
        if (body.tools?.length) requests.push(body)
        const n = requests.length
        const fn = !body.tools?.length ? null : n === 1 ? 'todo_write' : n === 3 ? 'todo_read' : null
        const item = fn
          ? {
              type: 'function_call',
              id: `fc_${n}`,
              call_id: `call_${n}`,
              name: fn,
              arguments:
                fn === 'todo_write' ? JSON.stringify({ todos: tasks }) : '{}',
            }
          : {
              type: 'message',
              id: `m_${n}`,
              role: 'assistant',
              content: [
                { type: 'output_text', text: '已检查。', annotations: [] },
              ],
            }
        const response = {
          id: `r_${n}`,
          status: 'completed',
          output: [item],
          usage: { input_tokens: 10, output_tokens: 5, total_tokens: 15 },
        }
        const events = [
          { type: 'response.created', response: { id: response.id } },
          { type: 'response.output_item.added', output_index: 0, item },
          { type: 'response.output_item.done', output_index: 0, item },
          { type: 'response.completed', response },
        ]
        return new Response(
          events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''),
          { headers: { 'content-type': 'text/event-stream' } },
        )
      }
      return original(input, init)
    })
  try {
    expect(scaffold.ctx.web.listProviders().fetch.map((x) => x.id)).toContain(
      'paidax-http-reader',
    )
    expect(scaffold.ctx.tools.get('todo_read')?.name).toBe('todo_read')
    expect(scaffold.ctx.tools.get('subscription_quota')?.name).toBe('subscription_quota')
    expect(await (await scaffold.hostFetch('/api/paidax-session-delete')).json()).toMatchObject({ enabled: true })
    const account = async (action: string, args: object = {}) => {
      const res = await scaffold.hostFetch('/api/paidax-chatgpt/account', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, ...args }),
      })
      expect(res.status).toBe(200)
      return res.json()
    }
    expect(await account('state')).toMatchObject({
      connected: false,
      busy: false,
      models: [],
    })
    const browser = await chromium.launch({ executablePath: process.env.PAIDAX_CHROMIUM })
    try {
      const page = await newEnglishPage(browser)
      const clientErrors: string[] = []
      page.on('pageerror', error => clientErrors.push(error.message))
      await page.goto(scaffold.authenticatedUrl)
      await openSettings(page, 'en')
      const light = page.locator('.paidax-appearance-select').first()
      await light.selectOption('claude-paper')
      await expect.poll(() => light.inputValue()).toBe('claude-paper')
      await light.selectOption('default')
      await page
        .getByRole('dialog', { name: 'Settings', exact: true })
        .getByRole('button', { name: 'Models', exact: true })
        .click()
      await page.locator('.pmc-connections > summary').click()
      const chatCard = page.locator('.pmc-channel').filter({ has: page.getByRole('heading', { name: 'ChatGPT subscription' }) })
      const login = chatCard.getByRole('button', { name: 'Sign in', exact: true }),
        link = chatCard.getByRole('link', { name: 'Open authorization page' })
      await login.click()
      await link.waitFor()
      await chatCard.getByRole('button', { name: 'Cancel', exact: true }).click()
      await login.waitFor()
      await login.click()
      await link.waitFor()
      const url = new URL((await link.getAttribute('href'))!)
      expect(url.origin).toBe('https://auth.openai.com')
      const callback = new URL(url.searchParams.get('redirect_uri')!)
      callback.search = new URLSearchParams({
        code: 'fixture',
        client_id: 'fixture-client',
        state: url.searchParams.get('state')!,
      }).toString()
      expect((await original(callback)).status).toBe(200)
      await page.getByRole('button', { name: 'Model details GPT-6.2 Sol' }).click()
      const fast = page.getByRole('switch', { name: 'Default Fast', exact: true })
      await fast.click()
      await expect.poll(() => fast.isChecked()).toBe(true)
      await expect
        .poll(async () => (await account('state')).models)
        .toMatchObject([
          {
            id: 'gpt-6.2-sol',
            fast: false, // legacy channel value is not the new model-center default
            contextWindow: 272000,
            efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
          },
        ])
      const budget = page.getByRole('spinbutton', { name: 'Context budget' })
      await budget.fill('1050000')
      await page.locator('.pmc-capabilities').getByRole('button', { name: 'Save', exact: true }).click()
      await expect
        .poll(async () => (await account('state')).models[0].contextWindow)
        .toBe(1050000)
      const low = page.locator('.pmc-capabilities').getByRole('button', { name: 'Low', exact: true })
      await low.click()
      await expect
        .poll(async () => (await account('state')).models[0].efforts)
        .toEqual(['medium', 'high', 'xhigh', 'max'])
      const info = await scaffold.ctx.llm.resolveModelInfo(
        'paidax-chatgpt',
        'gpt-6.2-sol',
      )
      expect(info.context.contextWindow).toBe(1050000)
      expect(info.reasoning?.efforts.map((x) => x.id)).toEqual([
        'medium',
        'high',
        'xhigh',
        'max',
      ])
      expect(await scaffold.ctx.llm.listModels('paidax-chatgpt')).toMatchObject(
        [{ id: 'gpt-6.2-sol' }],
      )
      await scaffold.ctx.pluginManager.setBundleEnabled(
        '@paidax/dsh-chatgpt',
        false,
      )
      await expect
        .poll(
          async () =>
            (
              await scaffold.hostFetch('/api/paidax-chatgpt/account', {
                method: 'POST',
              })
            ).status,
        )
        .not.toBe(200)
      await scaffold.ctx.pluginManager.setBundleEnabled(
        '@paidax/dsh-chatgpt',
        true,
      )
      await expect
        .poll(async () => await account('state'))
        .toMatchObject({
          connected: true,
          models: [
            {
              id: 'gpt-6.2-sol',
              fast: false,
              contextWindow: 1050000,
              efforts: ['medium', 'high', 'xhigh', 'max'],
            },
          ],
        })
      const ctx = scaffold.ctx
      const handle = await ctx.agents.create({
        sessionId: 'paidax-e2e',
        meta: { cwd: scaffold.workspaceCwd },
        agentOptions: {
          provider: 'paidax-chatgpt',
          model: 'gpt-6.2-sol',
          reasoningEffort: 'high',
        },
        setup: (c) =>
          ctx.agentPresets.mount(c, 'standard').then(() => undefined),
      })
      try {
        for (const task of ['设计实现', '继续检查']) {
          const settled = scaffold.whenTurnSettled(15000)
          expect(
            (
              await ctx.commands.execute(
                handle.agent,
                `/discuss ${task}`,
                [],
                new AbortController().signal,
              )
            )?.result.kind,
          ).toBe('success')
          await settled
        }
        expect(requests).toHaveLength(4)
        expect(
          requests.every(
            (r) =>
              r.service_tier === 'priority' &&
              r.store === false &&
              (r.reasoning as { effort: string })?.effort === 'high',
          ),
        ).toBe(true)
        const projection = ctx.sessionProjections.snapshot(
          handle.agent.session,
        ).values
        expect(projection.todos).toBeNull()
        expect(projection.paidaxTodos).toEqual(tasks)
        expect(JSON.stringify(requests[3].input)).toContain('代码')
        expect(
          handle.agent.session
            .snapshotEvents()
            .filter((x) => x.type === 'tool/result')
            .map((x) => x.data.isError),
        ).not.toContain(true)
      } finally {
        await handle.dispose()
      }
      await account('capability', { model: 'gpt-6.2-sol', field: 'reset' })
      expect((await account('state')).models[0]).toMatchObject({
        fast: false,
        custom: false,
        contextWindow: 272000,
        efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
      })
      // Exercise the session remote namespace, not just plugin mounting.
      const cwd = await mkdtemp(join(scaffold.workspaceCwd, 'message-actions-'))
      execFileSync('git', ['init', '--quiet', cwd])
      await writeFile(join(cwd, 'sidebar-probe.txt'), 'sidebar probe\n')
      await ctx.workspaceController.create({ path: cwd })
      await page.keyboard.press('Escape')
      await page.reload()
      await page.getByText(basename(cwd), { exact: true }).first().click()
      await page.locator('.pmc-pill').click()
      const teamEntry = page.locator('.pmc-pop [data-model-menu-pane="agent-team"]')
      await teamEntry.click()
      await page.locator('.pmc-pop').getByRole('switch').waitFor()
      await page.keyboard.press('Escape')
      await expect.poll(() => teamEntry.evaluate(el => el === document.activeElement)).toBe(true)
      if (await page.locator('.pmc-model-link').getAttribute('aria-expanded') !== 'true') await page.locator('.pmc-model-link').click()
      await page.locator('.pmc-choice').filter({ hasText: 'GPT-6.2 Sol' }).click()
      await page.keyboard.press('Escape')
      const composer = page.locator('[data-composer-input][contenteditable=true]')
      const quota = page.getByRole('button', { name: 'Plan quota', exact: true })
      await quota.click()
      await page.getByRole('dialog', { name: 'ChatGPT plan quota' }).getByRole('button', { name: 'Authorize quota access' }).waitFor()
      await page.keyboard.press('Escape')
      await page.getByRole('dialog', { name: 'ChatGPT plan quota' }).waitFor({ state: 'hidden' })
      await composer.fill('Message before fork')
      await composer.press('Enter')
      const actions = page.locator('.pma-row[data-user=true]').last()
      await actions.getByRole('button', { name: 'Edit', exact: true }).click()
      const editor = page.locator('.pma-editor')
      await editor.getByRole('textbox').fill('Edited alpha3 test')
      await editor.getByRole('button', { name: 'Send', exact: true }).click()
      await editor.waitFor({ state: 'detached' })
      const edited = page.locator('[data-chat-flow]').getByText('Edited alpha3 test', { exact: true })
      await edited.waitFor()
      const workspaceRow = page.getByRole('treeitem', { name: basename(cwd), exact: true })
      if (await workspaceRow.getAttribute('aria-expanded') !== 'true') await workspaceRow.click()
      await expect.poll(() => page.locator('.paidax-delete-session').count()).toBeGreaterThan(0)
      await page.locator('[data-sidebar-right-expand]').click()
      await page.locator('[data-sidebar-right-guide-entry="paidax-source-control"]').click()
      await page.getByRole('region', { name: 'Source control', exact: true }).getByText('sidebar-probe.txt', { exact: true }).waitFor()
      const colors = await page.evaluate(() => {
        const row = document.createElement('div')
        row.setAttribute('role', 'treeitem')
        row.dataset.rowKey = 'session:phosphor-style-probe'
        row.style.transition = 'none'
        row.innerHTML = '<span><span data-state="done" aria-hidden="true"></span><span>probe</span></span>'
        document.body.append(row)
        try {
          const done = getComputedStyle(row).backgroundColor
          row.querySelector('[data-state]')!.setAttribute('data-state', 'error')
          return [done, getComputedStyle(row).backgroundColor]
        } finally { row.remove() }
      })
      expect(colors[0]).not.toBe('rgba(0, 0, 0, 0)')
      expect(colors[1]).not.toBe(colors[0])
      expect(clientErrors).toEqual([])
      await actions.getByRole('button', { name: 'Delete', exact: true }).click()
      await edited.waitFor({ state: 'detached' })
      await account('disconnect')
      expect(await scaffold.ctx.llm.listModels('paidax-chatgpt')).toEqual([])
    } finally {
      await browser.close()
    }
  } finally {
    replay.mockRestore()
    await scaffold.close()
  }
}, 90000)
