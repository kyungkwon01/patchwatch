# Patchwatch

See what changed in League of Legends between any two patches: champion base
stats, plus item costs, stats and effect text. The data comes live from Riot's
public Data Dragon API.

**Live demo:** https://kyungkwon01.github.io/patchwatch/

## Features

- **Compare any two patches:** the latest patch and the one before it by default, or any pair from the last 48. The "to" list only offers patches newer than "from"
- **Champion base stats:** health, mana, armor, attack range, move speed and the rest, before and after, each change marked as a buff or a nerf
- **Item changes:** cost, every stat (including Ability Haste and Lethality) and effect text, with new and removed shop items listed
- **Changed words highlighted:** each changed effect line is paired with its old version, and only the words that changed are marked, so "10 → 15" stands out without rereading the whole line
- **Honest about the data:** when Riot changes a stat for nearly every champion at once (like a data format change), it's shown as one note instead of 170 fake buffs or nerfs
- **Fast to switch patches:** each patch file is downloaded once and reused, so going back to a comparison makes no new requests
- **Clear loading and errors:** a status line while loading, and a "Try again" button if Data Dragon can't be reached
- **Keyboard and screen reader friendly:** tabs that follow the WAI-ARIA pattern (arrow keys, Home and End), tables with captions and header cells, buff and nerf shown in words as well as color, and Before / After labels on every effect line

## How it works

Data Dragon publishes one JSON file per patch for champions and one for
items. [`App`](src/App.tsx) downloads both files for the two chosen patches
and compares them. The comparisons are plain TypeScript with no React, so
they're easy to test:

- [`src/diff.ts`](src/diff.ts) compares champion stats. A stat that changed
  for at least 80% of champions is reported once as a data change.
- [`src/items.ts`](src/items.ts) keeps only items you can buy on Summoner's
  Rift and matches them by name, because Riot sometimes changes an item's id.
  Stats are read from the item description, which lists more stats than
  Data Dragon's own `stats` field.
- [`src/wordDiff.ts`](src/wordDiff.ts) compares effect text word by word with
  the longest common subsequence algorithm, the same idea `git diff` uses.
  Each old line is paired with the most similar new line; lines that share
  less than half their words are shown as removed and added instead.

[`useAsync`](src/useAsync.ts) ignores answers to requests that are no longer
current, so changing patches quickly never shows the wrong comparison.

## What it can't show

Data Dragon doesn't include the numbers in champion abilities (damage,
scaling and so on), so ability changes aren't shown. Riot's item text
sometimes has missing or odd numbers too; Patchwatch shows the data as Riot
published it.

## Tech

React 19 · TypeScript (strict) · Vite · Vitest · Testing Library · Riot Data Dragon

## Run it locally

No API key is needed.

```bash
npm install
npm run dev
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run unit and component tests |
| `npm run typecheck` | Type-check without building |
| `npm run build` | Production build into `dist/` |

## Deploy

Every push to `main` runs the tests, builds the app, and deploys it to GitHub
Pages through [GitHub Actions](.github/workflows/deploy.yml).

## License

[MIT](LICENSE)

Patchwatch isn't endorsed by Riot Games and doesn't reflect the views or
opinions of Riot Games or anyone officially involved in producing or managing
Riot Games properties. Riot Games and all associated properties are trademarks
or registered trademarks of Riot Games, Inc.
