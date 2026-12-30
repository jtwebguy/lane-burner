# Lane Burner

A 3D toy-car racer built with three.js (r128). Race battery-powered mini cars round walled three-lane tracks, win coins, and spend them on parts. Plain HTML and JavaScript, no framework.

Play it at https://jtwebguy.github.io/lane-burner/, or open `index.html` in a browser. Nothing to install, and it works offline.

## How to play

You hold your car on the line and let go at zero: press Space, tap the button or tap the track. Letting go early is a false start, and a second one costs a one-second hold. After that nobody drives. The cars run flat out by themselves. The walls and guide rollers do the steering, so the rest is won in the garage.

- **Set it up (free):** gear ratio, wing angle, roller angle, damper weight. Every setting gives something and costs something.
- **Practice readout:** shows how close the car gets to its limit in bends, jumps and the lane changer on the chosen track.
- **Buy parts:** motor, gears and bearings, tires, guide rollers, aero kit, mass damper, battery. Five levels each.
- **Rivals keep up.** They upgrade as you do, get closer and retune when you win on a track, and ease off when you lose. The garage shows their practice times.
- **Winner takes all.** Second and third earn nothing, and leaving the track puts you out.
- **Win and celebrate:** champagne, a chequered flag and confetti. Press Space or tap to skip to the prize money.
- **Tracks:** Tatami Oval, Rooftop Twist, Harbor Eight, Midnight Grand Prix, and Workshop Enduro, nine long laps that drain batteries and burn out motors, then Toybox Mayhem, sixteen bends and six jumps where most setups fly off, and Cosmic Tangle, with five vertical loops and four overpasses. Shop Floor Classic and Spaghetti Junction, modelled on photos of real layouts, are open from the start. Winning one opens the next.

During a race: C changes camera (chase, high, trackside, top), M toggles sound, Esc or P pauses. Progress is saved in the browser.

## The physics

- The motor pulls hardest from standstill and fades towards its free speed. The battery drains as the race goes on and the car stops when it runs flat.
- A motor held below the speed it wants draws more current and heats up. Tall gears, a bigger motor and weight make it hotter; good gears and bearings, and low gearing, keep it cool. At full heat it burns out.
- Tires limit how much push reaches the track, and good ones roll freely and keep speed through bends.
- Drag grows with speed squared. Wing adds drag, and downforce that helps in bends and over jumps.
- In a bend the rollers must hold speed squared over radius. Past the limit the car wobbles, and enough wobble throws it out.
- Crests and the lane-changer bridge try to launch the car. The damper and downforce settle it.
- `PACE` in `src/core.js` sets how fast the whole race plays without changing who wins.
- Upside down in a loop, only speed holds the car up. Too slow at the top and it drops.
- Each run varies by a few percent, so a setup on the edge is a gamble.

## Layout

| Path | What's in it |
| --- | --- |
| `src/core.js` | Track geometry, physics, race rules, prices. No rendering, so it runs in Node |
| `src/world.js` | Track meshes, scenery and car models |
| `src/main.js` | Garage, race loop, cameras, HUD, sound, saves |
| `src/body.html`, `src/style.css`, `src/fonts.css` | Page markup and styles |
| `build.py` | Writes `index.html` and a single-file `build/lane-burner.html` |
| `tests/race.js` | Headless races |

Run `python3 build.py` after changing anything in `src/`.

## itch.io

`python3 build.py --zip` writes `build/lane-burner-itch.zip`. Upload it with kind of project HTML, tick **This file will be played in the browser**, viewport 1280 × 720, and switch on the fullscreen button and mobile friendly. Cover (630 × 500 at 2x), screenshots and page text are in `art/`; `node art/make_art.js` redraws the images from the game.

## Tuning

`node tests/race.js` tries every setup on every track at every part level and prints times, win rates and crashes. Track shapes, prizes and rival setups are in `TRACKS` in `src/core.js`; part prices are in `PARTS`.

## Credits

three.js (MIT). Dela Gothic One and Zen Kaku Gothic New (SIL OFL 1.1). Cars, tracks and sounds are original.
