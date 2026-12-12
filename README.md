# ECHO SHIFT – Beyond Reality

A time-echo puzzle platformer for desktop and mobile browsers. Record your movement, replay it as an Echo, and work with your past self to reach the exit.

Built with HTML5 Canvas, CSS, JavaScript and the Web Audio API, and deployed with Streamlit.

## How the Echo works

1. Stand on solid ground and press **REC** (up to 6 seconds).
2. Move or jump, then press **REC** again.
3. You return to where you started, and your Echo repeats your moves, then stays where you stopped.

Echoes can hold pressure plates, act as platforms (even in mid-air) and distract drones. Each level limits how many you can have; a new Echo replaces the oldest.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | A / D or ← / → | ◀ ▶ |
| Jump, double jump | Space, W or ↑ | JUMP |
| Record Echo | E | REC |
| Replay Echoes | R | REPLAY |
| Pause | Esc | ❚❚ |

## Features

- Five Neon City levels: First Steps, Hold the Door, Laser Grid, Frozen Moment, Twin Echoes
- Moving platforms, pressure-plate doors, lasers and a patrol drone
- Energy collectibles, achievements and player stats
- Synthesized music and sound effects with volume and mute
- Progress saved in your browser (LocalStorage)

## Run it

Open `index.html` in a browser, or run it with Streamlit:

```bash
pip install -r requirements.txt
streamlit run app.py
```

## Deploy on Streamlit Community Cloud

1. Push all files to the main folder of a GitHub repository.
2. At share.streamlit.io, click **Create app** and select the repository.
3. Set the main file to `app.py` and click **Deploy**.

## Project structure

```
app.py            Streamlit wrapper
requirements.txt  Python dependency
index.html        Game page
style.css         Interface styles
game.js           Levels, physics, audio, menus and saving
```

## Roadmap (not built yet)

- Worlds: Forgotten Temple, Gravity Abyss, Frozen Dimension, The Final Reality
- Modes: Endless Rift, Time Trial, Challenge
- Sliding, gravity zones, bosses, secret rooms, skins and checkpoints

## Author

Muhammad Haseeb
