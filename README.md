# The Kyle Job: 2AM Showdown

Offline iPhone build of the fighting game. Bundle ID `com.ricardopereira.kylejobshowdown`.

The web build lives in `dist/`. Capacitor serves `www/`, which `scripts/stage-www.js` copies from `dist/`.

```bash
npm ci
node scripts/stage-www.js
npx cap sync ios
```

Codemagic workflow `ios-testflight` in `codemagic.yaml` runs those three commands on a macOS M2 builder, then signs and uploads to TestFlight. It does not start on a normal push. Connect the `app_store_credentials` group in Codemagic before starting it by hand.

Open `ios/App/App.xcodeproj` on a Mac. This app uses Swift Package Manager, so there is no `App.xcworkspace`.
