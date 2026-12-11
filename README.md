# Coalesce

Coalesce toward the singularity.

Source: <https://github.com/timteichmann/coalesce>

A merge-and-build game for phones and the browser. Start in the stone age by
merging stones and sticks, turn what you make into spawners, then build an
ever-growing factory of machines and conveyor belts that produces and merges
on its own, era by era, all the way to the singularity: the ultimate merge.

It is a static web app: no account, no server, no tracking, no ads. Saves
stay on your device.

## Development

Needs Node 22 or newer.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Typecheck and build into `dist/` |
| `npm run preview` | Serve the built `dist/` |
| `npm test` | Run the tests |
| `npm run typecheck` | Typecheck only |
| `npm run version:next` | Print the version the next deploy will get |
| `npm run shots` | Render every scene on several screens into `shots/*.png`, without a browser |
| `npm run browse` | Open the game in headless Chromium, screenshot it to `shots/browse.png` and print console errors |
| `npm run bench:stress` | Benchmark the world renderer (`?stress`) in throttled headless Chromium at several zooms |
| `node tools/icon.ts <size> <out.png>` | Render the icon pixel map (`assets-src/branding/icon.txt`) to a PNG |

## Licence

The code and assets are free software under the
[GNU Affero General Public License v3.0 only](LICENSE)
(`SPDX-License-Identifier: AGPL-3.0-only`).

The name "Coalesce" and its logo are all rights reserved; see
[assets/branding/README.md](assets/branding/README.md).

Issues are welcome; pull requests are not accepted. See
[CONTRIBUTING.md](CONTRIBUTING.md).
