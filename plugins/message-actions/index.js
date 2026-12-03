export const name = 'paidax-message-actions'
export const inject = [
  'connection',
  'sessionQuery',
  'attachments',
  'fileUploads',
]

const human = (e) =>
  e?.type === 'user/message' &&
  e.surfaceOp === 'append' &&
  e.data.source.kind === 'user'

// An opening prompt is usually enqueued before turn/start. Cutting between
// enqueue and claim would replay the original prompt in the new session.
export function userBoundary(events, seq, lastOnly) {
  const target = events[seq]
  if (!human(target) || (lastOnly && events.findLast(human)?.seq !== seq))
    throw Error('Message is no longer the selected user message')
  for (let i = seq - 1; i >= 0; i--) {
    const e = events[i]
    if (
      e.type === 'turn/end' ||
      e.type === 'session/end-seed' ||
      human(e) ||
      e.type === 'assistant/message' ||
      e.type === 'tool/result'
    )
      break
    if (
      e.type === 'agent/inbox/spliced' &&
      e.data.inserted.some((item) => item.id === target.data.id)
    )
      return i - 1
  }
  // A queued/steering message may have been submitted before an earlier
  // answer. Keep that answer and the already consumed claim, not the queue.
  return seq - 1
}

export function apply(ctx) {
  // Connection exact routes are owner-only. Accept a source event and block
  // index, never a client-supplied storage path, digest, or attachment ref.
  ctx.connection.fetch.register({
    path: '/api/paidax-message-actions',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(req) {
      if (req.headers.get('content-type')?.split(';')[0] !== 'application/json')
        return new Response(null, { status: 415 })
      let source
      try {
        const { op, sessionId, seq, index, childId } = await req.json()
        if (
          typeof sessionId !== 'string' ||
          !Number.isSafeInteger(seq) ||
          seq < 0
        )
          throw Error('Invalid message')
        source = await ctx.sessionQuery.observeSession(sessionId, {
          signal: req.signal,
          projectionMode: 'none',
        })
        if (op === 'edit' || op === 'delete') {
          const atSeq = userBoundary(source.events, seq, op === 'delete')
          return Response.json(
            atSeq < 0
              ? {
                  blank: true,
                  cwd: source.header.cwd,
                  agentPreset: source.header.agentPreset,
                }
              : { atSeq },
          )
        }
        const event = source.events[seq]
        const part =
          human(event) &&
          Number.isSafeInteger(index) &&
          event.data.content[index]
        if (
          op !== 'stage' ||
          part?.type !== 'file' ||
          typeof childId !== 'string' ||
          childId === sessionId
        )
          throw Error('Invalid attachment request')
        const result = await ctx.fileUploads.uploadStream({
          sessionId: childId,
          name: part.attachment.name,
          data: ctx.attachments.readFileStream(part.attachment, req.signal),
          signal: req.signal,
        })
        return Response.json({ receiptId: result.receiptId })
      } catch (error) {
        return Response.json(
          { error: String(error.message ?? error) },
          { status: 400 },
        )
      } finally {
        source?.[Symbol.dispose]()
      }
    },
  })
}
