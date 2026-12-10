window.__ModuleLoader__.load({
  id: '@paidax/dsh-hero-openai',
  factory(require) {
    const { createElement: h, Fragment } = require('react')
    const dictionaries = {
      en: { headline: 'Understand the Universe' },
      zh: { headline: 'Understand the Universe' },
      ja: { headline: 'Understand the Universe' },
    }
    // Grok mark adapted from Lobe Icons, MIT; see NOTICE.
    const mark = 'M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815'
    const css = `
[data-composer-seat] [class*="_headline"]:has([data-paidax-openai-hero]) { overflow: visible; padding-bottom: 18px; }
[data-composer-seat] [class*="_headline"]:has([data-paidax-openai-hero]) [class*="_fishHitbox"] { overflow: visible; }
[data-composer-seat] [class*="_headline"]:has([data-paidax-openai-hero]) > [class*="_titleGroup"] { display: none; }
[data-paidax-openai-hero] { position: relative; isolation: isolate; display: inline-flex; align-items: center; justify-content: center; gap: 14px; max-width: 100%; transform: translateX(-6px); }
[data-paidax-openai-hero]::before { content: ""; position: absolute; inset: -18px -26px; z-index: -1; border-radius: 999px; background: radial-gradient(ellipse 56% 72% at 24% 50%, rgba(135, 190, 255, 0.24), transparent 68%), radial-gradient(ellipse 64% 70% at 68% 50%, rgba(206, 178, 255, 0.20), transparent 72%); filter: blur(18px); pointer-events: none; }
[data-ds-dark-theme] [data-paidax-openai-hero]::before { background: radial-gradient(ellipse 56% 72% at 24% 50%, rgba(110, 170, 255, 0.18), transparent 68%), radial-gradient(ellipse 64% 70% at 68% 50%, rgba(190, 152, 255, 0.14), transparent 72%); }
[data-paidax-openai-stage] { position: relative; display: grid; place-items: center; flex: none; overflow: visible; transform: translateY(-1px); }
[data-paidax-openai-aura] { position: absolute; inset: -16px; z-index: 0; border-radius: 50%; background: radial-gradient(circle at 28% 30%, rgba(125, 185, 255, 0.54), transparent 58%), radial-gradient(circle at 74% 36%, rgba(196, 165, 255, 0.52), transparent 58%), radial-gradient(circle at 52% 78%, rgba(245, 178, 212, 0.44), transparent 60%); filter: blur(15px); animation: paidax-grok-breathe 7s ease-in-out infinite; pointer-events: none; }
[data-ds-dark-theme] [data-paidax-openai-aura] { background: radial-gradient(circle at 28% 30%, rgba(110, 180, 255, 0.48), transparent 58%), radial-gradient(circle at 74% 36%, rgba(190, 152, 255, 0.46), transparent 58%), radial-gradient(circle at 52% 78%, rgba(244, 158, 206, 0.36), transparent 60%); }
[data-paidax-openai-glow] { position: absolute; z-index: 1; width: 56px; height: 14px; transform: rotate(-42deg); background: radial-gradient(ellipse at center, rgba(110, 152, 255, 0.36), transparent 72%); filter: blur(5px); pointer-events: none; }
[data-paidax-openai-beam] { position: absolute; z-index: 1; width: 82px; height: 1.5px; transform: rotate(-42deg); background: linear-gradient(90deg, transparent 0%, rgba(79, 124, 232, 0.58) 44%, rgba(255, 255, 255, 0.96) 54%, rgba(164, 132, 238, 0.48) 72%, transparent 100%); filter: blur(0.35px); pointer-events: none; }
[data-paidax-openai-mark] { position: relative; z-index: 2; display: block; flex: none; color: var(--dsw-alias-label-primary); animation: paidax-grok-gleam 6.4s ease-in-out infinite; }
[data-paidax-openai-title] { position: relative; z-index: 2; white-space: normal; text-align: center; font-family: "Space Grotesk", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-size: 29px; font-weight: 500; letter-spacing: -0.028em; line-height: 1; transform: translateY(1.5px); background: linear-gradient(108deg, #161e2e 0%, #161e2e 38%, #7c93bd 49%, #161e2e 60%, #161e2e 100%); background-size: 240% 100%; background-position: 100% 0; -webkit-background-clip: text; background-clip: text; color: transparent; animation: paidax-grok-shimmer 6.4s ease-in-out infinite; }
[data-ds-dark-theme] [data-paidax-openai-title] { background: linear-gradient(108deg, #dbe6f8 0%, #dbe6f8 38%, #ffffff 49%, #dbe6f8 60%, #dbe6f8 100%); background-size: 240% 100%; background-position: 100% 0; -webkit-background-clip: text; background-clip: text; }
@keyframes paidax-grok-breathe { 0%, 100% { transform: scale(0.95) rotate(0deg); opacity: 0.85; } 50% { transform: scale(1.06) rotate(12deg); opacity: 1; } }
@keyframes paidax-grok-gleam { 0%, 72%, 100% { opacity: 0.92; filter: drop-shadow(0 0 0 transparent); } 84% { opacity: 1; filter: drop-shadow(0 0 10px rgba(100, 145, 235, 0.32)); } }
@keyframes paidax-grok-shimmer { 0%, 55% { background-position: 115% 0; } 100% { background-position: -35% 0; } }
@media (prefers-reduced-motion: reduce) { [data-paidax-openai-aura], [data-paidax-openai-mark], [data-paidax-openai-title] { animation: none; } }
@media (max-width: 520px) { [data-paidax-openai-hero] { transform: none; gap: 11px; } [data-paidax-openai-title] { font-size: 24px; } }
`
    function Hero({ size = 34, t }) {
      const markSize = Math.round(size * (40 / 34))
      return h(Fragment, null,
        h('style', null, css),
        h('span', { 'data-paidax-openai-hero': '' },
          h('span', { 'data-paidax-openai-stage': '', 'aria-hidden': true, style: { width: markSize, height: markSize } },
            h('span', { 'data-paidax-openai-aura': '' }),
            h('span', { 'data-paidax-openai-glow': '' }),
            h('span', { 'data-paidax-openai-beam': '' }),
            h('svg', { 'data-paidax-openai-mark': '', width: markSize, height: markSize, viewBox: '0 0 24 24', fill: 'currentColor', fillRule: 'evenodd', 'aria-hidden': true }, h('path', { d: mark }))),
          h('span', { 'data-paidax-openai-title': '' }, t('headline'))))
    }
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('paidax-hero-openai', dictionaries))
        ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({
          name: 'conversation.hero.brand.mark', priority: -100, locale: 'paidax-hero-openai',
        }, Hero))
      },
    }
  },
})
