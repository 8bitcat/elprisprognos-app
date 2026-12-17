#!/usr/bin/env bash
. ~/.local/share/swiftly/env.sh
O=~/xt/Elprisprognos/.build/out/Intermediates.noindex/Elprisprognos.build/Release-iphoneos/PrisWidget-t.build/Objects-normal/arm64/PrisWidget.o
llvm-objdump --section-headers "$O" | grep -E "swift5_entry|__text"
llvm-objdump --syms "$O" | grep -E 'main' | head
O2=~/xt/Elprisprognos/.build/out/Products/Release-iphoneos/PrisWidget.o
llvm-objdump --section-headers "$O2" | grep -E "swift5_entry|__text"
