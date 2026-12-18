# The Kyle Job: 2AM Showdown

Offline iPhone build of the fighting game, now running on the [Ikemen GO](https://ikemen-engine.github.io/) fighting engine. Bundle ID `com.ricardopereira.kylejobshowdown`.

The web build lives in `dist/`. Capacitor serves `www/`, which `scripts/stage-www.js` copies from `dist/`.

## What is in the build

- `ikemen.wasm`, `wasm_exec.js`, `main.js`, `fs-shim.js`, `loader.js`, `touch.js`, `fullscreen.js`: the browser build of Ikemen GO (from the open-source [fiiight](https://github.com/mathmati/fiiight) port, MIT license).
- `content.zip`: the game data. It holds the five fighters (Ricardo, Kyle, Jake, Brandon, Hunter), the three stages (Kyle's Living Room, The Driveway, Dollar Lot), and the Ikemen GO screenpack and common data.
- `index.html`, `manifest.json`, `icons/`: the phone shell. It runs fullscreen in landscape and shows touch controls.

The fighters are Ikemen/M.U.G.E.N characters built from the existing The Kyle Job sprite sheets and face art. Each fighter has a `.def`, `.cns`, `.cmd`, `.air`, `.sff` and `movelist.dat` inside `content.zip` under `chars/`. Each stage is under `stages/`.

## Build and ship

```bash
npm ci
node scripts/stage-www.js
npx cap sync ios
```

Codemagic workflow `ios-testflight` in `codemagic.yaml` runs those commands on a macOS M2 builder, then signs and uploads to TestFlight. It does not start on a normal push. Connect the `app_store_credentials` group in Codemagic before starting it by hand.

Open `ios/App/App.xcodeproj` on a Mac. This app uses Swift Package Manager, so there is no `App.xcworkspace`.

## Notes for iPhone

- The game needs iOS 17 or newer, WebGL 2 and WebAssembly.
- The first screen shows the Ikemen GO logo video. Press the screen or wait a few seconds to reach the title menu.
- Touch controls appear on phones. In the menus, use the on-screen pad and buttons, or a connected gamepad.
- Fighter select shows 5 characters. Arcade mode gives a CPU opponent, who now uses a simple CPU AI added for this game.

## Credits and licenses

- Ikemen GO engine: MIT license, https://github.com/ikemen-engine/Ikemen-GO
- Browser port (fiiight): MIT license, https://github.com/mathmati/fiiight
- Ikemen GO default screenpack and lifebar assets: CC-BY 3.0, Ikemen team (see the credits in `content.zip` and the upstream repository)
- The Kyle Job fighters, stages, names and quotes: from this project's existing assets.
