// Run with tsx and DSH_INSTALL_DIR pointing to the installed DSH CLI package.
const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const base = `${process.env.DSH_INSTALL_DIR}/..`
let plugin, registered
runInNewContext(
  readFileSync(require.resolve('../plugins/message-actions/client.js'), 'utf8'),
  {
    window: {
      __ModuleLoader__: {
        load: (m) => {
          plugin = m.factory(() => ({}))
        },
      },
    },
  },
)
plugin.apply({
  effect() {},
  slots: { inject() {} },
  uiConversation: {
    events: {
      register(d) {
        registered = d
      },
    },
  },
})
const match = registered.match
const definition = { ...registered, match: (e) => match[e.type]?.(e) ?? null }
const chat = (f) =>
  require(`${base}/dsh-client-ui-chat/src/client/conversation-nodes/${f}.ts`)
const { ConversationNodeAssembler } = require(
  `${base}/dsh-client-ui-conversation/src/client/conversation/assembler.ts`,
)
const definitions = [
  chat('message').messageDefinition,
  chat('assistant').assistantDefinition,
  chat('turn-tail').turnTailDefinition,
  definition,
]
const engine = new ConversationNodeAssembler(
  { entries: () => definitions, fallbackEntry: () => undefined },
  { entries: () => [chat('chat-snapshot-builder').chatViewDefinition] },
)
engine.activateTarget('chat')
let seq = 0
const add = (type, data, message = false) => {
  engine.append({
    type: 'event',
    event: {
      type,
      data,
      seq: seq++,
      time: 1,
      ...(message ? { surfaceOp: 'append' } : {}),
    },
  })
  engine.flush()
}
const rows = () => {
  const s = engine.snapshot('chat')
  return s.order.map((k) => s.nodes.get(k).kind)
}
const assistant = (step, text) =>
  add(
    'assistant/message',
    {
      turn: 1,
      step,
      stream: [],
      message: {
        id: `a${step}`,
        source: { kind: 'model', provider: 'p', model: 'm' },
        content: [{ type: 'text', text }],
      },
    },
    true,
  )
add('turn/start', { turn: 1 })
add('step/start', { turn: 1, step: 1 })
add(
  'user/message',
  { id: 'u', source: { kind: 'user' }, content: [{ type: 'text', text: 'A' }] },
  true,
)
assistant(1, 'Checking')
add('step/end', { turn: 1, step: 1, reason: { kind: 'done' } })
add('step/start', { turn: 1, step: 2 })
assistant(2, 'Answer')
const k = definition.kind
assert.deepEqual(rows(), ['user', k, 'assistant-step', k, 'assistant-step', k])
add('step/end', { turn: 1, step: 2, reason: { kind: 'done' } })
add('turn/end', { turn: 1, reason: { kind: 'done' } })
assert.deepEqual(rows(), [
  'user',
  k,
  'assistant-step',
  k,
  'assistant-step',
  'turn-tail',
])
console.log(
  'PASS: user and intermediate message actions, then native final footer without duplicate',
)
