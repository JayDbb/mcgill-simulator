# Controls

The keys below are the defaults in `DEFAULT_BINDINGS` (`src/player/input.ts`). The on-screen hint line and the Settings, Controls tab show them in English or French (`src/ui/locale.ts`). Most actions can be remapped in Settings, Controls (click a row, then press a key); each action takes up to two keys, and the choice is kept in this browser (`localStorage`, `mcgill.bindings.v1`). Only charge jump and ledge release share a key by design. Keys that are held down do nothing while a text field, button or link has focus.

## Keyboard and mouse

| Action | Default key |
|---|---|
| Move | W A S D or the arrow keys |
| Sprint | Left Shift |
| Jump | Space |
| Look | Click the view (pointer lock), then move the mouse; Esc releases it. Without pointer lock, drag with the left button |
| Zoom the camera | Mouse wheel |
| Cycle camera preset | F |
| Swap shoulder | Q |
| First person | V |
| Context action: ride a bike nearby or get off; sit on or leave the sled at a spot, start or leave tennis on a court, roll snow and set the ball down for a snowman (winter), read about the campus tour stop you stand at (the HUD prompt says which) | E |
| Quick menu: every feature available here, with its key | Z |
| Call your bike | B |
| Bell (on a bike) | G |
| Campus Dash: start, retry; hold to abandon | H |
| Map (click to place a marker, arrows pan, + and - zoom, Enter teleports, Esc closes) | M |
| Find a place (search), then a waypoint arrow | P |
| Clear the waypoint | O |
| Campus passport | K |
| Share this place (link) | U |
| "Where on campus?" game | I |
| Photo mode | Y |
| Emotes: wave, cheer, sit, snow angel (winter, level open ground) | 1, 2, 3, 4 |
| Fly: take off, glide down and land (a second press, or Escape, sets you down at once) | 5 |
| Sled: sit down, stand up (winter, at a sled spot) | L |
| Snowball: pack, then throw (winter) | J |
| Tennis swing: hold to wind up (power), release to hit; aim with the camera (on a court, any season) | Enter |
| Skis: put on, take off (winter, at a ski spot; E and the quick menu do the same) | 6 |
| Debug overlay | Backquote (`) |
| Settings | Esc |

In photo mode: arrows or W A S D orbit, Q and E change height, + and - change distance, Enter saves, Escape leaves (Y also leaves). The mouse drags to orbit and the wheel moves closer.

On skis, downhill: W (held) pushes off and tucks for speed, A and D steer (hard turns cost speed), S is the snowplough brake, Space taps a pole, E or 6 takes the skis off (braking to a stop first if fast). A fast crash is a fall; you get up facing away and carry on. On skis, cross-country: tap W or Space in a steady beat for alternate pole pushes (holding W pushes for you), A and D steer, S brakes. The camera follows the skis unless reduced motion is on.

On a bike: W pedals, S brakes (hold to back up), A and D steer, Shift sprints, Space hops, G rings the bell. On a sled: forward or Space pushes off, A and D steer, S brakes, L stands up.

On a tennis court (beside Forbes Field) E starts a match and the quick menu (Z) also offers a practice rally; E or Esc leaves. Hold Enter to wind up, release to swing; walk with W A S D to reach the ball.

### Free flight (always available; start with 5, the quick menu or the Fly touch button)

You run up and lift off. The craft always moves and turns toward where the camera looks while a move key is held; the camera's pitch tilts the nose. W follows the camera, A and D turn, S slows (below about 12 m/s it sinks), Shift is full throttle (up to 40 m/s), Space climbs, C descends. The HUD shows altitude and speed; at the edge of the playable bounds an "Edge of the map" message shows and the craft is pushed back. Buildings and landmarks block it (it slides or bounces). Land by pressing 5 (it glides down), by flying low and slow onto the ground or a roof, or press 5 again or Escape to be set down at the nearest safe spot at once. Photo mode (Y) and Share this place (U) work in the air; the link holds the position only. On touch: the stick steers, Jump climbs, Dive descends, Boost is full throttle, Land lands. Reduced motion removes the speed lines and keeps the camera steady.

### Fun Mode (off until enabled in Settings, Fun Mode)

Each ability has its own switch and, where listed, its own key.

| Ability | How |
|---|---|
| Web swing | R |
| Double jump | Space again in the air |
| Wall run | Sprint into a wall in the air |
| Glider | X |
| Ledge grab | Reach a ledge's lip in the air; the jump key climbs up, C lets go |
| Charge jump | C |
| Dodge roll | Left Ctrl |

With Fun Mode on, the Campus Dash becomes the "Fun Campus Dash".

### Online keys (only when you have turned online features on and a local server is running)

`/` opens chat to people nearby, Enter opens campus chat, N leaves a note, T starts or answers a tag invite (hold to quit). See [architecture](architecture.md#server-local-only). They are not bound through the Settings table.

### Snowman and campus tour (FEAT-225)

Snowman (winter, on foot, away from the tour stops): E starts rolling a snowball, walk to make it bigger, E sets it down; a second and third ball stack on the nearest unfinished snowman (within 6 m), each smaller than the one below. Beside a snowman, the quick menu (Z) offers "Dress the snowman" (carrot, scarf, buttons, hat in turn; once all are on, the next press takes them off) and "Knock down the snowman". Up to five snowmen are kept in this browser; they melt away outside winter. On touch: Snowman (roll, then set down) and Dress buttons.

Campus tour (any season): Z, Campus tour opens the stops and your progress; Start puts the wayfinding marker on the next stop and a short card opens when you get close. The card's button sets the marker on the one after; Escape or Close dismisses it. E at a stop reads its card again. On touch: the Tour button.

## Touch

On a coarse-pointer device a touch layer appears (`src/ui/touchControls.ts`, `src/emotes/touch.ts`, `src/features/menu.ts`): a stick on the left to move; buttons for Jump, Bike (ride or call), and, only when they would work, Bell on a bike, Swing and Glide (Fun Mode), Sled, Skis and Snow (winter; hold the stick forward to push the poles), Snowman (winter) and Dress (beside a snowman), Tour, Emote (a list of the four emotes), Photo and Menu (the quick menu). One finger dragging on the view looks around and two fingers pinching zoom. Map, search, passport, share and the game open from their on-screen buttons.

## Where it is tested

Unit tests: `tests/ui-bindings.test.ts` and `tests/ui-touch-controls.test.ts`. Browser checks with emulated touch contexts and real keys are `tests/*.browser.ts`; see [features](features.md). Touch has not been tried on a physical device.
