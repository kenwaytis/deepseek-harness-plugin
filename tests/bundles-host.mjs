// Offline smoke test against the linked Host, without listening or using a personal profile.
// Run with `node --expose-internals tests/bundles-host.mjs`.
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const installAnchor = require.resolve('@deepseek-ai/dsh/package.json')
const root = fileURLToPath(new URL('../plugins/', import.meta.url))
const home = await mkdtemp(join(await realpath(tmpdir()), 'paidax-bundles-host-'))
const dir = join(home, 'profiles', 'validation')
process.env.DSH_HOME = home
process.env.DSH_AGENTS_HOME = join(home, 'agents')
process.env.DSH_INSTALL_DIR = dirname(installAnchor)
process.env.DSH_TELEMETRY_DISABLED = '1'

let ctx
try {
  const manifest = async path => JSON.parse(await readFile(join(path, 'package.json'), 'utf8'))
  const packages = await Promise.all((await readdir(root)).map(async folder => {
    const path = join(root, folder)
    return { path, ...await manifest(path) }
  }))
  const dependencies = {}
  for (const { name, path } of packages) {
    const link = join(dir, 'node_modules', name)
    await mkdir(dirname(link), { recursive: true })
    await symlink(path, link, process.platform === 'win32' ? 'junction' : 'dir')
    dependencies[name] = 'file:' + path
  }
  await writeFile(join(dir, 'package.json'), JSON.stringify({
    private: true, dependencies, dsh: { profile: { bundles: [
      '@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', ...Object.keys(dependencies),
    ] } },
  }))

  const host = createRequire(installAnchor)
  const { loadProfileDirectory } = host('@deepseek-ai/dsh-app-boot')
  const { runProfile } = host('@deepseek-ai/dsh/profile-boot')
  const profile = loadProfileDirectory('dsh', dir, installAnchor)
  assert.deepEqual(profile.skippedBundles, [])
  // The real Connection service can register Fetch paths without a Web server.
  profile.patches.push(...['webserver', 'web-runtime', 'open-in-app', 'directory-picker',
    'harness-dev-context', 'client-hmr'].map(id => ({ id, disabled: true })))
  ;({ ctx } = await runProfile({ profile: profile.name,
    resolvedProfile: { profile, installAnchor }, environment: new Map(), patchFiles: [], args: ['--no-open'],
  }))
  const inventory = await ctx.pluginManager.listPlugins()
  for (const { name, path, dsh, exports } of packages) {
    const layer = profile.layers.find(layer => layer.packageName === name)
    assert.ok(layer, name)
    const rows = layer.patches.flatMap(patch => patch.insert ?? [])
    assert.ok(rows.length, `${name}: no inserted rows`)
    for (const row of rows) {
      const entry = inventory.find(entry => entry.patchId === row.id && entry.moduleName === row.name)
      assert.equal(entry?.fiberPhase, 'active', `${name}: ${row.id}: ${entry?.diagnostic ?? 'not active'}`)
    }
    if (dsh.client) await readFile(join(path, exports['./client']))
  }
  const handler = ctx.connection.createSharedFetchHandler('/api')
  const request = (path, body) => handler.fetch(new Request(`http://localhost/api/${path}`, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), ctx.connection.browserPeer)
  const state = async (path, body) => {
    const response = await request(path, body)
    assert.equal(response.status, 200, path)
    return response.json()
  }
  assert.equal((await state('paidax-session-delete')).enabled, true)
  assert.equal((await state('paidax-chatgpt/account', { action: 'state' })).connected, false)
  assert.equal((await state('paidax-subscription-quota', { action: 'state' })).channel, 'disconnected')
  assert.equal((await state('paidax-usage', { action: 'dashboard', range: '30d' })).summary.requests, 0)
  assert.equal((await state('paidax-subagents', { action: 'state' })).subagents.length, 2)
  const { LlmAdapter, createUserMessage } = await import('@deepseek-ai/dsh-llm')
  class Offline extends LlmAdapter {
    async listModels(provider) { return [{ provider, id: 'probe', name: 'Probe' }] }
    async resolveModel(provider, id) { return { provider, id, name: 'Probe', contextWindow: 128000 } }
    async *stream() { yield { type: 'finish', reason: { kind: 'stop' } } }
  }
  ctx.llm.registerAdapter(['offline-probe'], new Offline())
  const cwd = await mkdtemp(join(home, 'work-'))
  await writeFile(join(cwd, 'probe.txt'), 'original\n')
  const start = (preset) => ctx.agents.create({
    sessionId: `probe-${preset}`, meta: { cwd, agentPreset: preset },
    agentOptions: { provider: 'offline-probe', model: 'probe' },
    setup: async c => { await ctx.agentPresets.mount(c, preset) },
  })
  const call = async (agent, name, args) => (await ctx.tools.execute({ agent,
    signal: AbortSignal.timeout(5000), calls: [{ type: 'tool-call', id: `probe-${name}`,
      name, arguments: JSON.stringify(args) }],
  })).results[0].result
  const paidax = await start('paidax')
  try {
    const read = await call(paidax.agent, 'read', { file_path: 'probe.txt' })
    assert.equal(read.content[0].text, 'original\n')
    const edit = await call(paidax.agent, 'edit', { file_path: 'probe.txt', edits: [{ oldText: 'original', newText: 'adapted' }] })
    assert.equal(edit.isError, false, JSON.stringify(edit))
    assert.equal(await readFile(join(cwd, 'probe.txt'), 'utf8'), 'adapted\n')
  } finally { await paidax.dispose() }
  // `grep` and `glob` share one native registration plugin. Selecting only
  // grep must hide its sibling from both model input and direct dispatch.
  const updated = await state('paidax-subagents', { action: 'create', revision: 1,
    subagent: { id: 'grep-only', name: 'Grep only', description: 'Probe', prompt: 'Probe', tools: ['grep'], route: null },
  })
  assert.equal(updated.revision, 2)
  const scoped = await start('paidax-subagent-grep-only')
  try {
    const { agent } = scoped
    agent.followup(createUserMessage({ content: [{ type: 'text', text: 'probe' }], source: { kind: 'user' } }))
    await agent.whenIdle()
    assert.deepEqual(agent.session.requestHeader()?.tools.map(tool => tool.name), ['grep'])
    const denied = await call(agent, 'glob', { pattern: '*.txt' })
    assert.equal(denied.error?.info?.code, 'UNKNOWN_TOOL', JSON.stringify(denied))
    const allowed = await call(agent, 'grep', { pattern: 'adapted', path: '.' })
    assert.equal(allowed.isError, false, JSON.stringify(allowed))
  } finally { await scoped.dispose() }
  console.log(`Loaded ${packages.length} bundles on DSH ${require(installAnchor).version} (Node ${process.version})`)
} finally {
  await ctx?.fiber.dispose()
  assert.equal(await realpath(home), home)
  assert.equal(dirname(home), await realpath(tmpdir()))
  await rm(home, { recursive: true })
}
