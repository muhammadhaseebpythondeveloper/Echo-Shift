from pathlib import Path

import streamlit as st

st.set_page_config(page_title="ECHO SHIFT – Beyond Reality", page_icon="🌀", layout="wide")

# Make the game fill the screen and keep the touch buttons visible on phones
st.html("""
<style>
header, footer {display: none !important;}
[data-testid="stMainBlockContainer"] {padding: .5rem !important; max-width: 100% !important;}
.stElementContainer:has(iframe) {height: auto !important;}
iframe {width: 100% !important; height: calc(100dvh - 4.5rem) !important;}
</style>
""")

FOLDER = Path(__file__).parent


def read(name: str) -> str:
    return (FOLDER / name).read_text(encoding="utf-8")


# Put the CSS and JavaScript inside one HTML page for the iframe
page = (
    read("index.html")
    .replace('<link rel="stylesheet" href="style.css">', f"<style>{read('style.css')}</style>")
    .replace('<script src="game.js"></script>', f"<script>{read('game.js')}</script>")
)

st.iframe(page, height=600)
