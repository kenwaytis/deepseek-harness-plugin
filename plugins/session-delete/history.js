import { lstat, readdir, realpath, unlink } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'

// Only follow creation ownership, never a fork/side link.
export function descendants(root, snapshots) {
  const byParent = new Map()
  for (const { header } of snapshots) {
    if (header.origin !== 'subagent') continue
    const children = byParent.get(header.parentSession) ?? []
    children.push(header.id)
    byParent.set(header.parentSession, children)
  }
  const ids = new Set([root])
  for (const id of ids) for (const child of byParent.get(id) ?? []) ids.add(child)
  return [...ids]
}

const encoded = id => id.replace(/[\s\S]/g, ch =>
  /^[a-z0-9._-]$/i.test(ch) && id !== '.' && id !== '..' ? ch : '~' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'))
const generation = /^session(?:\.v[1-9]\d*)?\.jsonl(?:\.zstd)?$/

// Take only verified regular generation files. Never recursively remove a directory,
// delete the persistent POSIX lock inode, or follow a symlink into a project.
async function filesFor(store, id, createdAt) {
  const snapshot = await store.stat(id)
  if (!snapshot || snapshot.header.id !== id || snapshot.header.createdAt !== createdAt || snapshot.location?.kind !== 'jsonl') throw Error('identity')
  const path = snapshot.location.path, dir = dirname(path), root = resolve(store.config.root)
  const parts = relative(root, dir).split(sep)
  if (parts.length !== 2 || !/^(?:--.+--|_no-cwd)$/.test(parts[0]) || parts[1] !== encoded(id) || !generation.test(basename(path)) || await realpath(dir) !== join(await realpath(root), ...parts)) throw Error('path')
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    // The backend opens this lock with 'w' on POSIX: refuse links and
    // hard-linked lock files before asking it for the writer.
    if (entry.name === 'session.lock') {
      const lock = await lstat(join(dir, entry.name))
      if (!lock.isFile() || lock.nlink !== 1) throw Error('path')
    }
    if (!generation.test(entry.name)) continue
    if (!entry.isFile()) throw Error('path')
    files.push(join(dir, entry.name))
  }
  if (!files.includes(path)) throw Error('path')
  // Keep the authoritative generation until last for crash/retry identity checks.
  return [...files.filter(file => file !== path), path]
}

export async function erase(store, members, cleanup) {
  const handles = [], batches = []
  try {
    for (const { id, at } of members) {
      const snapshot = await store.stat(id)
      if (!snapshot) continue // retry after a partially completed deletion
      if (snapshot.header.createdAt !== at) throw Error('identity')
      await filesFor(store, id, at)
      // Claim the same in-process writer and cross-process lease used by resume.
      // A historical read/write open may publish a new generation; enumerate again.
      handles.push(await store.open(id, 'write'))
      batches.push(await filesFor(store, id, at))
    }
    await cleanup()
    for (const files of batches) for (const file of files) {
      if (!(await lstat(file)).isFile()) throw Error('path')
      await unlink(file)
    }
  } finally {
    const results = await Promise.allSettled(handles.map(handle => handle.close()))
    const failure = results.find(result => result.status === 'rejected')
    if (failure) throw failure.reason
  }
}
