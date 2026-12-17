# Pokémon Binder Planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-and-laptop web app for planning and tracking physical 9-pocket Pokémon binders: real card images, exact versions, ~£ market values, eBay/Vinted links, owned/need status and spend tracking, synced via Firebase.

**Architecture:** A static site with no build step (plain ES modules), hosted on GitHub Pages. Pure logic lives in `js/lib/` and is unit-tested with `node --test`. UI views live in `js/ui/` and render from state through one store interface. There are two store implementations: Firebase (real) and in-memory (demo mode `#demo` and the end-to-end tests). Card data comes from TCGdex in the browser.

**Tech Stack:** HTML/CSS/JS (ES2022 modules), Firebase JS SDK v11 modular from `https://www.gstatic.com/firebasejs/11.x/` (Auth with Google provider, Firestore with persistent cache), TCGdex REST API v2 (`https://api.tcgdex.net/v2/en`), Frankfurter FX (`https://api.frankfurter.app/latest?from=EUR&to=GBP`), Node 22 `node:test`, Playwright (pre-installed) for end-to-end tests.

**Spec:** `docs/superpowers/specs/2026-12-17-pokemon-binder-design.md`

## Global Constraints

- English cards only; TCGdex language path `en`.
- Pages are 9 pockets (3×3). Pocket index `i` (0-based) is on page `Math.floor(i/9)+1`.
- Two-page view copies a real binder: page 1 alone on the right, then [2,3], [4,5], …
- Pockets are fixed: nothing shifts except through the explicit Move action.
- All prices are shown as `~£x.xx`. They are never shown as exact. A missing price shows `No price`.
- FX fallback rate when Frankfurter fails: `0.85` GBP per EUR.
- eBay search base: `https://www.ebay.co.uk/sch/i.html?_nkw=`. Vinted: `https://www.vinted.co.uk/catalog?search_text=`.
- Pocket status values: `"empty" | "need" | "got"`.
- Variant keys (TCGdex): `normal`, `reverse`, `holo`, `firstEdition`, `wPromo`. Labels: Normal, Reverse holo, Holo, 1st Edition, W Promo.
- Variant price map from `pricing.cardmarket`: normal→`trend`, holo→`trend`, reverse→`trend-holo`. firstEdition and wPromo fall back to `trend`, flagged `"price for normal version"`. If `trend` is missing, use `avg`, then null.
- Firestore stores pockets as a **map keyed by index** (`pockets.{i}`) and updates single pockets by field path, so two devices editing different pockets never overwrite each other. This refines spec §8, which shows pockets as an array.
- Mobile first: usable at 360px wide; tap targets ≥44px; supports `prefers-color-scheme` dark.
- No secrets in the repo (the Firebase web config is public by design; security comes from `firestore.rules`).

## Review Focus

1. **Card database unreachable or slow (poor signal at a fair):** the picker shows "Couldn't reach the card database" with a Retry button. Binders still render from the saved card snapshots. The test goes in Task 9's end-to-end test.
2. **Card with no Cardmarket price:** the card shows `No price`, and the summary counts and flags it ("1 card has no price"). The test goes in Task 4.
3. **Messy price-paid input** (`"£2.50"`, `"2,50"`, `" 3 "`, `""`, `"abc"`): these parse to 2.5, 2.5, 3, null and invalid, and invalid input is rejected with a message. The test goes in Task 4.
4. **Awkward Pokémon names** (`Mr. Mime`, `Farfetch'd`, `Nidoran♀`, `mr mime`, `FLABEBE` vs `Flabébé`): the lookup ignores case, punctuation and accents. The test goes in Task 1.
5. **Same binder open on two devices:** a pick saved on one device and a "got it" saved on the other both survive. The test goes in Task 6 (in-memory store contract test on field-path updates).

---

### Task 1: Project scaffold and Pokédex data

**Files:**
- Create: `package.json` (type module; scripts `test: node --test tests/`, `e2e: node tests/e2e/run.mjs`, `serve: npx --yes http-server -p 5173 -c-1 .`)
- Create: `scripts/build-pokedex.mjs`, `js/data/pokedex.json`, `js/lib/pokedex.js`
- Test: `tests/pokedex.test.mjs`

