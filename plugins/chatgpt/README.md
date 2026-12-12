# ChatGPT subscription channel

Version **0.3.4** supports DSH **0.2.2-rc.5** and **0.2.3-alpha.3**. Sign in through ChatGPT OAuth, discover subscription models, and send streaming Responses requests through the existing pi-ai adapter. The independent `paidax-chatgpt` route never falls back to an API key. Existing OAuth grants, device IDs, cached models, Fast defaults and capability overrides remain intact.

## Models and capabilities

Only account-returned models with `visibility: list` are registered. Discovery uses `/v1/models?client_version=0.177.3` with the existing direct ChatGPT OAuth grant; this is a catalog protocol version, not a claim that DSH is Codex. No requests or credentials are redirected to a different channel. Refresh bypasses HTTP caches and replaces the saved catalog only after a valid successful response. An authoritative empty list removes unavailable models. Network errors retain the previous snapshot. Startup reads the saved snapshot without network access; use **Refresh models** after a rollout or account-access change.

Resolution is per field: **user capability override → account metadata → bundled subscription fallback → legacy model catalog/preset**. Account context, supported ordinary reasoning levels, default reasoning, modalities, parallel tool support and service tiers survive cache/restart. Only safe capability fields are cached; upstream prompts and Harness-specific modes are discarded. Existing user overrides remain authoritative until reset.

### GPT-6.3 Astra

| Capability | Subscription-channel behavior |
| --- | --- |
| ID / fallback name | `gpt-6.3-astra` / GPT-6.3 Astra; account display names are preserved |
| Context budget | 272,000 by default; prefer the account's `context_window` |
| Maximum Codex context | 872,000, exposed as capability information, never automatically selected |
| Output capability | 128,000; prefer a valid account `max_output_tokens` when supplied |
| Ordinary reasoning | `low`, `medium`, `high`, `xhigh`, `max`, transmitted without approximation |
| Provider default reasoning | Account `default_reasoning_level`; static fallback `low` |
| Inputs in this transport | Text and images |
| Parallel tool calls | Supported |
| Standard / Fast | Standard omits `service_tier`; Fast sends `service_tier: priority` |

The public API's 1,050,000 combined window and 922,000 maximum input are **not** the subscription budget. DSH `context.contextWindow` controls token pressure/compaction. A personal budget override changes that local value only; it does not grant extra upstream capacity. DSH compaction retains its existing threshold and output-reservation policy.

The catalog's `maxTokens` is output capability, not an adapter-configured request default. This plugin does not set DSH `defaultMaxTokens` to 128,000 or reserve that amount on every request. The current direct ChatGPT OAuth transport omits unsupported `max_output_tokens`; the model center displays the capability separately from request defaults.

The current account used for validation returned **medium** as its provider default, while Codex 0.177.3's bundled catalog says **low**. The account value wins in the channel. **Model center deliberately continues to prefer High** when the user has not saved another preference. Explicit session selections and saved model preferences remain unchanged.

Audio appears in Astra's upstream model metadata, but DSH's current generic message/attachment path does not carry native audio. Video requires a separate hosted tool interface. Neither is advertised as an input in this plugin. `ultra`, `persistent` and other Harness-only modes are filtered out, never exposed, simulated, or mapped to ordinary efforts. Ultrafast is not offered.

## Model center and Fast

**@paidax/dsh-model-center** owns selection, user preferences, favorites, titles, context editing and Fast controls. Version **0.1.10** also displays the subscription output capability and respects explicit per-model Fast availability. Without Model center the channel still supplies native models and a compact sign-in/refresh/disconnect card.

Fast is captured once per admitted request/session, including prepared calls. Concurrent Standard/Fast streams never share mutable transport flags. Title generation and other auxiliary requests never inherit conversation Fast. Legacy per-model Fast values remain migration defaults. Fast availability, actual speed and usage charges depend on the upstream account; HTTP success does not prove a particular latency improvement.

Reasoning can change between model requests within a conversation. Direct ChatGPT sign-in uses top-level `reasoning.effort`; pi-ai intentionally omits the `configuration_update` items this route does not accept. Tool calls/results, encrypted reasoning replay, prompt-cache keys and SSE parsing continue to use pi-ai/DSH's native implementation.

## Install and verify

Install this directory and the updated Model center via **Plugins → Add plugin**. Restart DSH when replacing already-loaded JavaScript. These packages need no compilation; `npm pack --ignore-scripts` packages the checked-in modules and JSON fallbacks. No DSH Core changes or pi-ai transport upgrade are required; the transport remains pinned to **1.3.0**. Latest pi-ai **1.10.0** was inspected and has the same five ordinary Astra wire efforts; its model data agrees with this fallback.

Run `npm test` and `node --expose-internals tests/bundles-host.mjs` from the repository root. Tests cover discovery/version/visibility, legacy and new caches, refresh failures/empty lists, metadata precedence, user overrides, all five reasoning values through Model center to the wire, concurrency, auxiliary calls, images, tool replay, cancellation and OAuth-only routing.

On 2026-12-12, small live requests using an existing ChatGPT Pro OAuth grant successfully completed for all five ordinary efforts in Standard mode and for Low in Fast mode. This validates the actual account route, not public API-key access. Credentials were neither logged nor changed. Native Host assembly was also verified on DSH 0.2.2-rc.5. Live GUI rendering and replacement of the user's installed package require the Plugin Manager/browser tools, which were unavailable in the development session; local package/Host checks are not a claim that the current GUI has reloaded.

## Upstream references

- [OpenAI release announcement](https://openai.com/index/introducing-gpt-6-3-astra/)
- [Official API specification](https://developers.openai.com/api/docs/models/gpt-6.3-astra)
- [Codex 0.177.3 release](https://github.com/openai/codex/releases/tag/rust-v0.177.3)
- [Codex bundled subscription catalog](https://raw.githubusercontent.com/openai/codex/rust-v0.177.3/codex-rs/models-manager/models.json)
- [Official model adaptation](https://github.com/openai/codex/pull/67276)

The account catalog and real requests take precedence over public API specifications and static references.
