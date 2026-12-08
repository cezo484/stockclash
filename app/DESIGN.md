# StockClash — Design Plan

Subject: a boxing arena crossed with a stock-exchange hall. Audience: Base /
Farcaster users in the Meme track. Job: pick a side and vote in one tap.

## Color (6 named tokens)
- `canvas` #0A0A0F — arena floor, near-black page background
- `mat` #15151D — raised scoreboard strips
- `chalk` #F2EFE6 — paper-white type on dark
- `volt` #D7FF3E — electric accent, Side A + the one primary action
- `blood` #FF4A2D — Side B, the opposing corner
- `baseblue` #2E5CFF — chain / Base links only

Volt is never a page wash; it marks Side A and the vote button. Blood marks
Side B. The duel reads as two corners, not as a generic accent.

## Type
- Display: **Anton** (condensed, heavy, boxing-poster) — headlines, symbols,
  scores, the VERSUS medallion. Uppercase only where a poster would shout.
- Body/UI: **Archivo** 400–800 — labels, buttons, tables. Numbers tabular.
- One scale: display 40–96px, section titles 28–40px, body 15–16px.

## Layout (mobile-first)
- Hero = the live VERSUS split: two angled halves (clip-path), one symbol
  each, a round VS medallion pinned in the middle. This is the one bold
  moment; everything below it is quiet.
- Below: full-width scoreboard strips with 2px borders and ticket-stub
  dashed dividers — not rounded cards, no soft shadows.
- Leaderboard = ranked table with giant numerals. Badges = ticket stubs.
- Bottom tab bar on mobile: Arena / Propose / Leaders / Badges / Season.

## Principles
- One memorable element (the VERSUS split); the rest stays disciplined.
- Sharp corners everywhere. No SaaS-card kit, no gradient wash decoration.
- Motion only answers an action (vote stamp, countdown tick). No
  fade-and-slide entrances on every section. Reduced motion respected.
- Copy is sentence case, active voice, from the user's point of view:
  "Vote NVDA", "Settle this battle", "Claim your badge". A button says
  exactly what happens when pressed.

## Self-critique vs. the generic defaults
- Not cream + serif, not a broadsheet, not a single acid accent on black:
  volt + blood only make sense as two opposing corners.
- No 01/02/03 numbered markers — the content is not a sequence.
- No tracked-out ALL-CAPS eyebrow above every heading; display caps appear
  only where a fight poster would use them (symbols, VERSUS, section
  kickers).
- No "A · B · C" meta strings, no "WORD — fragment" labels, no "→" on links.