**Interfaces:**
- Produces: `pokedex.json` = array of `{ dex:number, name:string, types:string[], region:string }`, 1025 entries in dex order. Names are English display names (e.g. "Mr. Mime", "Nidoran♀"); types are capitalised ("Grass"). Region uses the dex ranges in spec §2.2.
- Produces in `js/lib/pokedex.js`: `normaliseName(s:string):string` (lowercase, NFD with accents stripped, ♀→f and ♂→m, non-alphanumerics removed); `findByName(list, query):Entry|null`; `searchNames(list, query, limit=8):Entry[]` (prefix matches first, then substring matches).

- [ ] **Step 1: Write `scripts/build-pokedex.mjs`.** It downloads the PokeAPI CSVs from `raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/` (`pokemon_species.csv`, `pokemon_species_names.csv` language_id 9, `pokemon_types.csv` with `pokemon_id == species id`, `types.csv`) and writes `js/data/pokedex.json`.
- [ ] **Step 2: Run it.** `node scripts/build-pokedex.mjs`. Expected: "wrote 1025 entries".
- [ ] **Step 3: Write failing tests** in `tests/pokedex.test.mjs`:
  - `pokedex.json` has length 1025, `[0]` is `{dex:1,name:"Bulbasaur",types:["Grass","Poison"],region:"Kanto"}`, and `[150].dex === 151`.
  - `findByName(list,"mr mime").dex === 122`; `findByName(list,"FARFETCHD").dex === 83`; `findByName(list,"nidoran♀").dex === 29`; `findByName(list,"flabebe").dex === 669`; `findByName(list,"zzz") === null`.
  - `searchNames(list,"dig")[0].name === "Diglett"`.
- [ ] **Step 4: Run the tests** (`npm test`). Expected: FAIL, because the module is missing.
- [ ] **Step 5: Implement `js/lib/pokedex.js`.**
- [ ] **Step 6: Run the tests.** Expected: PASS.
- [ ] **Step 7: Commit:** `git add -A && git commit -m "Scaffold project and bundle Pokédex data"`.

### Task 2: Presets and binder (pocket) operations

**Files:**
- Create: `js/lib/presets.js`, `js/lib/binder.js`
- Test: `tests/presets.test.mjs`, `tests/binder.test.mjs`

**Interfaces:**
- Consumes: the Pokédex entries from Task 1.
- Produces in `presets.js`:
  - `REGIONS`: array of `{ id, label, from, to }` (kanto 1–151 … paldea 906–1025).
  - `TYPES`: the 18 type names.
  - `IDEAS`: array of `{ id, label, dex:number[] }`:
    - starters: [1,4,7,152,155,158,252,255,258,387,390,393,495,498,501,650,653,656,722,725,728,810,813,816,906,909,912]
    - eeveelutions: [133,134,135,136,196,197,470,471,700]
    - legendaries: legendary and mythical species, taken from `pokemon_species.csv` columns `is_legendary` and `is_mythical` (Task 1 adds a `legendary:boolean` field)
    - forest: Grass and Bug types
    - ocean: Water types
  - `presetDex(pokedex, {kind:"region"|"type"|"idea"|"blank", id}) : number[]`.
- Produces in `binder.js`: a binder is `{ id, name, pockets: {[i:string]: Pocket}, size:number }`, where `Pocket = { pokemonName:string|null, dex:number|null, card:CardPick|null, status, pricePaidGbp:number|null }` and `CardPick = { id, name, setName, number, imageUrl, variant, marketEur:number|null, priceNote:string|null }`. All functions are pure and return `{binder, changed:string[]}` (changed = pocket indices):
  - `newBinder(name, pokedexEntries[])`: pockets 0..n-1 hold the Pokémon in order, with status "empty".
  - `addPocket(b, entry)`: fills the first pocket with no Pokémon; otherwise appends at index `size`.
  - `clearPocket(b, i)`: the pocket becomes empty (no Pokémon, no card) and stays in place, and size is unchanged.
  - `setCard(b, i, cardPick)`: status becomes "need" unless it was already "got".
  - `setStatus(b, i, status, pricePaidGbp=null)`: "empty" also clears the card.
  - `movePocket(b, from, to)`: swaps the two pockets (`to` may equal `size`, which appends and leaves `from` empty).
  - `pocketList(b)`: an array of length `size`.

