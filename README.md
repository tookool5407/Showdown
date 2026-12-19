# The Kyle Job: 2AM Showdown

Fighting game for iPhone and the web, running on the [Ikemen GO](https://ikemen-engine.github.io/) engine. Bundle ID `com.ricardopereira.kylejobshowdown`.

The web build lives in `dist/`. Capacitor serves `www/`, which `scripts/stage-www.js` copies from `dist/`.

## What is in the build

- `ikemen.wasm`, `wasm_exec.js`, `main.js`, `fs-shim.js`, `loader.js`, `touch.js`, `fullscreen.js`: the browser build of Ikemen GO (from the open-source [fiiight](https://github.com/mathmati/fiiight) port, MIT license). The wasm is rebuilt with a WebRTC data-channel transport for netplay, so online fights work in the browser.
- `content.zip`: the game data. It holds the five fighters (Ricardo, Kyle, Jake, Brandon, Hunter), the three stages (Kyle's Living Room, The Driveway, Dollar Lot), and the Ikemen GO screenpack and common data.
- `index.html`, `manifest.json`, `icons/`, `menu/`: the phone shell and setup menu. The menu has fighter portraits and stage pictures.
- `menu.js`, `lobby.js`, `peerjs.min.js`: the touch-first setup menu, the CPU and lobby screens, and the PeerJS lobby-code connection.

The fighters are Ikemen/M.U.G.E.N characters built from the existing The Kyle Job sprite sheets and face art. Each fighter has a `.def`, `.cns`, `.cmd`, `.air`, `.sff` and `movelist.dat` inside `content.zip` under `chars/`. Each stage is under `stages/`.

## Game modes

- **Fight CPU**: pick your fighter, the CPU fighter, the CPU difficulty (Easy, Normal, Hard, Insane) and the stage. The menu starts the fight straight away with Ikemen quick-VS flags, so no engine menus are needed.
- **Movement and punch effects**: Ricardo, Jake, Brandon and Hunter have new forward walk, backward walk, step-in, forward dash and dash recovery frames. Double-tap forward to dash; the dash ends in a short recovery. Punch hits show new comic-style impact bursts with electric arcs and screen shake, and each punch throws a gold slash trail.
- **Play with a friend**: one player creates a lobby and shares the 6-character code. The other player enters the code and picks their own fighter. The host picks the stage. Both games start the same match and exchange inputs over a WebRTC data channel. A PeerJS public broker is used only to connect the two players by code; game data does not go through a game server.
- **Rematch**: after a CPU match, tap Rematch to reload the same fight. Main Menu returns to the setup screen.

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
- The setup menu opens first. Tap big buttons to pick fighters, difficulty, stage or lobby mode.
- In a fight, touch controls appear: D-pad bottom-left, five action buttons bottom-right in a tight cluster (red SUPER at the top left, HEAVY at the top, LIGHT below SUPER, BLOCK on the right and KICK at the bottom), MENU top-left, and a pad on/off button top-right. START and ESC sit at the bottom center. The SUPER button plays the two quarter-circle-forward motions and a light punch automatically. Double-tap forward on the D-pad to dash.
- Turn the phone sideways to play. A hint asks for landscape if the phone is upright during a fight.
- Online play needs internet on both phones. Both players should use the same build of the app.
- The first time `content.zip` is needed, the shell downloads game data. Later plays use the cached data.

## Credits and licenses

- Ikemen GO engine: MIT license, https://github.com/ikemen-engine/Ikemen-GO
- Browser port (fiiight): MIT license, https://github.com/mathmati/fiiight
- PeerJS: MIT license, https://github.com/peers/peerjs
- Ikemen GO default screenpack and lifebar assets: CC-BY 3.0, Ikemen team (see the credits in `content.zip` and the upstream repository)
- The Kyle Job fighters, stages, names and quotes: from this project's existing assets.
