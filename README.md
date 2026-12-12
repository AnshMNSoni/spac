# RuleCheck for Reddit

A Chrome/Brave extension + Cloudflare Worker backend that checks Reddit posts against subreddit rules before publishing, using **Gemini 3.5 Flash Lite** with **Groq** as an automatic fallback.

## Structure

- `extension/` — Chrome/Brave Extension (Manifest V3, TypeScript + esbuild)
- `backend/` — Cloudflare Worker API (`POST /api/check`, `POST /api/feedback`)

## Quick Start (Local Development)

### 1. Start the Backend

```bash
cd backend
npm install
cp .dev.vars.example .dev.vars
# Edit .dev.vars and add GEMINI_API_KEY and/or GROQ_API_KEY
npm run dev
```

The worker runs at `http://127.0.0.1:8787`.

### 2. Build the Extension

```bash
cd extension
npm install
npm run build
```

### 3. Load in Chrome or Brave

1. Open `chrome://extensions/` (or `brave://extensions/`)
2. Enable **Developer mode**
3. Click **Load unpacked** and select `extension/dist`
4. Open any subreddit's Create Post page (e.g. `https://www.reddit.com/r/SideProject/submit`) and click **Check Rules** next to the Post button.

## Deploying the Backend (Cloudflare Workers)

1. Log in to Cloudflare (first time only):
   ```bash
   cd backend
   npx wrangler login
   ```
2. Set your API key secrets on Cloudflare:
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put GROQ_API_KEY
   ```
3. Deploy the Worker:
   ```bash
   npm run deploy
   ```
   Wrangler will print your live URL, e.g. `https://spac-rule-checker-api.<your-subdomain>.workers.dev`.
4. Point the extension to your live Worker:
   - For quick testing: open the extension popup → **Backend Settings** → paste your `https://...workers.dev` URL → **Save URL**.
   - Before publishing to the Chrome Web Store: update `DEFAULT_BACKEND_URL` in `extension/src/shared/storage.ts` and add `"https://*.workers.dev/*"` (or your custom domain) to `host_permissions` in `extension/public/manifest.json`, then run `npm run build`.
