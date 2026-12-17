# Pokémon Binder Planner — Design

Date: 2026-12-17
Status: final draft, awaiting owner approval

## 1. Intent and the why

The owner collects Pokémon cards in real, physical 9-pocket binders. They do **not** want to
master-set (collect every card in a set): that's too expensive and means chasing costly
"chase" cards. Instead they build **their own binders, to their own theme and budget**.

The web app is the **planner and tracker** for those physical binders:

- See a **visual layout** of each binder, page by page, before and while buying.
- For each pocket, **search a Pokémon** (e.g. "Diglett"), see **every English card version ever
  printed**, and **pick one** to go in that pocket.
- Track **got it / still need it**, what was **paid**, and what's left to spend.
- Help **source** cards: a market value on each card, plus one-tap links to eBay and Vinted
  searches for that exact card.

Used on **both phone (out at card shops and fairs) and laptop (at home)**, with the same data on
both.

## 2. Goals

1. **Binders**: create, rename, delete many binders. Each binder has a name and an ordered list
   of pockets laid out as 9-pocket (3×3) pages.
2. **Start points for a new binder**:
   - **By region**: pockets pre-filled with that region's Pokémon in National Pokédex order
     (Kanto #1–151, Johto #152–251, Hoenn #252–386, Sinnoh #387–493, Unova #494–649,
     Kalos #650–721, Alola #722–809, Galar #810–905, Paldea #906–1025).
   - **By type**: pre-filled with every Pokémon of one type (Grass, Fire, Water, …), in Pokédex
     order; the user trims it down.
   - **Blank / own theme**: empty; the user adds Pokémon one at a time in their own order.
   - **Ideas** (suggested presets): Starters, Eeveelutions, Legendaries, Forest (Grass + Bug types),
     Ocean (Water types). These are just pre-filled lists the user can edit afterwards.
3. **Pocket model**: each pocket has a **Pokémon** (species) and, optionally, a **chosen card**.
   **Fixed pockets (owner's decision)**: pockets never shift by accident, so the screen always
   matches what is already sleeved. New pockets go at the end of the binder or into an empty
   gap. Removing a pocket's Pokémon leaves an empty pocket in place. A deliberate **"Move"**
   action lets the user move or swap a pocket's contents to a chosen position on purpose.
4. **Card picker**: tapping a pocket opens a search of all English cards for that Pokémon, shown
   as a grid of **real card images** with **name, set name, card number**, and **market value**.
   Picking one assigns it to the pocket. The user can change their pick later.
   **Exact version (owner's decision)**: after choosing a card, the user picks which version
   they want from those that exist for it (e.g. Normal, Reverse holo, Holo, 1st Edition).
   The market value, the eBay/Vinted search text and the stored pick all follow that version.
   If the database has no separate price for that version, show the card's general price
   marked "price for normal version".
   A free-text search (any Pokémon name) is also available, for blank binders.
5. **Status per pocket**: Empty (no card picked) → Need to buy (picked, not owned) →
   Got it (owned). Marking "Got it" asks for **price paid** (optional, £).
6. **Prices**:
   - **Market value**: Cardmarket price from the card database, converted EUR → GBP and shown as
     "~£x.xx". Treated as a guide (data updates about daily).
   - **Check eBay** / **Check Vinted** buttons: open that site's search for
     "<card name> <set name> <number>" in a new tab (ebay.co.uk, vinted.co.uk).
7. **Binder summary** at the top of each binder: Got X / N, progress bar, **Spent £** (sum of
   price paid), **Still to buy ~£** (sum of market values of picked-but-not-owned cards, with a
   count). Cards with no market value are counted and flagged ("3 cards have no price").
8. **Layout matches the physical binder**: pockets numbered in order and grouped into pages of 9,
   labelled "Page N". Phone shows the same 3×3 page (cards scale down), swipe/buttons between
   pages; laptop can show two pages side by side like an open binder.
9. **Sync across devices**: sign in with Google; data saved to the owner's Firebase database so
   phone and laptop show the same binders.
10. **Installable**: works as a home-screen app on phone (web app manifest + icon).

## 3. Non-goals

- Japanese or other non-English cards (could come later).
- Automatic eBay sold prices or Vinted prices (no official Vinted API; eBay API needs developer
  keys). Replaced by the Check eBay / Check Vinted links.
- Buying cards inside the app, price alerts, price history charts.
- Multiple users sharing or viewing each other's binders. It's for one collector (the owner).
- Master-set tracking of complete official sets.
- Recording card condition or grading.

## 4. Anti-goals (would make it a failure even if it "works")

- **Slow on a phone at a card fair**: opening the app and finding a binder must feel quick.
- **Pages that don't match the real binder**: on-screen page/pocket positions must line up with
  the physical 9-pocket pages.
- **Losing data**: a saved pick or "got it" must never silently disappear.
- **Prices presented as exact**: market values must always read as approximate.

## 5. Constraints

- Owner is not a developer: setup must be guided step by step, using free tiers only.
- A claude.ai artifact page can't be used: it blocks outside images and data requests.
- The build environment can't reach the card database or Firebase directly (network allowlist);
  live testing may need those hosts allowed, or the owner to test in their browser.
- Card database: **TCGdex** (`api.tcgdex.net`, free, no API key, English cards, image URLs,
  set info, Cardmarket pricing). **To verify at build start**: the API's current shape and that
  pricing is present; fallback is the Pokémon TCG API (`api.pokemontcg.io`).
- EUR → GBP: fetch a daily rate from a free, keyless rate API; if that fails, use a stored
  fallback rate and still show "~£".

## 6. Approaches considered

| Approach | Trade-offs | Decision |
|---|---|---|
| **A. Proper web app**: static site on GitHub Pages + Firebase (Google sign-in + Firestore) | Fast, app-like, home-screen install, free. ~15 min of guided account setup (GitHub, Firebase). | **Chosen by owner**: speed and app feel matter most on a phone at card fairs. |
| B. Google Sheets + Apps Script web app | Easiest setup, data visible as a sheet. Slow (seconds per save, cold starts), basic look, "unverified app" warning. | Rejected: too slow for card-fair use. |
| C. claude.ai artifact page | Zero setup. | Not possible: blocks remote images and outside data. |

## 7. How (decided)

- Static front end (HTML/CSS/JavaScript) hosted free on **GitHub Pages**.
- **Firebase Authentication** (Google sign-in) and **Cloud Firestore** for binders, free tier.
  Firestore offline persistence on, so the app opens fast and tolerates patchy signal at fairs.
- Card data, images and prices pulled **directly from the card database in the browser**;
  search results cached in the browser for the session.
- English cards only. Prices shown in £, approximate.
- 9-pocket pages.

## 8. Data model (proposal)

```
users/{uid}/binders/{binderId}
  name: string
  createdAt, updatedAt
  pockets: [ { pokemonName, dexNumber|null,
               card: null | { id, name, setName, number, imageUrl, variant, marketEur },
               status: "empty" | "need" | "got",
               pricePaidGbp: number|null } ]
```

A binder's pockets live in one document (Kanto = 151 pockets, well within Firestore's 1 MB
document limit). A snapshot of the chosen card's details is stored so binders load without
re-querying the card database; market value refreshes when the binder is viewed.

## 9. Calls made by Claude (owner to check)

- **Which cards count as "that Pokémon"**: search by National Pokédex number, so results include
  regional forms (Alolan Diglett), owner-named cards (Brock's Diglett), Dark/Shining prefixes and
  ex/V/VMAX cards. Trainer cards that merely picture the Pokémon are excluded. Free-text name
  search remains available for anything else.
- **Two-page laptop view copies a real binder**: page 1 sits alone on the right, then 2–3, 4–5,
  etc. face each other.

## 10. Left to the builder

- Visual design (a binder/trading-card feel; must read well on a phone and in dark mode).
- Framework choice (plain JS or a light library) and build tooling, as long as it deploys to
  GitHub Pages simply.
- Exact Pokédex/type lists source (bundled JSON is fine).
- How the picker sorts results (suggest: newest set first, with a sort toggle by price).
- Firestore security rules (each user reads/writes only their own data).
- Step-by-step setup guide for the owner (GitHub repo, Pages, Firebase project, config).
