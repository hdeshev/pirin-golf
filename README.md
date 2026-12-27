# Pirin Golf

In-cabin driving simulator built with TypeScript 7, Vite 8, and PlayCanvas 2.x.

The track follows the real Bulgarian road network from Predela pass through
Razlog and Bansko into Pirin Golf and on to Hotel Terra, about 27.3 km in
total. The drive starts 4 km downhill from Predela towards Razlog.

Stylised 3D pins mark every waypoint and named place along the route.

## Controls

- `W` / `↑` — throttle
- `S` / `↓` — brake, then reverse
- `A` `D` / `←` `→` — steer
- `R` — reset to the nearest point on the road

Driving off the carriageway slows the car.

On touch devices and narrow screens, on-screen controls provide a circular
steering pad (touch its left or right half), boost and stop buttons. Mobile
landscape tries to enter fullscreen on orientation change and on the next
touch.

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
