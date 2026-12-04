# Project rules: Delivery Forecaster

- The spec defines what to build, by its AC IDs. Add no features beyond it.
- `docs/METHOD.md` is binding for the simulation, the percentiles and the health checks.
- Record decisions you have to make in `docs/DECISIONS.md`, creating it if needed.

## Code
- TypeScript (strict), React, ESM. Import local files with a `.js` extension.
- Plain CSS modules (`*.module.css`). Charts are hand-built SVG.
- No packages can be added or installed. Use what `package.json` already has.
- The simulation engine lives in `src/engine/`: pure TypeScript, a seedable random number
  generator, no React or DOM imports.
- The Web Worker is a thin wrapper around the engine.
- URL data is compressed with the browser's `CompressionStream`.
- Use relative URLs: the site is served from a subfolder.

## Tests
- Vitest. Tests sit next to their code in `src/`, named `*.test.ts` or `*.test.tsx`.
- Component tests start with `// @vitest-environment jsdom`. Other tests run in Node.
- jsdom has no Web Worker: test the engine directly, and give components a stand-in.
- Test the engine with fixed seeds.
