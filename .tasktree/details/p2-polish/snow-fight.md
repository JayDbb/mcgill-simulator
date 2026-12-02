# FEAT-226: Snow fight mode

Owner request 2026-12-02: a health bar and snowballs that lower it, so the snowball fight is the main gameplay and people have fun; the player can respawn.

Design: an opt-in mode (quick menu and action bar toggle 'Snow fight', on by default in winter? decide in the build and say so), health shown as a bar (100 HP or 5 hearts); a snowball hit on you takes 10 to 20 HP with a playful splat on the screen and a soft sound (no blood, no gore, no violence beyond a cartoon snowball); at 0 HP you are 'snowed under': a short cartoon knock-out (3 s) then respawn at a safe spot with a brief protection; hits and knock-outs are counted locally (a simple scoreboard). Offline opponents: campus students (the ambient walkers) throw back at the player and take hits (covered in snow, knocked out for a few seconds, then back), difficulty gentle. Walking, bikes, sled and skis are not hurt by snowballs unless the mode is on. Records: decision file ../decisions/snow-fight.md.

Done when: reachable in the running game with the mouse and keys and touch, tests for health, damage, respawn and the NPC behaviour, a browser test, reviewed.
