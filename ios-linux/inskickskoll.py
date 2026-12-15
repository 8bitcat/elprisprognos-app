#!/usr/bin/env python3
# Pekar på den gemensamma inskickskollen så att varje app får alla kontroller (Carl 2026-12-13: «våra iOS-regler ska
# alltid fånga sådana fel»). Kopiera inte kollen in i appen igen – lägg nya kontroller i mobilfabriken/ios-linux.
import os, sys
os.execvp(sys.executable, [sys.executable, '/mnt/d/GamesProjects/mobilfabriken/ios-linux/inskickskoll.py', *sys.argv[1:]])
