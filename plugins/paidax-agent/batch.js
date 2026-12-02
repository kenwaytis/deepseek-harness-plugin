// Locate all edits on one LF view, then splice into the original (including mixed EOLs).
export function applyBatch(original, edits) {
  if (!edits.length) throw Error('edits must contain at least one replacement')
  const lf = (s) => s.replaceAll('\r\n', '\n')
  const base = lf(original)
  const spans = edits
    .map(({ oldText, newText }, i) => {
      const old = lf(oldText),
        replacement = lf(newText),
        label = `edits[${i}]`
      if (!old.length || old === replacement)
        throw Error(`${label}: expected non-empty oldText and a change`)
      const start = base.indexOf(old)
      if (start < 0) throw Error(`${label}: oldText not found`)
      if (base.indexOf(old, start + 1) >= 0)
        throw Error(`${label}: oldText is not unique`)
      return { start, end: start + old.length, replacement, label }
    })
    .sort((a, b) => a.start - b.start)
  let pos = 0,
    raw = 0
  function advance(to) {
    while (pos < to) {
      if (original.startsWith('\r\n', raw)) raw++
      raw++
      pos++
    }
    return raw
  }
  const out = []
  for (const { start, end, replacement, label } of spans) {
    if (start < pos) throw Error(`${label}: overlaps another replacement`)
    const previous = raw,
      from = advance(start),
      until = advance(end)
    const near = original.indexOf('\n', from),
      newline = near >= 0 ? near : original.lastIndexOf('\n', from)
    out.push(
      original.slice(previous, from),
      newline > 0 && original[newline - 1] === '\r'
        ? replacement.replaceAll('\n', '\r\n')
        : replacement,
    )
  }
  return out.join('') + original.slice(raw)
}
