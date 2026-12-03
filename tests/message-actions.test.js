import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, userBoundary } from '../plugins/message-actions/index.js'
const e = (type, data = {}) => ({ type, data })
const user = (id, content = []) => ({
  ...e('user/message', { source: { kind: 'user' }, id, content }),
  surfaceOp: 'append',
})
const enqueue = (id) => e('agent/inbox/spliced', { inserted: [{ id }] })
const events = (...list) => list.map((record, seq) => ({ ...record, seq }))

test('cut before the selected prompt is enqueued, not at the reply or after insertion', () => {
  const log = events(
    e('session/start'),
    enqueue('a'),
    e('turn/start'),
    user('a'),
    e('assistant/message'),
    e('turn/end'),
    enqueue('b'),
    e('turn/start'),
    user('b'),
    e('assistant/message'),
    e('turn/end'),
  )
  assert.equal(userBoundary(log, 8, true), 5)
  assert.equal(userBoundary(log, 3, false), 0)
  assert.throws(() => userBoundary(log, 3, true))
  assert.equal(
    userBoundary(events(enqueue('a'), e('turn/start'), user('a')), 2, true),
    -1,
  )
})
test('queued or batched inputs keep earlier answers and other already admitted human messages', () => {
  const log = events(
    user('a'),
    enqueue('b'),
    e('assistant/message'),
    e('turn/end'),
    e('turn/start'),
    e('agent/inbox/spliced', { inserted: [] }),
    user('b'),
    user('c'),
  )
  assert.equal(userBoundary(log, 6, false), 5)
  assert.equal(userBoundary(log, 7, true), 6)
})
test('original file bytes are restaged with a child-scoped receipt, using only an actual source message block', async () => {
  const ref = { name: 'photo.txt', attachmentId: 'stored', bytes: 3 }
  let route,
    disposed = 0
  apply({
    connection: { fetch: { register: (r) => (route = r) } },
    sessionQuery: {
      observeSession: async () => ({
        events: events(user('u', [{ type: 'file', attachment: ref }])),
        [Symbol.dispose]: () => disposed++,
      }),
    },
    attachments: {
      async *readFileStream(r) {
        assert.equal(r, ref)
        yield Buffer.from('abc')
      },
    },
    fileUploads: {
      async uploadStream(req) {
        assert.equal(req.sessionId, 'child')
        assert.equal(req.name, ref.name)
        const bytes = await Array.fromAsync(req.data)
        assert.equal(Buffer.concat(bytes).toString(), 'abc')
        return { receiptId: 'receipt' }
      },
    },
  })
  async function stage(index) {
    return route.fetch(
      new Request('http://localhost/api/paidax-message-actions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          op: 'stage',
          sessionId: 'source',
          seq: 0,
          childId: 'child',
          index,
        }),
      }),
    )
  }
  assert.deepEqual(await (await stage(0)).json(), { receiptId: 'receipt' })
  assert.equal((await stage(1)).status, 400)
  assert.equal(disposed, 2)
})
