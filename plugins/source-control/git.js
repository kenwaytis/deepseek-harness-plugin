import { createHash } from 'node:crypto'
import { basename, normalize } from 'node:path'

export function repository(git) {
  async function worktree(cwd, signal) {
    const { text } = await git(cwd, ['rev-parse', '--show-toplevel'], {
      signal,
    })
    return normalize(text.replace(/\r?\n$/, ''))
  }
  async function status(root, signal) {
    const { text } = await git(
      root,
      ['status', '--porcelain=v2', '--branch', '--no-renames', '-z', '-uall'],
      { signal },
    )
    const staged = [],
      changes = [],
      headers = {}
    for (const rec of text.split('\0')) {
      if (!rec) continue
      if (rec.startsWith('# ')) {
        const i = rec.indexOf(' ', 2)
        headers[rec.slice(2, i)] = rec.slice(i + 1)
        continue
      }
      if (rec.startsWith('? ')) {
        changes.push({ path: rec.slice(2), code: '?' })
        continue
      }
      const conflict = rec.startsWith('u '),
        fields = conflict ? 10 : 8
      let i = -1
      for (let n = 0; n < fields; n++) i = rec.indexOf(' ', i + 1)
      const path = rec.slice(i + 1),
        xy = rec.slice(2, 4)
      if (conflict) {
        changes.push({ path, code: 'U' })
        continue
      }
      if (xy[0] !== '.') staged.push({ path, code: xy[0] })
      if (xy[1] !== '.') changes.push({ path, code: xy[1] })
    }
    const [ahead, behind] = (headers['branch.ab'] || '+0 -0')
      .split(' ')
      .map((n) => Math.abs(Number(n)))
    const oid = headers['branch.oid'],
      initial = oid === '(initial)'
    return {
      repo: basename(root),
      head: oid,
      branch:
        headers['branch.head'] === '(detached)'
          ? oid.slice(0, 9)
          : headers['branch.head'],
      initial,
      upstream: headers['branch.upstream'],
      ahead,
      behind,
      staged,
      changes,
      token: createHash('sha256')
        .update(root)
        .update('\0')
        .update(text)
        .digest('hex'),
    }
  }
  function entries(s, group) {
    if (group !== 'staged' && group !== 'changes') throw Error('Invalid group')
    return s[group]
  }
  async function diff(root, { group, path, token }, signal) {
    const s = await status(root, signal)
    if (s.token !== token) throw Error('STATUS_CHANGED')
    const row = entries(s, group).find((x) => x.path === path)
    if (!row) throw Error('STATUS_CHANGED')
    const untracked = row.code === '?'
    if (untracked && path.endsWith('/')) throw Error('Nested repository')
    return git(
      root,
      [
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        '--no-color',
        ...(untracked
          ? ['--no-index', '--', '/dev/null', path] // Git spelling, including Git for Windows
          : [...(group === 'staged' ? ['--cached'] : []), '--', path]),
      ],
      { signal, preview: true, ok: untracked ? [0, 1] : [0] },
    )
  }
  async function history(root, offset, signal) {
    if (!Number.isSafeInteger(offset) || offset < 0) throw Error('Invalid page')
    const { text } = await git(
      root,
      [
        'log',
        '--all',
        '--topo-order',
        '--decorate=short',
        '--no-show-signature',
        '--no-notes',
        '--skip=' + offset,
        '-n',
        '51',
        '-z',
        '--format=%H%x00%P%x00%D%x00%s',
      ],
      { signal },
    )
    const parts = text.split('\0'),
      rows = []
    for (let i = 0; i + 3 < parts.length; i += 4)
      rows.push({
        hash: parts[i],
        parents: parts[i + 1].split(' ').filter(Boolean),
        refs: parts[i + 2],
        subject: parts[i + 3],
      })
    return { rows: rows.slice(0, 50), more: rows.length > 50 }
  }
  async function changeGroup(root, s, stage) {
    const rows = stage ? s.changes : s.staged
    if (!rows.length || (stage && rows.some((row) => row.code === 'U')))
      throw Error('STATUS_CHANGED')
    const command = stage ? ['add', '-A'] : s.initial ? ['rm', '--cached', '-f'] : ['reset', '-q', 'HEAD']
    await git(root, [...command, '--pathspec-from-file=-', '--pathspec-file-nul'], {
      input: rows.map(({ path }) => path + '\0').join(''),
    })
  }
  async function mutate(root, { action, path, token, message }) {
    const s = await status(root)
    if (s.token !== token) throw Error('STATUS_CHANGED')
    if (action === 'stageAll' || action === 'unstageAll')
      return changeGroup(root, s, action === 'stageAll')
    if (action === 'stage' || action === 'unstage') {
      const stage = action === 'stage'
      if (
        !entries(s, stage ? 'changes' : 'staged').some((x) => x.path === path)
      )
        throw Error('STATUS_CHANGED')
      await git(
        root,
        stage
          ? ['add', '-A', '--', path]
          : s.initial
            ? ['rm', '--cached', '-f', '--', path]
            : ['reset', '-q', 'HEAD', '--', path],
      )
      return
    }
    if (
      !['commit', 'commitAll'].includes(action) ||
      typeof message !== 'string' ||
      !message.trim() ||
      message.length > 65536
    )
      throw Error('Invalid commit')
    if (action === 'commitAll') {
      if (s.staged.length) throw Error('STATUS_CHANGED')
      await changeGroup(root, s, true)
    } else if (!s.staged.length) throw Error('STATUS_CHANGED')
    await git(root, ['commit', '-F', '-'], { input: message })
  }
  return { worktree, status, diff, history, mutate }
}