- [ ] **Step 1: Write failing tests:**
  - Kanto preset gives 151 dex numbers starting `[1,2,3]`.
  - `presetDex` for type "Water" contains 7 and not 1; blank gives `[]`.
  - `newBinder` with 3 entries gives size 3, all with status "empty".
  - `clearPocket(b,1)` leaves `size===3` and `pocketList(b)[2]` unchanged.
  - `addPocket` after `clearPocket(b,1)` fills index 1; on a full binder it appends at index 3.
  - `setCard` then `setStatus(...,"got",2.5)` gives status "got" and price 2.5; a later `setCard` keeps "got".
  - `movePocket(b,0,2)` swaps them; `changed` is `["0","2"]`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement both modules.** Also extend `build-pokedex.mjs` with `legendary`, then re-run it.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit:** "Add presets and fixed-pocket binder operations".

### Task 3: Page layout

**Files:**
- Create: `js/lib/layout.js`
- Test: `tests/layout.test.mjs`

**Interfaces:**
- Produces:
  - `pageCount(size) = Math.max(1, Math.ceil(size/9))`.
  - `pagePockets(page, size): number[]`: indices, padded with `null` up to 9.
  - `spreads(pageCount): Array<[number|null, number|null]>`: `[[null,1],[2,3],[4,5],…]`; the last pair may be `[n,null]`.
  - `spreadOfPage(page): number`.

- [ ] **Step 1: Write failing tests:**
  - `pageCount(151) === 17`.
  - `pagePockets(17,151)` gives `[144,…,150,null,null]`.
  - `spreads(17)` starts `[[null,1],[2,3]]`, has length 9 and ends `[16,17]`.
  - `spreads(2)` is `[[null,1],[2,null]]`.
  - `spreadOfPage(1) === 0` and `spreadOfPage(3) === 1`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit:** "Add 9-pocket page and binder-spread layout".

### Task 4: Pricing, money summary and shop links

**Files:**
- Create: `js/lib/pricing.js`, `js/lib/links.js`
- Test: `tests/pricing.test.mjs`, `tests/links.test.mjs`

**Interfaces:**
- Produces in `pricing.js`:
  - `variantPrice(cardmarket|null, variant): {eur:number|null, note:string|null}` (follows the map in Global Constraints).
  - `toGbp(eur, rate)`.
  - `formatGbp(n): string`. It returns `"~£1.20"`, or `"No price"` for null.
  - `parsePricePaid(s): {ok:true, value:number|null} | {ok:false, message:"Enter an amount like 2.50"}`.
  - `summary(binder, rate): {got, total, spentGbp, toBuyGbp, toBuyCount, noPriceCount}`. Here `total` counts pockets that have a Pokémon, `toBuy` covers status "need", and `noPriceCount` counts "need" cards whose `marketEur` is null.
  - `fetchRate(fetchFn): Promise<number>`: Frankfurter `rates.GBP`, or 0.85 on any failure.
- Produces in `links.js`: `searchText(cardPick)` = `` `${name} ${setName} ${number}` `` plus ` Reverse Holo`, ` Holo` or ` 1st Edition` for those variants. `ebayUrl(cardPick)` and `vintedUrl(cardPick)` use `encodeURIComponent`.

