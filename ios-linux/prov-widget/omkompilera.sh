#!/usr/bin/env bash
# Kompilerar om ~/xt/Elprisprognos med mallens Swift-filer (snabbt prov under arbetet, utan Windows-stegen)
set -o pipefail
M=/mnt/d/Elprisprognos/app/ios-linux/mall
sed -e "s/@APPNAMN@/Elprisprognos/g" $M/Package.swift > ~/xt/Elprisprognos/Package.swift
cp $M/widget/PrisWidget.swift ~/xt/Elprisprognos/Sources/PrisWidget/
cp $M/ElprisNativ.swift $M/XtoolPluginer.swift ~/xt/Elprisprognos/Sources/Elprisprognos/
cd ~/xt/Elprisprognos && . ~/.local/share/swiftly/env.sh && export PATH=~/bin:$PATH
xtool dev build --configuration release 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -E "error:|Build complete|Wrote" | head -40
B=~/xt/Elprisprognos/xtool/Elprisprognos.app/PlugIns/PrisWidget.appex/PrisWidget
llvm-objdump --section-headers "$B" | grep -E "swift5_entry|__text"
