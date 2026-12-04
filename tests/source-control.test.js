import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  chmod,
  rm,
  realpath,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { repository } from '../plugins/source-control/git.js'

async function fixture(t) {
  const parent = await realpath(tmpdir()),
    dir = await mkdtemp(join(parent, 'paidax-source-control-'))
  t.after(async () => {
    assert.equal(dirname(await realpath(dir)), parent)
    assert.match(basename(dir), /^paidax-source-control-/)
    await rm(dir, { recursive: true })
  })
  const git = (cwd, args, { input, ok = [0] } = {}) => {
    const p = spawnSync('git', ['--literal-pathspecs', ...args], {
      cwd,
      input,
      encoding: 'utf8',
      timeout: 10000,
      env: {
        ...process.env,
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_CONFIG_GLOBAL: join(dir, 'no-global-config'),
      },
    })
    if (!ok.includes(p.status)) throw Error(p.stderr || String(p.error))
    return { text: p.stdout, truncated: false }
  }
  const run = (...args) => git(dir, args).text
  run('init', '-q', '-b', 'main')
  run('config', 'user.email', 'test@example.invalid')
  run('config', 'user.name', 'Test')
  const repo = repository(git),
    status = () => repo.status(dir),
    mutate = async (action, extras = {}) =>
      repo.mutate(dir, { action, token: (await status()).token, ...extras })
  return { dir, run, repo, status, mutate }
}
test('literal filenames, unborn unstage, split index/worktree diffs, staged-only commit', async (t) => {
  const { dir, repo, run, status, mutate } = await fixture(t),
    path = process.platform === 'win32' ? '[glob] 空 白.txt' : ':(glob)* x\ny.txt'
  await mkdir(join(dir, 'sub'))
  assert.equal(await repo.worktree(join(dir, 'sub')), dir)
  await writeFile(join(dir, path), 'first\n')
  await writeFile(join(dir, 'other'), 'untouched\n')
  let s = await status()
  assert.match(
    (await repo.diff(dir, { group: 'changes', path, token: s.token })).text,
    /\+first/,
  )
  await mutate('stage', { path })
  await mutate('unstage', { path })
  assert.equal(await readFile(join(dir, path), 'utf8'), 'first\n')
  assert.equal((await status()).staged.length, 0)
  await mutate('stage', { path })
  await writeFile(join(dir, path), 'second\n')
  s = await status()
  assert.equal(s.staged.length, 1)
  assert.equal(s.changes.length, 2)
  for (const [group, line] of [
    ['staged', /\+first/],
    ['changes', /\+second/],
  ])
    assert.match(
      (await repo.diff(dir, { group, path, token: s.token })).text,
      line,
    )
  await mutate('commit', { message: 'Initial' })
  assert.equal(run('show', 'HEAD:' + path), 'first\n')
  assert.equal((await status()).staged.length, 0)
  await mutate('stage', { path })
  await mutate('unstage', { path })
  assert.equal(await readFile(join(dir, path), 'utf8'), 'second\n')
})
test('bulk actions use the whole group and preserve working files before and after the first commit', async (t) => {
  const { dir, status, mutate, run } = await fixture(t)
  const names = Array.from({ length: 122 }, (_, i) => `file ${i}`)
  names.push(process.platform === 'win32' ? '[glob] 空 白.txt' : ':(glob)*\nname')
  await Promise.all(names.map((p) => writeFile(join(dir, p), 'first')))
  await mutate('stageAll')
  assert.equal((await status()).staged.length, names.length)
  await mutate('unstageAll')
  assert.equal((await status()).changes.length, names.length)
  assert.equal(await readFile(join(dir, names.at(-1)), 'utf8'), 'first')
  await mutate('commitAll', { message: 'base' })
  const head = run('rev-parse', 'HEAD')
  await writeFile(join(dir, names[0]), 'staged')
  await mutate('stage', { path: names[0] })
  await writeFile(join(dir, names[0]), 'both')
  const stale = (await status()).token
  await writeFile(join(dir, 'new'), 'new')
  await assert.rejects(mutate('stageAll', { token: stale }), /STATUS_CHANGED/)
  await mutate('stageAll')
  assert.equal((await status()).staged.length, 2)
  assert.equal((await status()).changes.length, 0)
  await writeFile(join(dir, names[0]), 'still here')
  await mutate('unstageAll')
  assert.equal((await status()).staged.length, 0)
  assert.equal((await status()).changes.length, 2)
  assert.equal(await readFile(join(dir, names[0]), 'utf8'), 'still here')
  assert.equal(run('rev-parse', 'HEAD'), head)
})
test('commit all requires the reviewed path set and preserves failed commit state', async (t) => {
  const { dir, run, repo, status, mutate } = await fixture(t)
  await writeFile(join(dir, 'a'), 'a')
  const s = await status()
  await writeFile(join(dir, 'b'), 'b')
  await assert.rejects(
    repo.mutate(dir, { action: 'commitAll', message: 'stale', token: s.token }),
    /STATUS_CHANGED/,
  )
  await assert.rejects(mutate('commit', { message: 'no' }))
  assert.equal((await status()).staged.length, 0)
  await mutate('commitAll', { message: 'Both' })
  assert.deepEqual(run('ls-tree', '--name-only', 'HEAD').trim().split('\n'), [
    'a',
    'b',
  ])
  await writeFile(join(dir, 'a'), 'update')
  await mutate('stage', { path: 'a' })
  const hook = join(dir, '.git/hooks/pre-commit')
  await writeFile(hook, '#!/bin/sh\necho rejected >&2\nexit 1\n')
  await chmod(hook, 0o755)
  await assert.rejects(mutate('commit', { message: 'rejected' }), /rejected/)
  assert.equal((await status()).staged.length, 1)
  assert.equal(run('log', '-1', '--format=%s').trim(), 'Both')
})
test('graph pagination keeps parent links, refs and exact boundaries', async (t) => {
  const { dir, run, repo } = await fixture(t)
  assert.deepEqual(await repo.history(dir, 0), { rows: [], more: false })
  for (let i = 0; i < 52; i++)
    run('commit', '-q', '--allow-empty', '-m', `row ${i}`)
  const first = await repo.history(dir, 0),
    next = await repo.history(dir, 50)
  assert.equal(first.more, true)
  assert.equal(first.rows.length, 50)
  assert.equal(next.rows.length, 2)
  assert.equal(next.more, false)
  assert.match(first.rows[0].refs, /main/)
  assert.deepEqual(first.rows[49].parents, [next.rows[0].hash])
  assert.equal(next.rows[1].subject, 'row 0')
})