- [ ] **Step 1: Write failing tests:**
  - `variantPrice({trend:1,"trend-holo":3,avg:2},"reverse").eur === 3`.
  - `variantPrice({avg:2},"normal").eur === 2`.
  - `variantPrice({trend:1},"firstEdition")` returns `{eur:1, note:"price for normal version"}`.
  - `variantPrice(null,"normal").eur === null`.
  - `formatGbp(1.2) === "~£1.20"` and `formatGbp(null) === "No price"`.
  - `parsePricePaid` handles `"£2.50"`→2.5, `"2,50"`→2.5, `" 3 "`→3, `""`→null and `"abc"`→ok:false.
  - `summary`: a binder with one got (£2.50 paid), one need (€1, rate 0.85) and one need with no price gives `{got:1,total:3,spentGbp:2.5,toBuyGbp:0.85,toBuyCount:2,noPriceCount:1}`.
  - `fetchRate` with a fetch that rejects gives 0.85.
  - `ebayUrl` of a Diglett, Base Set, 47/102, reverse pick gives `https://www.ebay.co.uk/sch/i.html?_nkw=Diglett%20Base%20Set%2047%2F102%20Reverse%20Holo`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit:** "Add pricing, spend summary and eBay/Vinted links".

### Task 5: TCGdex card client

**Files:**
- Create: `js/lib/cards.js`, `tests/fixtures/tcgdex-*.json`
- Test: `tests/cards.test.mjs`

**Interfaces:**
- Consumes: `variantPrice` (Task 4).
- Produces:
  - `createCardClient(fetchFn, base="https://api.tcgdex.net/v2/en")` returns `{ listForPokemon(entry): Promise<Brief[]>, getCard(id): Promise<FullCard> }`.
  - `Brief = { id, name, imageUrl }`, where `imageUrl` is the TCGdex `image` + `/low.webp`.
  - `FullCard = { id, name, setName, setReleaseDate, number:string, imageUrl /*+ "/high.webp"*/, variants:string[], cardmarket:object|null }`.
  - `toCardPick(full, variant): CardPick`.
  - Cards whose `category !== "Pokemon"` are dropped. Results are sorted newest set first. Results are cached per dex in a Map.
  - Network failure throws `Error("CARD_DB_UNREACHABLE")`.

- [ ] **Step 1: Ask for access.** Call `update_environment` with `add_allowed_hosts: ["api.tcgdex.net","api.frankfurter.app"]`. Then fetch and save fixtures: `/cards/base1-47`, a modern reverse-capable card, and the list for Diglett. Find out which query returns all cards for a dex number (try `GET /cards?dexId=50`, then the name filter `?name=diglett`, then `/pokemon`-style endpoints) and record the working one in a comment. If access is declined, ask the owner to open the URLs in their browser and paste the JSON, or fall back to the Pokémon TCG API with the same interface.
- [ ] **Step 2: Write failing tests against the fixtures** with a fake `fetchFn`:
  - The Diglett list includes "Alolan Diglett" (if the dex query returns it) and excludes Trainer cards.
  - `getCard("base1-47")` gives setName "Base Set", number "47" and variants including "normal".
  - `toCardPick(full,"reverse").marketEur` equals the fixture's `trend-holo`.
  - A rejecting fetch throws `CARD_DB_UNREACHABLE`.
  - A second `listForPokemon` call makes no new fetch.
- [ ] **Step 3: Run the tests.** Expected: FAIL.
- [ ] **Step 4: Implement.** If the list endpoint lacks set dates, fetch details lazily when tiles are shown (at most 6 at once).
- [ ] **Step 5: Run the tests.** Expected: PASS.
- [ ] **Step 6: Commit:** "Add TCGdex card client".

### Task 6: Store (memory and Firebase) and security rules

**Files:**
- Create: `js/store/memory.js`, `js/store/firebase.js`, `js/store/index.js`, `firestore.rules`, `js/firebase-config.js` (placeholder values, filled in by the owner in Task 10)
- Test: `tests/store.test.mjs`

**Interfaces:**
- Consumes: the binder shape from Task 2.
- Produces a store interface (both implementations):
  - `signIn()`, `signOut()`.
  - `onUser(cb)`.
  - `listBinders(): Promise<{id,name,size}[]>`.
  - `watchBinder(id, cb): unsubscribe`.
  - `createBinder(binder): Promise<id>`.
  - `renameBinder(id,name)`.
  - `deleteBinder(id)`.
  - `savePockets(id, binder, changed:string[])`: writes only `pockets.{i}` for each changed index, plus `size` and `updatedAt`.
