# Changelog

## 0.3.4 — 2026-12-12

- Add the GPT-6.3 Astra subscription fallback with a 272k default context, 872k maximum context metadata, 128k output capability and Low fallback reasoning.
- Preserve safe account capability metadata across discovery, cache, refresh and restart. Account fields override static fallback data; saved user capability overrides remain highest priority.
- Request catalog protocol version 0.177.3, respect visibility, reject duplicate entries, and accept authoritative empty catalogs without retaining removed models.
- Support all five ordinary Astra reasoning levels end to end. Filter Harness-only modes without aliases or downgrade mappings. Keep Model center's deliberate High preference unchanged.
- Materialize the account's default reasoning consistently in resolved/prepared/direct calls, and keep prepared capabilities pinned across asynchronous Fast resolution and refresh.
- Preserve isolated Standard/Fast requests and OAuth-only routing; honor explicit Fast availability and parallel-tool capability. Auxiliary requests cannot inherit Fast.
- Register only text/image inputs supported by the current message path. Preserve native streaming, prompt-cache and tool-history handling.
- Add cache/restart, capability precedence, five-effort wire, Model center persistence, concurrent transport, tool replay and cancellation regressions. Live ChatGPT OAuth validation passed for five Standard efforts and Low Fast.
- Retain pi-ai 1.3.0 transport and the existing DSH 0.2.2-rc.5 / 0.2.3-alpha.3 compatibility range. No Core change is needed.

## 0.3.3

Existing release: session-aware Fast transport and safe local usage telemetry. The discovery index retains its original release record.
