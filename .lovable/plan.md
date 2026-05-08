# iOS app bouwen via Capacitor + Xcode

Goed nieuws: Capacitor is al geïnstalleerd in dit project (`capacitor.config.ts` bestaat met appId `nl.allparts.route`). Je hoeft alleen nog de iOS-map toe te voegen en in Xcode te openen.

## Vereisten op je Mac

- macOS met **Xcode** (gratis via App Store)
- **Node.js 18+** (`node -v` om te checken)
- **CocoaPods**: `sudo gem install cocoapods`
- Een Apple ID (gratis voor simulator; betaald Developer-account voor publicatie)

## Stappen (één keer)

1. **Project naar GitHub exporteren** via de "GitHub"-knop rechtsboven in Lovable.
2. **Clone en installeer** in een terminal op je Mac:
   ```bash
   git clone <jouw-repo-url>
   cd <projectmap>
   npm install
   ```
3. **iOS-platform toevoegen**:
   ```bash
   npx cap add ios
   npx cap update ios
   ```
4. **Build de webapp**:
   ```bash
   npm run build
   ```
5. **Sync naar iOS**:
   ```bash
   npx cap sync ios
   ```
6. **Open in Xcode**:
   ```bash
   npx cap open ios
   ```

## In Xcode

1. Selecteer in de bovenbalk een simulator (bijv. *iPhone 15*) of je aangesloten iPhone.
2. Klik op **Signing & Capabilities** → kies je Apple ID als *Team* (anders krijg je een signing-fout).
3. Druk op de **▶ Play**-knop om te builden en te starten.

## Bij elke nieuwe wijziging in Lovable

```bash
git pull
npm install        # alleen als dependencies wijzigden
npm run build
npx cap sync ios
```
Daarna in Xcode opnieuw op ▶ klikken.

## Veelvoorkomende fouten

| Fout | Oplossing |
|------|-----------|
| "No such module 'Capacitor'" | `cd ios/App && pod install` |
| Signing error | Apple ID toevoegen onder Xcode → Settings → Accounts, dan Team kiezen |
| Witte schermen | Check of `npm run build` slaagde en je `npx cap sync` deed |
| `pod: command not found` | `sudo gem install cocoapods` |
| Camera/locatie werkt niet | Permissies in `ios/App/App/Info.plist` toevoegen (NSCameraUsageDescription, NSLocationWhenInUseUsageDescription) |

## Wat ik kan voorbereiden in dit Lovable-project

Niets verplicht — Capacitor is al geconfigureerd. Optioneel kan ik:
- De juiste **iOS permissies-strings** alvast in `capacitor.config.ts` documenteren zodat je weet wat in `Info.plist` moet
- Een **README-sectie** toevoegen met deze stappen voor je team
- De `server.url` in `capacitor.config.ts` controleren (nu uitgecommentarieerd — correct voor productie-build)

Laat me weten of je een van bovenstaande wil, of vertel me bij welke specifieke stap je vastloopt en welke foutmelding je ziet.
