<p align="center">
  <img src="extension/public/icons/icon128.png" alt="RuleCheck for Reddit Logo" width="72" height="72" />
</p>

<h1 align="center">Subreddit Post Analyzing and Checking (SPAC)</h1>

<p align="center">
  A Chrome/Brave extension + Cloudflare Worker backend that checks Reddit posts against subreddit rules before publishing, using <strong>Gemini 3.5 Flash Lite</strong> with <strong>Groq</strong> as an automatic fallback.
</p>

---

## Live Hosted Backend

If you just want to test the extension right away without deploying your own backend, you can use our live Worker URL:

- **API Base URL:** `https://spac-rule-checker-api.your-spac.workers.dev`
- **Health Check:** `https://spac-rule-checker-api.your-spac.workers.dev/health`

To connect the extension to it:
1. Build and load the extension (steps below).
2. Click the **RuleCheck for Reddit** icon in your browser toolbar.
3. Expand **Backend Settings**, paste `https://spac-rule-checker-api.your-spac.workers.dev`, and click **Save URL**.

---

## Project Structure

- `extension/` — Chrome / Brave Extension (Manifest V3, TypeScript + esbuild)
- `backend/` — Cloudflare Worker API (`GET /health`, `POST /api/check`, `POST /api/feedback`)
- `skills/reddit-rulecheck/` — Portable AI Agent Skill (`SKILL.md` + zero-dependency rule fetcher)

---

## Quick Start (Use the Extension Locally)

### 1. Build the Extension

```bash
cd extension
npm install
npm run build
```

### 2. Load in Chrome or Brave

1. Open `chrome://extensions/` (or `brave://extensions/`).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `extension/dist` folder.
4. Open any subreddit's Create Post page (for example, `https://www.reddit.com/r/SideProject/submit`), write a title/body, and click **Check Rules** next to the **Post** button.

---

## Self-Hosting & Custom Deployment (For Developers)

If you want to customize the prompts, rate limits, or models and deploy your own backend:

### Step 1: Run the Backend Locally

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Create your local secrets file:
   ```bash
   cp .dev.vars.example .dev.vars
   ```
3. Open `backend/.dev.vars` and add at least one API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GROQ_API_KEY=your_groq_api_key_here
   ```
4. Start the local Worker:
   ```bash
   npm run dev
   ```
   The local API will run at `http://127.0.0.1:8787` (which is also the extension's default local URL).

### Step 2: Customize Backend Config (Optional)

Edit `backend/wrangler.toml` to change:
- `name` — Your Cloudflare Worker name (determines `<name>.<subdomain>.workers.dev`).
- `GEMINI_MODEL` — Default: `"gemini-3.5-flash-lite"`.
- `GROQ_MODEL` — Default fallback: `"openai/gpt-oss-20b"`.
- `DAILY_LIMIT` — Free checks per user per day (default: `"20"`).
- `SPAC_KV` — Optional Cloudflare KV namespace binding for persistent rate limiting and feedback storage.

### Step 3: Deploy Your Own Cloudflare Worker

1. Log in to Cloudflare (first time only):
   ```bash
   cd backend
   npx wrangler login
   ```
2. Upload your API keys as encrypted Cloudflare secrets (never put keys in `wrangler.toml`):
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put GROQ_API_KEY
   ```
3. Deploy:
   ```bash
   npm run deploy
   ```
   If prompted to register a `workers.dev` subdomain, answer **Yes (`Y`)** and choose a subdomain. Wrangler will print your live URL, e.g. `https://<worker-name>.<your-subdomain>.workers.dev`.

### Step 4: Point the Extension to Your Custom Backend

- **Option A (Quick test via Popup):** Open the extension popup → **Backend Settings** → enter your Worker URL → **Save URL**.
- **Option B (Hardcode as default before distributing):**
  1. Update `DEFAULT_BACKEND_URL` in `extension/src/shared/storage.ts` to your Worker URL.
  2. Add `"https://*.workers.dev/*"` (or your custom domain) to `host_permissions` in `extension/public/manifest.json`.
  3. Rebuild the extension:
     ```bash
     cd extension
     npm run build
     ```
  4. Reload the extension in `chrome://extensions/` or `brave://extensions/`.

---

## Use as an AI Agent Skill (Claude, Antigravity, Cursor, Codex, etc.)

You can use **RuleCheck for Reddit** directly inside your AI coding agent or chat workflow — no browser extension or backend required.

### Skill Location

```text
skills/reddit-rulecheck/
├── SKILL.md
└── scripts/
    └── fetch_rules.mjs   # Zero-dependency Node.js 18+ helper
```

### Install

Copy `skills/reddit-rulecheck` into your agent's skills directory:

- **Claude Code (global):** `~/.claude/skills/reddit-rulecheck`
- **Claude Code (per project):** `.claude/skills/reddit-rulecheck`
- **Antigravity / other `SKILL.md`-compatible agents:** copy into your agent's `skills/` directory
- **Claude.ai / ChatGPT (no shell access):** paste or upload `skills/reddit-rulecheck/SKILL.md` into Project / Custom Instructions

### Example Prompts

- *"Check this draft for `r/SideProject`: Title: ... Body: ..."*
- *"Will this post get removed from `r/developersIndia`?"*
- *"Write a rule-compliant Reddit post for `r/SomebodyMakeThis` about my idea."*

When shell access is available, the agent runs `scripts/fetch_rules.mjs <subreddit>` to fetch `about/rules.json`, `about.json`, and linked `/wiki/...` rule URLs. If Reddit blocks the request, it falls back to web search or asks you to paste the sidebar rules.
