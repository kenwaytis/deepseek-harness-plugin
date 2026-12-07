# ChatGPT subscription channel

Version 0.3.1 supports DSH **0.2.2-rc.5** and **0.2.3-alpha.3**. Sign in through ChatGPT OAuth, discover subscription models, and route requests through the existing pi-ai adapter. Credentials remain in DSH's credential store.

Model management has moved to **@paidax/dsh-model-center** (0.1.5 supports both DSH versions): model defaults, reasoning preferences, context budget controls, available levels, favorites and Fast controls belong there. Without Model center, the original Models page still gets a compact sign-in/refresh/disconnect card and the provider still supplies models.

The channel exposes a Host-only `paidaxChatgpt` service for safe account operations and capability editing. It never returns OAuth grants to the model center. When Model center is active, the adapter captures Fast independently for each request/session; title and other auxiliary requests never inherit conversation Fast. Legacy per-model Fast values are retained as migration defaults, but this version no longer exposes a second global Fast writer.

Install the updated channel and Model center together via Plugins → Add plugin, then restart DSH when replacing already-loaded JavaScript. Disabling Model center leaves the channel functional and uses the preserved legacy Fast defaults. Fast requests use the provider's `priority` service tier; availability, speed and charges depend on the upstream service.

Tests cover OAuth-only routing, model discovery, image attachments, capability overrides, overload classification, and simultaneous direct/prepared requests with different Fast selections. Actual account login and rendered appearance have not been exercised in the current implementation environment.
