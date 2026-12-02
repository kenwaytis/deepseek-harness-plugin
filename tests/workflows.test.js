import test from 'node:test'
import assert from 'node:assert/strict'
import { apply as discuss, instructions } from '../plugins/discuss/index.js'
import { fold } from '../plugins/todo/index.js'
import { readerTarget, wrap } from '../plugins/reader/index.js'

test('discussion preserves ordered attachments and sends exactly one ordinary user message', () => {
  let command
  discuss({ commands: { register: (x) => (command = x) } })
  const sent = [],
    image = { type: 'file', name: 'notes.md' },
    inv = {
      agent: { followup: (m) => sent.push(m) },
      attachments: [image],
      rawInput: ' choose A or B ',
    }
  assert.equal(command.handler(inv).kind, 'success')
  assert.equal(sent.length, 1)
  assert.deepEqual(sent[0].content, [
    image,
    { type: 'text', text: `choose A or B\n\n${instructions}` },
  ])
  assert.equal(
    command.handler({ ...inv, attachments: [], rawInput: '' }).kind,
    'error',
  )
})
test('todo survives new turns and read derives from native whole-list replacements, including clear', () => {
  const todos = [
    { content: 'a', status: 'in_progress' },
    { content: 'b', status: 'in_progress' },
  ]
  let s = fold([], { type: 'todo/write', data: { todos } })
  assert.equal(fold(s, { type: 'turn/start' }), todos)
  assert.deepEqual(fold(s, { type: 'todo/write', data: { todos: [] } }), [])
})
test('Reader only receives eligible public URL, never credentials, queries, or local addresses', async () => {
  const resolve = async () => [{ address: '8.8.8.8' }]
  for (const url of [
    'https://localhost/a',
    'http://127.0.0.1/a',
    'https://[::ffff:127.0.0.1]/',
    'https://public.example/a?sig=h',
    'https://key@public.example/a',
    'file:///tmp/z',
  ])
    assert.equal(await readerTarget(url, resolve), null)
  assert.equal(
    await readerTarget('https://public.example/a', async () => [
      { address: '192.168.1.1' },
    ]),
    null,
  )
  assert.equal(
    await readerTarget('https://public.example/a#secret', resolve),
    'https://r.jina.ai/https://public.example/a',
  )
})
test('HTTP 404/504 falls back once; success, access denial, cancellation and transport errors do not', async () => {
  for (const code of [200, 401, 403, 404, 429, 504]) {
    const calls = []
    const p = wrap(
      {
        async fetch({ url }) {
          calls.push(url)
          return {
            statusCode: calls.length === 1 ? code : 200,
            url,
            body: { kind: 'text', content: 'example' },
            truncated: false,
          }
        },
      },
      async () => 'https://r.jina.ai/https://example.com/',
    )
    const out = await p.fetch({ url: 'https://example.com/' })
    assert.equal(calls.length, [404, 504].includes(code) ? 2 : 1)
    assert.equal(out.url, 'https://example.com/')
  }
  const p = wrap(
    {
      async fetch() {
        throw Error('rejected')
      },
    },
    async () => assert.fail('fallback'),
  )
  await assert.rejects(p.fetch({ url: 'https://example.com/' }), /rejected/)
})
