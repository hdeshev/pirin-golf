# Pirin Golf

In-cabin driving simulator built with TypeScript 7, Vite 8, and PlayCanvas 2.x.

The track follows the real Bulgarian road network from Predela pass through
Razlog and Bansko to the Pirin Golf clubhouse, about 28.8 km in total.

## Controls

- `W` / `↑` — throttle
- `S` / `↓` — brake, then reverse
- `A` `D` / `←` `→` — steer
- `R` — reset to the nearest point on the road

Driving off the carriageway slows the car.

## Track data

`src/track-data.json` was generated from OpenStreetMap data © OpenStreetMap
contributors, available under the ODbL 1.0 licence. It follows national road 19
(relation 102431), the Razlog and Bansko street sections, and the Pirin Golf
access road.

## Commands

```sh
pnpm install
pnpm dev        # local dev server
pnpm build      # typecheck and produce dist/
pnpm test       # Vitest
pnpm lint       # oxlint
pnpm format     # Prettier check
pnpm check      # format check + lint + typecheck + test
```
