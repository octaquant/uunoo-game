# 🃏 UUNOO — Play Together. Rule the Deck.

![UUNOO Cover Banner](./docs/UUNOO_Promo_Cover_16x9.jpg)

**UUNOO** is a fast-paced, real-time multiplayer 4-color card game built for **Web, Android, and iOS** — featuring **2v2 Team Up (live partner cards!)**, the exclusive **Magic `DRAWER` Color-Flush Card**, **Blitz 8s**, **Chaos Deck**, and **2–8 player private rooms** with 1-tap WhatsApp & Telegram invites.

---

## 🌐 Play Live Right Now (Zero Download)
- **Web App (Cloudflare Pages):** https://uunoo-game.pages.dev
- **itch.io Portal:** https://octaquant.itch.io/uunoo-4-color-card-arena
- **Multiplayer Server (Render):** https://uunoo-multiplayer-server.onrender.com

---

## ✨ Key Features
- **🤝 2v2 Team Up (Live Partner Cards):** Sit opposite your teammate and see each other's actual face-up cards in real time to set up combos!
- **⚡ Exclusive Magic `DRAWER` Card:** Play a `DRAWER` card to flush **every card of that color** from your hand in a single move — and stack any color's `DRAWER` on top!
- **🎨 Dynamic Color-Shifting Arena:** The entire table smoothly transitions to match the active card color (Crimson, Azure, Emerald, Amber) for instant visual clarity.
- **🃏 Real-Life Card Table Physics:** Opening riffle-shuffle & 7-card deal intro, directional flying card throws, scattered multi-card discard stack, multi-card `+2`/`+4` penalty draw animations, and a rotating turn pointer arrow.
- **🔊 Procedural Music, Card SFX & Voice Callouts:** Separate **Music** and **SFX** toggles with voice callouts for `Skip!`, `Reverse!`, `Plus Two!`, `Plus Four!`, `Wild Card!`, `Drawer! Color Flush!`, and `Uno!`.
- **📱 Cross-Platform Native Ready:** Landscape-first on phones, portrait & landscape on tablets, plus wrapped **Native Android (`apps/web/android`)** & **Native iOS (`apps/web/ios`)** apps with **Google AdMob** support.

---

## 📸 Screenshots

| 2v2 Team Up Live Table | Magic `DRAWER` 3-Card Flush |
| :---: | :---: |
| ![2v2 Table](./docs/UUNOO_Screenshot_2_2v2Table.png) | ![DRAWER Flush](./docs/UUNOO_Screenshot_3_DrawerFlush.png) |

---

## 📂 Project Structure
- `apps/web` — React + TypeScript + Tailwind CSS frontend
  - `apps/web/android` — **Native Android App (Capacitor + Google AdMob)**
  - `apps/web/ios` — **Native iOS App (Capacitor + SwiftPM + Google AdMob)**
- `apps/server` — Authoritative Fastify + Socket.IO real-time multiplayer server
- `packages/game-engine` — Pure card rules, deck builder (`116` cards incl. `DRAWER`), fair-play AI, and progression
- `packages/assets` — Custom SVG card art, 3D UUNOO logo, and procedural Web Audio sound/music engine
- `packages/shared-types` & `packages/networking` — Shared TypeScript schemas and Socket.IO protocol
- `releases/UUNOO_Portal_Build.zip` — Ready-to-upload HTML5 portal bundle
- `ci/build-mobile.yml` — Free GitHub Actions cloud builder for Android `.apk`

---

## 🚀 Local Development
```bash
npm install
npm run dev
```
- **Web:** `http://localhost:5173`
- **Server:** `http://localhost:3001`

---

## 📱 Build Android APK & iOS App (Capacitor)
```bash
# 1. Build web & sync into native Android + iOS projects
npm run mobile:sync --workspace=@uunoo/web

# 2. Open in Android Studio or Xcode
npm run android:open --workspace=@uunoo/web
npm run ios:open --workspace=@uunoo/web
```
Or copy `ci/build-mobile.yml` into **GitHub Actions → New workflow** to compile a downloadable **`UUNOO.apk`** in the cloud for free!

---

## 📖 Launch & Marketing Guides
- [LAUNCH_AND_EARN_GUIDE.md](./LAUNCH_AND_EARN_GUIDE.md) — \$0 Deployment & Monetization Playbook
- [WORLDWIDE_PROMO_KIT.md](./WORLDWIDE_PROMO_KIT.md) — Copy-paste launch posts & 5 viral Reels/Shorts scripts
