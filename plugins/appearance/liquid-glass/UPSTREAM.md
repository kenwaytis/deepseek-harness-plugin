# Liquid Glass UI (vendored)

- Upstream: <https://github.com/bilalgursen/liquid-glass> — MIT, see `LICENSE`
- Commit: `54339a38f2c8df4fd52243ece1e813cc4eeeaa86`
- Copied verbatim: `engine.ts`, `dom-snapshot.ts`, `glass-layer.tsx`
- Local addition: `enhance.js`, which mounts the kit's glass on the composer card and its
  send action

`client.js` embeds the bundled kit between the `liquid-glass vendor` markers, because a
client plugin ships one browser bundle and cannot import sibling files. After changing
anything here, rebuild it (needs esbuild; the pinned version is fetched through `npx`):

```bash
node scripts/build-appearance-glass.js
```

The engine is a page-level singleton created on the first mount. It registers window
pointer, keyboard and resize listeners plus a body MutationObserver, and it keeps them
after this plugin stops, because the kit exposes no teardown. Stopping the palette unmounts
every glass added here and removes its canvas, so nothing is drawn and no frame is
scheduled; without WebGL2, or with reduced transparency or forced colours requested, the
palette's CSS look stays as it was.