- `index.js` exports `getStore()`, which returns memory if `location.hash` starts with `#demo` or the config is placeholder, and otherwise lazily `import()`s Firebase.
- Firebase uses `initializeFirestore` with `persistentLocalCache()`, `GoogleAuthProvider` and `signInWithPopup` (falling back to `signInWithRedirect` on mobile popup errors). Data lives at `users/{uid}/binders/{id}`.
- Rules: `match /users/{uid}/{doc=**} { allow read, write: if request.auth != null && request.auth.uid == uid; }`, and nothing else.

- [ ] **Step 1: Write failing contract tests** for the memory store:
  - create → list shows it.
  - **Two clients:** client A runs `savePockets(id,bA,["0"])` and client B runs `savePockets(id,bB,["1"])` on the same starting binder. Both changes survive in `watchBinder`.
  - delete removes it.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement the memory store** (merging per pocket key, the same as Firestore field paths). Then implement the Firebase store with the same interface, and write `firestore.rules`.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit:** "Add store interface with memory and Firebase backends".

### Task 7: App shell, sign-in, binder list and new-binder screen

**Files:**
- Create: `index.html`, `styles.css`, `js/app.js`, `js/ui/home.js`, `js/ui/new-binder.js`, `js/ui/dom.js` (an `h()` helper that escapes text)
- Test: `tests/e2e/run.mjs`, `tests/e2e/home.spec.mjs`

