#!/usr/bin/env bash
# Visar Mach-O-sektionerna i widget-tillägget (felsökning av ITMS-90896 __swift5_entry)
. ~/.local/share/swiftly/env.sh
B=~/xt/ut-Elprisprognos/Payload/Elprisprognos.app/PlugIns/PrisWidget.appex/PrisWidget
OD=$(command -v llvm-objdump || ls ~/.local/share/swiftly/toolchains/*/usr/bin/llvm-objdump 2>/dev/null | head -1)
echo "objdump: $OD"
"$OD" --section-headers "$B" | grep -E "swift5|text" | head -20
echo "--- symboler med main:"
"$OD" --syms "$B" 2>/dev/null | grep -iE "main|PrisPaket" | head -10
echo "--- objekt i biblioteket:"
find ~/xt/Elprisprognos/.build/out -name "PrisWidget*.o" | head -3
for o in $(find ~/xt/Elprisprognos/.build/out -name "PrisWidget.swift.o" | head -1); do "$OD" --section-headers "$o" | grep swift5_entry; done
grep -rn "PrisWidget" ~/xt/Elprisprognos/xtool/.xtool-tmp/Package.swift | head
