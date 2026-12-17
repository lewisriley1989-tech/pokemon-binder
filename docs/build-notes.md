# Build notes: decisions made while building

Every judgement call made during the build, with what it would cost if it turns out wrong.

## Decisions (rulings)

1. **Test command** uses a file pattern (`tests/*.test.mjs`), because Node 22 won't take a folder. *Cost if wrong:* none.
2. **The "legendary" flag** was added to the Pokémon list in step 1, not step 2. *Cost:* none.
3. **"Ideas" themes** (Legendaries, Forest, Ocean) are worked out from the Pokémon list rather than typed in by hand. *Cost:* none.
4. **Reverse holo with no price of its own** shows the normal price, marked "price for normal version". *Cost:* none.
5. **Price paid** rejects negative amounts and more than 2 decimal places. *Cost:* none.
6. **W Promo** cards add "W Promo" to the eBay/Vinted search. *Cost:* none.
7. **Build order** was steps 6, 7 and 8 before 5 and 9, because the card database was blocked until you allowed it. *Cost:* none.
8. **Firebase SDK version 13.4.0** is used rather than the plan's v11. It's the newest version that's been out at least two weeks. *Cost if wrong:* an import name differs, which would show up during live setup.
9. **Firebase saving code** couldn't be tested here, because Firebase can't be reached from this computer. It's checked live at setup. *Cost:* a bug would only show at setup.
10. **Colours:** Pokémon-card red, binder black and ivory pages. *Cost:* none.
11. **Exchange rate** is fetched once when the app opens. *Cost:* none.
12. **"Clear pocket"** acts straight away and offers **Undo** for 6 seconds, instead of asking "are you sure?". *Cost:* a cleared pocket is lost if Undo is missed.
13. **"Mark still need"** only shows when a card is picked. **"Got it"** works without a picked card (for cards you already own). *Cost:* none.
14. **Background price refresh** lives in step 9, because it needs the card database. *Cost:* none.
15. **Pokémon TCG Pocket cards** (app-only, digital) are hidden, because they can't go in a real binder. *Cost:* none.
16. **Versions** come from the database's detailed list, e.g. "Normal · Shadowless · 1st Edition", each with its own price. *Cost:* none.
17. **A version with no price of its own** shows the card's normal price, marked "price for normal version". *Cost:* a slightly wrong price, with a warning.
18. **Card numbers** are shown like "47/102", to match the printed card and eBay listings. *Cost:* none.
19. **Exchange rate** comes from frankfurter.dev, where the old address now redirects. *Cost:* none.
20. **Picker sort** offers Newest, Oldest and Cheapest. "Cheapest" loads every card's price first. *Cost:* slow for Pokémon with hundreds of cards, like Pikachu.
21. **Prices in the card grid** load as you scroll, to save phone data. *Cost:* none.
22. **Picking a card for a different Pokémon** via the picker search changes that pocket's Pokémon too. *Cost:* none.
23. **Prices of "still to buy" cards** refresh once each time you open a binder. *Cost:* none.
24. **Test choice:** the reverse holo test uses the 151 set's Diglett, because Base Set Diglett has no reverse holo. *Cost:* none.
25. **The picker doesn't pop up the phone keyboard** when it opens, so it doesn't cover the cards. *Cost:* none.
26. **The repo, going online and Firebase setup** need you, so the build paused there. *Cost:* none.
27. **The app icon** is a binder grid, not a Poké Ball, to avoid using a trademarked design. *Cost:* none.
28. **"Need" vs "empty"** is worked out from whether a card is picked. Only "Got it" is stored as-is. This stops two devices undoing each other. *Cost:* none.
29. **Rare overlap:** if you swap a pocket's card while its price is refreshing, the old card's price can show briefly. It fixes itself next time you open the binder. *Cost:* a briefly wrong ~£.

## Small things left for later (deferred minors)

- Adding a Pokémon on two devices at the exact same moment can put both in the same pocket (the last one wins).
- Changing page while a pop-up is open leaves a tiny keyboard listener behind. It's harmless.
- No offline start-up: the home-screen app needs signal to open, though it then works with patchy signal.
- Sign-in by redirect, which is only used if the pop-up is blocked, can fail in Safari on GitHub Pages.
- Demo mode exposes the app to the browser tests. It's harmless and demo only.
