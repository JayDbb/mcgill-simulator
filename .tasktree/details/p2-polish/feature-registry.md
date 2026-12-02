# FEAT-220: Foundations

main.ts has 1655+ lines and 28 key actions; every feature adds a block there and a key. Done when: features plug in through one registry (start, stop, update, prompt, touch button, locale strings) so adding a feature does not edit main.ts beyond a registration line; one context action key (interact: start the activity you stand at) and a quick menu (radial or list, keyboard, mouse and touch) reach every activity; existing keys and remaps keep working; tests prove it; no behaviour regression (the browser tests of the activities still pass).