test(
  'owner route binds to the session directory and uses installed DSH subprocess for writes',
  { skip: !process.env.DSH_INSTALL_DIR },
  async (t) => {
    const { dir, run } = await fixture(t)
    const { createRequire } = await import('node:module')
    const anchor = join(process.env.DSH_INSTALL_DIR, 'package.json')
    const req = createRequire(existsSync(anchor) ? anchor : import.meta.url)
    const { Context } = req('@deepseek-ai/cordis'),
      { LocalSubprocessRuntime } = req('@deepseek-ai/dsh-subprocess-local')
    const { apply } = await import('../plugins/source-control/index.js')
    let route
    const session = {}
    apply({
      connection: {
        fetch: {
          register(spec) {
            route = spec.fetch
          },
        },
      },
      sessions: { get: (id) => (id === 'here' ? session : null) },
      workingDirectory: {
        get(s) {
          assert.equal(s, session)
          return dir
        },
      },
      sandboxPolicy: {
        resolve({ session: s }) {
          assert.equal(s, session)
          return { mode: 'danger-full-access', workspaceRoot: dir }
        },
      },
      subprocess: new LocalSubprocessRuntime(new Context()),
    })
    const post = async (action, params = {}) => {
      const res = await route(
        new Request('http://localhost/api/paidax-source-control', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            action,
            sessionId: 'here',
            cwd: '/ignored',
            ...params,
          }),
        }),
      )
      return [res.status, await res.json()]
    }
    const path = 'note'
    await writeFile(join(dir, path), 'content\n')
    let [code, s] = await post('status')
    assert.equal(code, 200)
    assert.equal(s.repo, basename(dir))
    assert.equal(
      (await post('stage', { path: '../outside', token: s.token }))[0],
      409,
    )
    assert.deepEqual(
      await post('commitAll', { token: s.token, message: 'From sidebar' }),
      [200, { ok: true }],
    )
    assert.equal(run('show', 'HEAD:note'), 'content\n')
  },
)
