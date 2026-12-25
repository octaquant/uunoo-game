# UUNOO — Zero-Investment (\$0) Launch & Multi-Source Earning Guide

Everything in this repository is pre-configured for **\$0 upfront deployment**, **Web Game Portals (CrazyGames / GameDistribution)**, **Google AdSense H5 Games Ads**, **Telegram Mini Apps**, and later **Play Store (\$25) & App Store (\$99)**.

---

## Step 1: Deploy Backend Free (Render — \$0)
1. Push the `UUNOO` folder to a free GitHub repository.
2. Go to [render.com](https://render.com) → **New +** → **Blueprint** → select your GitHub repo (`render.yaml` is already included!).
3. Copy your live backend URL (e.g. `https://uunoo-multiplayer-server.onrender.com`).

## Step 2: Deploy Frontend Free (Cloudflare Pages — \$0, Unlimited Bandwidth)
1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → connect your GitHub repo.
2. Build settings:
   - **Build command:** `npm run build --workspace=@uunoo/web`
   - **Build output directory:** `apps/web/dist`
   - **Environment Variable:** `VITE_SERVER_URL` = `https://uunoo-multiplayer-server.onrender.com`
3. Deploy! Your live game URL (with `/privacy.html`, `/terms.html`, `/ads.txt`, and 1-tap WhatsApp/Telegram invite sharing) is now online worldwide for **\$0**.

---

## Step 3: Activate Real Ad Revenue (Multiple Sources)

### Source A: CrazyGames / GameDistribution (Fastest \$0 Traffic)
1. In `apps/web/index.html`, uncomment the **CrazyGames Portal SDK v3** script tag.
2. Run `npm run build --workspace=@uunoo/web` and zip the contents of `apps/web/dist/`.
3. Submit at [developer.crazygames.com](https://developer.crazygames.com) — our `adManager.ts` automatically hooks Rewarded Video (`+150 Coins` & `2× Match Rewards`) directly into `window.CrazyGames.SDK.ad.requestAd('rewarded')`!

### Source B: Google AdSense H5 Games Ads (Your Own Website)
1. Apply at [adsense.google.com](https://adsense.google.com) using your Cloudflare Pages URL (Privacy Policy, Terms, and `robots.txt` are already included).
2. Once approved, paste your Publisher ID into `apps/web/public/ads.txt` and uncomment the **Google AdSense H5 Games Ads** script in `apps/web/index.html`.
3. `adManager.ts` automatically routes Rewarded Video buttons to `window.adBreak({ type: 'reward', ... })`.

### Source C: Telegram Mini App (Zero-Cost Group Virality)
1. Message `@BotFather` on Telegram → `/newbot` → `/newapp` → set your Cloudflare Pages URL.
2. Uncomment the Telegram WebApp script in `apps/web/index.html`.
3. Share your bot in gaming groups (`"Play 2v2 UUNOO with live partner cards!"`) + monetize via Adsgram / Telegram Stars.

### Source D: Play Store (\$25) & App Store (\$99) Funded by Web Earnings
1. Once your first \$25 comes in from CrazyGames/AdSense, register on **Google Play Console**.
2. Wrap `apps/web/dist` using **Capacitor** (`npx cap init UUNOO com.uunoo.game && npx cap add android`) and add `@capacitor-community/admob` for native AdMob Rewarded & Interstitial ads.
3. Once your next \$99 comes in, add `npx cap add ios` and publish to the Apple App Store.
