import { defineTool } from '@deepseek-ai/dsh-tools'
import { z } from 'zod'

export const name = 'paidax-todo'
export const inject = ['tools', 'sessionProjections']
export const fold = (state, event) =>
  event.type === 'todo/write' ? event.data.todos : state
export async function apply(ctx) {
  const status = ['pending', 'in_progress', 'completed']
  const schema = z.array(
    z.object({ content: z.string(), status: z.enum(status) }),
  )
  const retained = await ctx.sessionProjections.register({
    key: 'paidaxTodos',
    stateVersion: 1,
    stateSchema: schema,
    init: () => [],
    apply: fold,
    wire: { viewSchema: schema, view: (x) => x, summary: false },
  })
  ctx.tools.register(
    defineTool({
      name: 'todo_read',
      description:
        'Read the latest complete todo list of this agent session, including across turns. Does not change it.',
      parameters: {},
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            todos: {
              type: 'array',
              required: true,
              items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  content: { type: 'string', required: true },
                  status: { type: 'string', required: true, enum: status },
                },
              },
            },
          },
        },
        render: (_args, value) => [
          { type: 'text', text: JSON.stringify(value) },
        ],
      },
      async execute(_args, { agent }) {
        if (!agent) throw new Error('todo_read requires an agent session')
        return { todos: retained.stateOf(agent.session) }
      },
    }),
  )
}