**Interfaces:**
- Consumes: Tasks 1, 2 and 6.
- Produces hash routes: `#home`, `#new`, `#b-<id>` (binder), and a `#demo` prefix that forces the memory store, e.g. `#demo-home`. App state lives in a single `state` object; `render()` dispatches on the route.
- New-binder screen: name field, plus four start choices (Region / Type / Ideas / Blank) with a picker for each. A preview shows "N pockets · M pages". Create → `createBinder` → navigate to the binder.
- Visual direction: a binder look (padded pocket grid, card-back red #d62828, page ivory, ink #1d1d1f; dark: binder black #141414). Font: "Outfit" from Google Fonts.

- [ ] **Step 1: Write `tests/e2e/run.mjs`.** It starts a static server, runs each spec with Playwright Chromium, and mocks TCGdex and Frankfurter via `page.route` from the Task 5 fixtures.
- [ ] **Step 2: Write a failing end-to-end test.** At 390×844, open `#demo-home`, see "No binders yet", create "Kanto" from Region→Kanto, and see "151 pockets · 17 pages". After create, the URL is `#demo-b-…` and the home list shows "Kanto".
- [ ] **Step 3: Run it** (`npm run e2e`). Expected: FAIL.
- [ ] **Step 4: Implement the shell, home and new-binder screens.**
- [ ] **Step 5: Run it.** Expected: PASS. Also run `npm test`. Expected: PASS.
- [ ] **Step 6: Commit:** "Add app shell, binder list and new-binder flow".

### Task 8: Binder view: pages, summary and pocket actions

**Files:**
- Create: `js/ui/binder-view.js`, `js/ui/pocket-sheet.js`
- Test: `tests/e2e/binder.spec.mjs`

**Interfaces:**
- Consumes: Tasks 2, 3, 4 and 6.
- Summary bar: "Got X / N", a progress bar, "Spent £x.xx", "Still to buy ~£x.xx (n cards)", and "k cards have no price" when k > 0.
- Phone (<900px): one page at a time, a "Page N of M" label, Prev/Next buttons, a swipe scroller (scroll-snap) and a jump-to-page select. Laptop (≥900px): spreads from `spreads()`, with an empty left side for page 1.
- Each pocket shows the card image, or a silhouette with the dex number and name if no card is picked. It also shows a status badge (✓ Got / 🛒 ~£x / Empty).
- Tapping a pocket opens a sheet with these actions:
  - Choose card (Task 9).
  - Mark got it (price-paid input using `parsePricePaid`).
  - Mark still need.
  - Check eBay / Check Vinted (plain `<a target="_blank" rel="noopener">`).
  - Move to… (pocket number input → `movePocket`).
  - Clear pocket.
- When a binder opens, refresh `marketEur` in the background for its "need" cards (spec §8), at most 6 requests at once. Save only the pockets whose price changed. Skip this silently if the card database is unreachable.
- There is also an "Add Pokémon" button that searches names via `searchNames` and calls `addPocket`. Binder rename/delete (with an in-page confirm dialog) are in a ⋯ menu.

- [ ] **Step 1: Write failing end-to-end tests:**
  - A demo Kanto binder shows "Page 1 of 17" on a phone and spread [blank, 1] at 1280px.
  - Mark pocket 1 as got with "£2.50" → shows "Spent £2.50" and "Got 1 / 151".
  - Clear pocket 5 → page still shows 9 slots, and pocket 6 is still Charizard.
  - "Move to 152" on pocket 1 → page 17 shows Bulbasaur and pocket 1 is empty.
  - "abc" as price paid shows "Enter an amount like 2.50".
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS.
- [ ] **Step 5: Commit:** "Add binder view with pages, summary and pocket actions".

### Task 9: Card picker with exact version

**Files:**
- Create: `js/ui/picker.js`
- Modify: `js/ui/pocket-sheet.js` (wire "Choose card")
- Test: `tests/e2e/picker.spec.mjs`

**Interfaces:**
- Consumes: `createCardClient` (Task 5), `toCardPick`, `formatGbp`, `toGbp` (Task 4), `setCard` (Task 2), `savePockets` (Task 6).
- Picker:
  - It opens on the pocket's Pokémon. A search box lets the user switch Pokémon via `searchNames`.
  - It shows a grid of card tiles (image, name, set, number, `~£` normal price), sortable by "Newest" or "Cheapest".
  - Tapping a tile opens the card large, with version chips for each of `variants` (label + `~£` price + note). "Put in pocket" saves it.
  - Loading shows skeleton tiles.
  - On `CARD_DB_UNREACHABLE` it shows "Couldn't reach the card database" and a Retry button.
- The FX rate is fetched once per session via `fetchRate`.

- [ ] **Step 1: Write failing end-to-end tests** (with mocked routes):
  - Open pocket 50 → the Diglett tiles appear, including the Base Set one.
  - Choose Base Set → Reverse holo chip → Put in pocket → the pocket shows the card image and a `~£` price, and Check eBay's href contains "Reverse%20Holo".
  - With the TCGdex route aborted, the picker shows "Couldn't reach the card database". Retry after un-aborting shows the tiles. The binder page still shows previously picked card images (from the snapshot).
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them.** Expected: PASS. Also run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit:** "Add card picker with exact version and prices".

### Task 10: Install as app, setup guide and deploy

**Files:**
- Create: `manifest.webmanifest` (name "Binder Planner", display standalone, theme #d62828), `icon.svg`, `icon-192.png`, `icon-512.png`, `SETUP.md`
- Modify: `index.html` (manifest link, apple-touch-icon, theme-color)

- [ ] **Step 1: Write `SETUP.md`.** These are the owner's click-by-click steps in plain British English:
  1. Create the Firebase project.
  2. Add a Web app.
  3. Copy the config into `js/firebase-config.js`.
  4. Enable Google sign-in.
  5. Create Firestore in the `europe-west2` (London) region.
  6. Paste `firestore.rules`.
  7. Add the GitHub Pages domain to Auth's authorised domains.
  8. Add it to the phone's home screen.
- [ ] **Step 2: Run all the tests.** `npm test && npm run e2e`. Expected: all PASS. Take screenshots at 390×844 and 1280×800 of a demo Kanto binder with a few picks and check them by eye.
- [ ] **Step 3: Offer the repo.** Call `offer_new_repository` with name `pokemon-binder`. Once it exists, push `main` and enable Pages (from the `main` branch, root folder) via `gh api`.
- [ ] **Step 4: Walk the owner through `SETUP.md`.** Commit their Firebase config, then confirm the live site signs in and saves a pick on the phone and shows it on the laptop.
- [ ] **Step 5: Commit:** "Add home-screen install, setup guide and deploy".
