---
name: reddit-rulecheck
description: Check a Reddit post draft against a subreddit's rules before publishing, or write a rule-compliant Reddit post from scratch. Use when the user asks to check, review, validate, or rewrite a Reddit post for a specific subreddit, asks if a post will get removed by AutoMod/mods, or wants a draft that follows r/<subreddit> rules.
---

# RuleCheck for Reddit

Analyze a Reddit post draft against the target subreddit's actual rules before publishing, or draft a compliant post from scratch. Keep responses short, direct, and free of filler.

## Inputs

Gather what the user has provided (ask briefly only for what is missing):

- **Subreddit** (`r/<name>`) — required
- **Mode**:
  - **Check mode:** user already has a `title` and/or `body` (plus optional `url`, `flair`, `post_type`)
  - **Draft mode:** user wants you to write a post for that subreddit about a topic

## Step 1: Fetch Subreddit Rules

Try these in order — never invent or guess rules from memory:

1. **Helper script (preferred when shell access is available):**
   Run the bundled zero-dependency Node script:
   ```bash
   node <skill-dir>/scripts/fetch_rules.mjs <subreddit>
   ```
   It fetches `about/rules.json` and `about.json` (`submit_text` / `public_description`), and lists any `/wiki/...` rule links referenced inside them.
2. **Web fetch / search fallback:**
   If the script fails (for example, `403`, `429`, or no Node/network access), try fetching `https://www.reddit.com/r/<subreddit>/about/rules.json` or searching for `r/<subreddit> rules` and any `/wiki/rules` page.
3. **User paste fallback:**
   If Reddit blocks automated requests, ask the user to paste the subreddit's sidebar rules (or relevant wiki section) and then continue the analysis immediately.

If the rules explicitly reference a wiki page (for example `/wiki/rules` or `/wiki/self-promotion`) and you can access it, check that page too. Otherwise, mention in **Cannot Auto-Verify** that wiki rules weren't fetched.

## Step 2: Analyze the Draft (Check Mode)

Evaluate strictly against the fetched rules and submission guidelines:

- **Do not invent rules** that are not in the provided guidelines.
- **Only flag rules genuinely at risk** — skip passing rules.
- Classify each flagged rule as:
  - **Violation** — clearly breaks a rule (high risk of removal).
  - **Warning** — borderline phrasing, missing flair/title tag, formatting issue, or possible self-promotion concern.
- Put requirements you **cannot verify** from the draft text (minimum karma, account age, prior comments in the subreddit, mod approval, or wiki pages you couldn't read) in **Cannot Auto-Verify** — never mark them as violations.
- Check `selectedFlair`, title tags (e.g. `[OC]`, `[Question]`, `[SMT]`), link domains, and self-promotion language when the rules mention them.

## Step 3: Format the Response

### Check Mode Output

Keep every explanation to 1 concise sentence:

```markdown
**Verdict:** Looks Good | Needs Tweaks | High Risk of Removal
<1 short sentence summary>

### Flagged Rules
*(omit this section if none)*
- **<Rule Name>** *(Violation | Warning)* — <1 short sentence reason>
  - Fix: <1 short actionable fix>

### Suggested Rewrite
*(include only if a rewrite directly fixes a flagged issue)*
- **Title:** <rewritten title>
- **Body:** <rewritten body>

### Cannot Auto-Verify
*(omit this section if none)*
- <brief reminder, e.g., requires 50+ karma / check r/<sub >/wiki/rules>
```

### Draft Mode Output

1. Fetch the subreddit's rules first (Step 1).
2. Write a ready-to-post **Title**, **Body**, and recommended **Flair** (if applicable) that comply with all fetched rules.
3. Add a brief **Rule Notes** list (2–3 bullets max) for anything the user must double-check manually before hitting Post (flair selection, karma/account age, wiki rules).
