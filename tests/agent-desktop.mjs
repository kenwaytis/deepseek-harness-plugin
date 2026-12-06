// Run against the installed tarball in a disposable desktop profile, never the user's DSH_HOME.
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join, resolve, relative } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'

const home = await realpath(process.env.DSH_HOME),
  rel = relative(await realpath(tmpdir()), home)
assert(
  rel && !rel.startsWith('..') && !rel.startsWith('/'),
  'use a temporary DSH_HOME',
)
const installAnchor = resolve(
  process.argv[2],
  'node_modules/@deepseek-ai/dsh/package.json',
)
const hostImport = (id) =>
  import(pathToFileURL(createRequire(installAnchor).resolve(id)))
const { loadProfileDirectory, loadLayeredEnv } = await hostImport(
  '@deepseek-ai/dsh-app-boot',
)
const { runProfile } = await hostImport('@deepseek-ai/dsh/profile-boot')
const { createUserMessage, LlmAdapter } = await hostImport(
  '@deepseek-ai/dsh-llm',
)
process.env.DSH_WEB_SEARCH_PROVIDER = 'offline'
const profileName = process.env.PAIDAX_TEST_PROFILE ?? 'desktop'
const profile = loadProfileDirectory(
  'dsh',
  join(home, 'profiles', profileName),
  installAnchor,
)
const { ctx, shutdown } = await runProfile({
  profile: profileName,
  resolvedProfile: { profile, installAnchor },
  environment: loadLayeredEnv('dsh'),
  patchFiles: [],
  args: ['--no-open', '--host', '127.0.0.1', '--port', '0'],
})
const cwd = await mkdtemp(join(home, 'work-'))
const requests = []
class Offline extends LlmAdapter {
  async listModels(provider) {
    return [{ provider, id: 'probe', name: 'probe' }]
  }
  async resolveModel(provider, model) {
    return { provider, id: model, name: model, contextWindow: 128000 }
  }
  async *stream(request) {
    requests.push(request)
    yield { type: 'block-start', index: 0, blockType: 'text' }
    yield { type: 'text-delta', index: 0, text: 'OK' }
    yield { type: 'block-end', index: 0, block: { type: 'text', text: 'OK' } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}
async function agent(preset) {
  const handle = await ctx.agents.create({
    sessionId: `session-${randomUUID()}`,
    meta: { cwd, agentPreset: preset },
    agentOptions: { provider: 'paidax-probe', model: 'probe' },
    setup: (c) => ctx.agentPresets.mount(c, preset).then(() => undefined),
  })
  return handle.agent
}
async function prompt(a) {
  a.followup(
    createUserMessage({
      content: [{ type: 'text', text: 'probe' }],
      source: { kind: 'user' },
    }),
  )
  await a.whenIdle()
  const header = a.session.requestHeader()
  assert(header, 'no model request')
  return header.tools.map((t) => t.name).sort()
}
const call = async (agent, name, args) =>
  (
    await ctx.tools.execute({
      agent,
      signal: AbortSignal.timeout(15000),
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
try {
  ctx.web.registerSearchProvider({
    id: 'offline',
    available: () => true,
    search() {
      throw Error('unexpected search')
    },
  })
  ctx.llm.registerAdapter(['paidax-probe'], new Offline())
  if (process.argv.includes('--resume')) {
    const id = await readFile(join(home, 'paidax-test-session'), 'utf8')
    const resumed = await ctx.agents.resume({
      resumeSessionId: id,
      agentOptions: { provider: 'paidax-probe', model: 'probe' },
      setup: async (c, agent) => {
        const preset = ctx.agentPresets.presetForSession(agent.session)
        assert.equal(preset, 'paidax')
        await ctx.agentPresets.mount(c, preset)
      },
    })
    assert((await prompt(resumed.agent)).includes('edit'))
    console.log('PASS: restored persisted paidax session after host restart')
  }
  const a = await agent('paidax'),
    paidax = await prompt(a)
  const allPlugins = process.argv.includes('--all-plugins')
  if (allPlugins) {
    assert(ctx.llm.listProviders().some(({ id }) => id === 'paidax-chatgpt'))
    assert(ctx.commands.list(a).some(({ name }) => name === 'discuss'))
    assert(ctx.web.listProviders().fetch.some(({ id }) => id === 'paidax-http-reader'))
    assert.equal((await call(a, 'set_appearance_palette', {})).isError, false)
  }
  console.log('Paidax tools:', paidax)
  assert.deepEqual(
    paidax,
    'ask_user_question bash edit glob grep job_kill job_list job_output read read_image skill todo_read todo_write web_fetch web_search write'
      .replace(' bash ', process.platform === 'win32' ? ' pwsh ' : ' bash ')
      .split(' ')
      .concat(allPlugins ? ['set_appearance_palette', 'delegate_subagent', 'list_subagent_presets'] : [])
      .sort(),
  )
  for (const preset of ['standard', 'minimal']) {
    const names = await prompt(await agent(preset))
    assert.equal(
      names.includes('load_workspace_dependencies'),
      profileName === 'desktop' && !!process.env.DSH_PRIMARY_RUNTIME,
    )
    assert.equal(names.includes('subagent'), !allPlugins && preset === 'standard')
  }
  await mkdir(join(cwd, '.git'))
  await mkdir(join(cwd, 'nested'))
  await writeFile(join(cwd, 'nested/AGENTS.md'), 'NESTED_PROBE')
  const path = 'nested/file.txt',
    dest = join(cwd, path),
    start = '\uFEFFalpha\r\n127: first\r\n\r\nomega\r\n'
  await writeFile(dest, start)
  const r = await call(a, 'read', { file_path: path, offset: 2, limit: 2 })
  assert.equal(r.isError, false, JSON.stringify(r))
  assert.equal(
    r.content[0].text,
    '127: first\n\n\n[共 4 行；使用 offset=4 继续读取]',
  )
  const card = ctx.tools
    .get('read', a)
    .presentResult({ file_path: path, offset: 2, limit: 2 }, r)
  assert.equal(card.card, 'read')
  assert.equal(card.lines[0].number, 2)
  await prompt(a)
  assert(
    a.session
      .deriveMessages()
      .some((m) => JSON.stringify(m.content).includes('NESTED_PROBE')),
  )
  const bad = await call(a, 'edit', {
    file_path: path,
    edits: [
      { oldText: 'alpha', newText: 'A' },
      { oldText: 'absent', newText: 'B' },
    ],
  })
  assert.equal(bad.isError, true)
  assert.equal(await readFile(dest, 'utf8'), start)
  const args = {
    file_path: path,
    edits: [
      { oldText: 'omega', newText: 'end' },
      { oldText: 'alpha\n127:', newText: 'a\nb:' },
    ],
  }
  const good = await call(a, 'edit', args)
  assert.equal(good.isError, false, JSON.stringify(good))
  assert.equal(
    await readFile(dest, 'utf8'),
    '\uFEFFa\r\nb: first\r\n\r\nend\r\n',
  )
  assert.equal(ctx.tools.get('edit', a).presentResult(args, good).card, 'diff')
  const full = await call(a, 'read', { file_path: path })
  assert.equal(full.content[0].text, 'a\nb: first\n\nend\n')
  const current = await readFile(dest, 'utf8')
  const target = await ctx.fs.resolve(dest)
  const { version } = await ctx.fs.stat(target)
  const release = ctx.on('fs/edit-intent', (_target, _actor, _next) => ({
    version,
  }))
  await writeFile(dest, current + 'external')
  const change = {
    file_path: path,
    edits: [{ oldText: 'first', newText: 'last' }],
  }
  try {
    const stale = await call(a, 'edit', change)
    assert.equal(
      stale.error?.info?.code,
      'FS_STALE_VERSION',
      JSON.stringify(stale),
    )
    assert.equal(await readFile(dest, 'utf8'), current + 'external')
  } finally {
    release()
  }
  a.session.append('sandbox/mode', { mode: 'read-only' })
  const refused = await call(a, 'edit', change)
  assert.equal(
    refused.error?.info?.code,
    'FS_SANDBOX_DENIED',
    JSON.stringify(refused),
  )
  assert.equal(await readFile(dest, 'utf8'), current + 'external')
  a.session.append('sandbox/mode', { mode: 'workspace-write' })
  {
    const win = process.platform === 'win32'
    const shell = (command, extra = {}) =>
      call(a, win ? 'pwsh' : 'bash', {
        description: 'Probe shell behavior',
        command,
        ...extra,
      })
    const first = await shell(win ? "$env:PAIDAX_PROBE='one'" : 'export PAIDAX_PROBE=one')
    assert.equal(first.value?.exitCode, 0, JSON.stringify(first))
    assert.match(
      (await shell(win ? "if (!$env:PAIDAX_PROBE) { 'unset' }" : 'printf "%s" "${PAIDAX_PROBE-unset}"')).content[0].text,
      /unset/,
    )
    const timed = await shell(win ? 'Start-Sleep -Seconds 2' : 'sleep 2', { timeoutMs: 150 })
    assert.equal(timed.value?.kind, 'foreground', JSON.stringify(timed))
    assert.equal(timed.value?.timedOut, true)
    const job = await shell(win ? "Start-Sleep -Milliseconds 200; 'paidax-background'" : 'sleep 0.2; printf paidax-background', {
      run_in_background: true,
    })
    assert.equal(job.value?.kind, 'background', JSON.stringify(job))
    const collected = await call(a, 'job_output', {
      job_id: job.value.jobId,
      wait: true,
      timeout_ms: 5000,
    })
    assert.match(collected.content[0].text, /paidax-background/)
  }
  assert(requests.length >= 4, 'offline adapter not exercised')
  await writeFile(join(home, 'paidax-test-session'), a.session.id)
  console.log(
    'PASS: request headers, preset isolation, read/diff views, nested instructions, edit conflict/denial, shell timeout and explicit jobs',
  )
} catch (err) {
  console.error(err)
  process.exitCode = 1
} finally {
  const code = process.exitCode ?? 0
  await shutdown.shutdown(code)
  process.exit(code)
}
