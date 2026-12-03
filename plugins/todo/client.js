window.__ModuleLoader__.load({
  id: '@paidax/dsh-todo',
  factory(require) {
    const { createElement: h, useState } = require('react')
    // Follow the native TodoPanel layout without importing a private Client module.
    const styles = `
      .paidax-todo {
        box-sizing: border-box;
        flex: none;
        overflow: hidden;
        margin: 0 auto;
        width: calc(100% - 2 * var(--dsh-composer-side-clearance) - 4 * var(--dsh-composer-dock-inset));
        max-width: calc(var(--dsh-composer-card-max-width) - 4 * var(--dsh-composer-dock-inset));
        border-radius: 16px;
        background: var(--dsw-alias-bg-layer-2);
        box-shadow: 0 0 0 0.5px var(--dsw-alias-border-l1);
        --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
        --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 6px 12px;
      }
      .paidax-todo-header, .paidax-todo-item {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .paidax-todo-header {
        width: 100%;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        text-align: start;
        cursor: pointer;
        color: var(--dsw-alias-label-tertiary);
      }
      .paidax-todo-title {
        flex: none;
        font-size: 13px;
        line-height: 24px;
        font-weight: 500;
        color: var(--dsw-alias-label-primary);
      }
      .paidax-todo-progress, .paidax-todo-content {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .paidax-todo-progress { flex: 1 1 auto; font-size: 13px; line-height: 20px; }
      .paidax-todo-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
        max-height: 180px;
        overflow-y: auto;
      }
      .paidax-todo-item { font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
      .paidax-todo-lead, .paidax-todo-status { display: grid; flex: none; place-items: center; width: 16px; height: 16px; }
      .paidax-todo-chevron { display: block; flex: none; }
      .paidax-todo-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); }
      .paidax-todo-item[data-status='completed'] .paidax-todo-dot { background: var(--dsw-alias-state-success-primary); }
      .paidax-todo-spinner { color: var(--dsw-alias-label-tertiary); }
      .paidax-todo-spinner g { transform-origin: center; animation: paidax-todo-spin 1.5s linear infinite; }
      .paidax-todo-spinner circle:last-child { stroke-dasharray: 18 150; }
      @keyframes paidax-todo-spin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { .paidax-todo-spinner g { animation: none; } }
    `
    const statusKeys = {
      pending: 'todo.status.pending',
      in_progress: 'todo.status.inProgress',
      completed: 'todo.status.completed',
    }

    function icon(glyph, className) {
      return h('svg', { width: 14, height: 14, className, 'aria-hidden': true },
        h('use', { href: `#dsw-icon-${glyph}-regular` }))
    }

    function statusMark(status) {
      if (status !== 'in_progress') return h('span', { className: 'paidax-todo-dot', 'aria-hidden': true })
      const ring = { cx: 12, cy: 12, r: 9.5 }
      return h('svg', {
        className: 'paidax-todo-spinner', width: 14, height: 14, viewBox: '0 0 24 24',
        fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', 'aria-hidden': true,
      }, h('g', null, h('circle', { ...ring, opacity: 0.25 }), h('circle', ring)))
    }

    function TodoPanel({ todos, t }) {
      const [expanded, setExpanded] = useState(false)
      const done = todos.filter((item) => item.status === 'completed').length
      const active = todos.filter((item) => item.status === 'in_progress').length
      const pending = todos.length - done - active
      const progress = [
        done > 0 && t('todo.progress.done', { done }),
        active > 0 && t('todo.progress.active', { active }),
        pending > 0 && t('todo.progress.pending', { pending }),
      ].filter(Boolean).join('\u2002·\u2002')
      const title = t('todo.title')
      return h('section', { className: 'paidax-todo', 'aria-label': title },
        h('style', null, styles),
        h('button', {
          className: 'paidax-todo-header', type: 'button', 'aria-expanded': expanded,
          onClick: () => setExpanded((value) => !value),
        },
        h('span', { className: 'paidax-todo-lead' }, icon('checklist-outline')),
        h('span', { className: 'paidax-todo-title' }, title),
        h('span', { className: 'paidax-todo-progress' }, progress),
        icon(expanded ? 'chevron-down-outline' : 'chevron-up-outline', 'paidax-todo-chevron')),
        expanded && h('ul', { className: 'paidax-todo-list', role: 'list' },
          todos.map(({ content, status }) => h('li', { key: content, className: 'paidax-todo-item', 'data-status': status },
            h('span', { className: 'paidax-todo-status', role: 'img', 'aria-label': t(statusKeys[status]) }, statusMark(status)),
            h('span', { className: 'paidax-todo-content' }, content),
          )),
        ),
      )
    }

    function RetainedChecklist({ useProjection, t }) {
      const current = useProjection('todos')
      const retained = useProjection('paidaxTodos')
      if (current != null || !retained?.length) return null
      return h(TodoPanel, { todos: retained, t })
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
              locale: 'conversation',
            },
            RetainedChecklist,
          ),
        )
      },
    }
  },
})
