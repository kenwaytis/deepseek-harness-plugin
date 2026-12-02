import { createUserMessage } from '@deepseek-ai/dsh-llm'

export const name = 'paidax-discuss'
export const inject = ['commands']
export const instructions =
  '先通过几轮讨论确定这个问题如何解决，再开始实施。能通过检查代码或资料回答的问题先自行查证。需要我决定时使用 ask_user_question，每次只问一个问题并等待回答。'
export function apply(ctx) {
  ctx.commands.register({
    name: 'discuss',
    description: '一次性讨论，不进入 /plan 模式',
    input: { hint: '<任务>', attachments: true },
    handler({ agent, rawInput, attachments }) {
      const task = rawInput.trim()
      if (!task && !attachments.length)
        return { kind: 'error', text: '用法：/discuss <想讨论的任务>' }
      agent.followup(
        createUserMessage({
          source: { kind: 'user' },
          content: [
            ...attachments,
            {
              type: 'text',
              text: [task, instructions].filter(Boolean).join('\n\n'),
            },
          ],
        }),
      )
      return { kind: 'success' }
    },
  })
}
