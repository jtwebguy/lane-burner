# Lane Burner

A 3D toy-car racer built with three.js (r128). Race battery-powered mini cars round walled three-lane tracks, win coins, and spend them on parts. Plain HTML and JavaScript, no framework.

Play it at https://jtwebguy.github.io/lane-burner/, or open `index.html` in a browser. Nothing to install, and it works offline.

## How to play

The walls steer, you manage speed. Go too fast into a bend or over a crest and the car wobbles, then flies off the track. Ease off when your speed passes the red mark on the speed bar.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Gas | Space, Up or W | Gas pad |
| Turbo (limited per race) | Shift or X | Turbo pad |
| Camera | C | Camera button |
| Sound | M | Sound button |
| Pause | Esc or P | Pause button |

- **Tracks:** Tatami Oval, Rooftop Twist, Harbor Eight, Midnight Grand Prix. Winning one opens the next.
- **Prizes:** every finish pays, and a run with no crashes adds 20% of the first prize.
- **Parts:** motor, gears, tyres, guide rollers, mass damper, battery. Five levels each, and they show on the car.
- Progress is saved in the browser.

## Layout

| Path | What's in it |
| --- | --- |
| `src/core.js` | Track geometry, physics, race rules, prices. No rendering, so it runs in Node |
| `src/world.js` | Track meshes, scenery and car models |
| `src/main.js` | Garage, race loop, cameras, HUD, sound, saves |
| `src/body.html`, `src/style.css`, `src/fonts.css` | Page markup and styles |
| `build.py` | Writes `index.html` and a single-file `build/lane-burner.html` |
| `tests/race.js` | Headless races |

Run `python3 build.py` after changing `src/body.html` or `src/fonts.css`.

## Tuning

`node tests/race.js` races every track at every upgrade level and prints times, crashes and finishing places. Track shapes, prizes and rival strength are in `TRACKS` in `src/core.js`; part prices are in `PARTS`.

## Credits

three.js (MIT). Dela Gothic One and Zen Kaku Gothic New (SIL OFL 1.1). Cars, tracks and sounds are original.
