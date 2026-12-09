# Malformed response recovery

Retries `MALFORMED_RESPONSE` at the failed agent step for the `deepseek-account` and `deepseek-official` routes. It does not repair or execute malformed tool arguments, modify provider settings, or retry direct LLM stream consumers. Failed attempts remain outside model-visible history. Each retry is a new request and may be billed.

The default budget is three additional retries per step; `maxRetries` accepts 0–10. `initialDelayMs` defaults to 500 ms and accepts 1–60000 ms; delay doubles for each malformed attempt and is capped at 60000 ms. Configure these fields on the plugin row. The budget counts all recorded malformed attempts in the step, including attempts retried by other recovery listeners, so it can be exhausted conservatively. Other recovery listeners have their own budgets and may make additional requests.

When the provider policy already includes `MALFORMED_RESPONSE`, or uses `always`, the plugin delegates rather than adding its own retries. It also delegates if no provider policy is available. This does not enable an absent official retry executor. On exhaustion the original failure remains terminal unless another recovery listener handles it. Stopping the turn or unloading the plugin cancels its waiting retry.
