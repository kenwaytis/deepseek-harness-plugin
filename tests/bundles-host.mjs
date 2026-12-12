// Offline smoke test against the linked Host, without listening or using a personal profile.
// Run with `node --expose-internals tests/bundles-host.mjs`.
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { crc32, deflateSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const installAnchor = require.resolve('@deepseek-ai/dsh/package.json')

/** Smallest valid truecolour PNG, so the image branch sees real decodable bytes. */
function png(width, height) {
  const chunk = (type, data) => {
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body) >>> 0)
    return Buffer.concat([length, body, crc])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 2
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.alloc(height * (1 + width * 3)))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
const root = process.env.PAIDAX_PLUGIN_ROOT ?? fileURLToPath(new URL('../plugins/', import.meta.url))
const home = await mkdtemp(join(await realpath(tmpdir()), 'paidax-bundles-host-'))
const dir = join(home, 'profiles', 'validation')
process.env.DSH_HOME = home
process.env.DSH_AGENTS_HOME = join(home, 'agents')
process.env.DSH_INSTALL_DIR = dirname(installAnchor)
process.env.DSH_TELEMETRY_DISABLED = '1'
const { createLaunchEnvironmentSnapshot } = createRequire(installAnchor)('@deepseek-ai/dsh-launch-environment')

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
    resolvedProfile: { profile, installAnchor }, environment: createLaunchEnvironmentSnapshot([{ source: 'process', values: process.env }]), patchFiles: [], args: ['--no-open'],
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
  const models = await state('paidax-model-center', { action: 'state' })
  assert.equal(Array.isArray(models.models), true)
  assert.equal(typeof models.revision, 'number')
  assert.equal(ctx.settings.describe().some(({ ns }) => ns === 'paidax-appearance'), true)
  assert.equal((await state('paidax-usage', { action: 'dashboard', range: '30d' })).summary.requests, 0)
  assert.equal((await state('paidax-subagents', { action: 'state' })).subagents.length, 2)
  const { LlmAdapter, createUserMessage } = await import('@deepseek-ai/dsh-llm')
  class Offline extends LlmAdapter {
    async listModels(provider) { return [{ provider, id: 'probe', name: 'Probe' }, { provider, id: 'text-only', name: 'Text only' }] }
    async resolveModel(provider, id) {
      return { provider, id, name: 'Probe', contextWindow: 128000,
        inputModalities: id === 'text-only' ? ['text'] : ['text', 'image'] }
    }
    async *stream() { yield { type: 'finish', reason: { kind: 'stop' } } }
  }
  ctx.llm.registerAdapter(['offline-probe'], new Offline())
  const cwd = await mkdtemp(join(home, 'work-'))
  await writeFile(join(cwd, 'probe.txt'), 'original\n')
  const start = (preset, model = 'probe', id = `probe-${preset}`) => ctx.agents.create({
    sessionId: id, meta: { cwd, agentPreset: preset },
    agentOptions: { provider: 'offline-probe', model },
    setup: async c => { await ctx.agentPresets.mount(c, preset) },
  })
  const call = async (agent, name, args) => (await ctx.tools.execute({ agent,
    signal: AbortSignal.timeout(5000), calls: [{ type: 'tool-call', id: `probe-${name}`,
      name, arguments: JSON.stringify(args) }],
  })).results[0].result
  const paidax = await start('paidax')
  try {
    for (const name of ['manage_models', 'set_appearance_palette', 'subscription_quota'])
      assert.equal(ctx.tools.get(name, paidax.agent), undefined, `${name} must not be an agent tool`)
    assert.equal(ctx.tools.get('read_image', paidax.agent), undefined, 'read must be the only file reader')
    const read = await call(paidax.agent, 'read', { file_path: 'probe.txt' })
    assert.equal(read.content[0].text, 'original\n')
    const edit = await call(paidax.agent, 'edit', { file_path: 'probe.txt', edits: [{ oldText: 'original', newText: 'adapted' }] })
    assert.equal(edit.isError, false, JSON.stringify(edit))
    assert.equal(await readFile(join(cwd, 'probe.txt'), 'utf8'), 'adapted\n')
    // One reader returns text or the image itself, chosen from the bytes.
    await writeFile(join(cwd, 'probe.png'), png(4, 3))
    await writeFile(join(cwd, 'extensionless'), png(2, 2))
    const image = await call(paidax.agent, 'read', { file_path: 'probe.png' })
    assert.equal(image.isError, false, JSON.stringify(image))
    assert.deepEqual(image.content.map(block => block.type), ['text', 'image'])
    assert.match(image.content[0].text, /^<path>[^\n]+<\/path>\n<type>image<\/type>\n<content>\nimage\/png image, 4x3 px, \d+ bytes\n<\/content>$/su)
    assert.equal(image.content[1].attachment.mediaType, 'image/png')
    assert.equal(image.meta.path, image.value.path)
    assert.equal(ctx.tools.get('read', paidax.agent).presentResult({ file_path: 'probe.png' }, image), undefined)
    const sniffed = await call(paidax.agent, 'read', { file_path: 'extensionless' })
    assert.equal(sniffed.isError, false, JSON.stringify(sniffed))
    assert.deepEqual(sniffed.content.map(block => block.type), ['text', 'image'])
    const paged = await call(paidax.agent, 'read', { file_path: 'probe.png', offset: 9, limit: 2 })
    assert.equal(paged.isError, false, JSON.stringify(paged))
    assert.deepEqual(paged.content.map(block => block.type), ['text', 'image'])
  } finally { await paidax.dispose() }
  // A route without image input refuses the image branch and keeps text reads.
  const textOnly = await start('paidax', 'text-only', 'probe-paidax-text-only')
  try {
    assert.equal((await call(textOnly.agent, 'read', { file_path: 'probe.png' })).error?.info?.code,
      'MODEL_DOES_NOT_SUPPORT_IMAGES')
    assert.equal((await call(textOnly.agent, 'read', { file_path: 'probe.txt' })).isError, false)
  } finally { await textOnly.dispose() }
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
