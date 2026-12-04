import { repository } from './git.js'

export const name = 'paidax-source-control'
export const inject = [
  'connection',
  'sessions',
  'sessionQuery',
  'workingDirectory',
  'sandboxPolicy',
  'sandbox',
  'subprocess',
]
const env = {
  LC_ALL: 'C',
  GIT_NO_LAZY_FETCH: '1',
  GIT_OPTIONAL_LOCKS: '0',
  GIT_TERMINAL_PROMPT: '0',
}
for (const key of [
  'DIR',
  'WORK_TREE',
  'COMMON_DIR',
  'INDEX_FILE',
  'OBJECT_DIRECTORY',
  'ALTERNATE_OBJECT_DIRECTORIES',
  'CONFIG',
  'CONFIG_PARAMETERS',
  'CONFIG_COUNT',
  'CEILING_DIRECTORIES',
  'PREFIX',
  'SHALLOW_FILE',
  'GRAFT_FILE',
  'REPLACE_REF_BASE',
  'ATTR_SOURCE',
])
  env['GIT_' + key] = undefined

export function runner(ctx, session, requestSignal) {
  const policy = ctx.sandboxPolicy.resolve({ session })
  const program = ctx.subprocess.resolveExecutable(
    'git',
    undefined,
    requestSignal,
  )
  return async (cwd, args, { input, preview = false, ok = [0] } = {}) => {
    const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(60000)])
    let argv = [await program, '--no-pager', '--literal-pathspecs', ...args]
    if (policy.mode !== 'danger-full-access')
      argv = (await ctx.sandbox.confine(argv, policy, signal)).argv
    signal.throwIfAborted()
    const child = ctx.subprocess.spawn({
      argv,
      cwd,
      env,
      signal,
      graceMs: 500,
      stdio: {
        stdin: input === undefined ? 'ignore' : { data: input },
        stdout: { maxBytes: preview ? 192 * 1024 : 16 * 1024 * 1024 },
        stderr: { maxBytes: 4096 },
      },
    })
    try {
      const { exitCode } = await child.done
      signal.throwIfAborted()
      if (!ok.includes(exitCode))
        throw Error(
          child.collected.stderr.readFrom(0).text.trim() ||
            `git exited ${exitCode}`,
        )
      const { text, lossy } = child.collected.stdout.readFrom(0)
      if (lossy && !preview) throw Error('Git output exceeds the size limit')
      return { text, truncated: lossy }
    } finally {
      child.terminate()
      await child.waitForExit()
    }
  }
}

export function apply(ctx) {
  const writers = new Set()
  // Exact connection routes are owner-only. Do not take a cwd, root or Git argv from the client.
  ctx.connection.fetch.register({
    path: '/api/paidax-source-control',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(req) {
      const reply = (value, status = 200) =>
        Response.json(value, {
          status,
          headers: { 'cache-control': 'no-store' },
        })
      if (req.headers.get('content-type')?.split(';')[0] !== 'application/json')
        return reply({}, 415)
      let lease
      try {
        const data = await req.json(),
          { sessionId, action } = data
        if (
          typeof sessionId !== 'string' ||
          !sessionId ||
          ![
            'status',
            'diff',
            'history',
            'stage',
            'unstage',
            'stageAll',
            'unstageAll',
            'commit',
            'commitAll',
          ].includes(action)
        )
          return reply({}, 400)
        let session = ctx.sessions.get(sessionId)
        if (!session) {
          lease = await ctx.sessionQuery.observeSession(sessionId, {
            signal: req.signal,
            projectionMode: 'none',
          })
          session =
            ctx.sessions.get(sessionId) ??
            ctx.sessions.prepare(sessionId, {
              seed: lease.events,
              meta: lease.header,
              inheritedEventCount: lease.inheritedEventCount,
            })
        }
        const cwd = ctx.workingDirectory.get(session),
          repo = repository(runner(ctx, session, req.signal)),
          root = await repo.worktree(cwd)
        if (action === 'status') return reply(await repo.status(root))
        if (action === 'diff') return reply(await repo.diff(root, data))
        if (action === 'history')
          return reply(await repo.history(root, data.offset))
        if (writers.has(root)) return reply({ error: 'BUSY' }, 409)
        writers.add(root)
        try {
          await repo.mutate(root, data)
          return reply({ ok: true })
        } finally {
          writers.delete(root)
        }
      } catch (e) {
        return reply({ error: String(e.message ?? e) }, 409)
      } finally {
        lease?.[Symbol.dispose]()
      }
    },
  })
}
