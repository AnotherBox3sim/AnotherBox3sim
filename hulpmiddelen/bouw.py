#!/usr/bin/env python3
"""Bouwt box3-rekentool.html: index.html met css/stijl.css en alle js/*.js erin.

python3 hulpmiddelen/bouw.py          bouwt het bestand
python3 hulpmiddelen/bouw.py --check  controleert alleen of het nog gelijk is aan de losse bestanden
"""
import pathlib
import re
import sys

MAP = pathlib.Path(__file__).resolve().parent.parent
DOEL = MAP / "box3-rekentool.html"


def lees(pad):
    with open(MAP / pad, encoding="utf-8", newline="") as bestand:
        return bestand.read()


def bouw():
    pagina = re.sub(r'<link rel="stylesheet" href="([^"]+)" />', lambda m: f"<style>{lees(m[1])}</style>", lees("index.html"))
    return re.sub(r'<script src="([^"]+)"></script>', lambda m: f"<script>{lees(m[1])}</script>", pagina)


if "--check" in sys.argv:
    gelijk = DOEL.exists() and lees(DOEL.name) == bouw()
    print("box3-rekentool.html is gelijk aan de losse bestanden" if gelijk else "box3-rekentool.html is verouderd: draai hulpmiddelen/bouw.py")
    sys.exit(0 if gelijk else 1)
with open(DOEL, "w", encoding="utf-8", newline="") as bestand:
    bestand.write(bouw())
print("box3-rekentool.html gebouwd")
