window.__ModuleLoader__.load({
  id: '@paidax/dsh-todo',
  factory(require) {
    const { createElement: h } = require('react')
    function RetainedChecklist({ useProjection }) {
      const current = useProjection('todos'),
        retained = useProjection('paidaxTodos')
      if (current != null || !retained?.length) return null
      return h(
        'details',
        null,
        h(
          'summary',
          null,
          `任务清单 · ${retained.filter((x) => x.status === 'completed').length}/${retained.length}`,
        ),
        h(
          'ul',
          null,
          retained.map((x) =>
            h(
              'li',
              { key: x.content },
              `${{ pending: '待办', in_progress: '进行中', completed: '完成' }[x.status]} · ${x.content}`,
            ),
          ),
        ),
      )
    }
    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.input.dock', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.dock',
              id: 'paidax-retained-todos',
              order: 1,
            },
            RetainedChecklist,
          ),
        )
      },
    }
  },
})
