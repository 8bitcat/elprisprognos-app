# Elprisprognos i WSL-bygget (kopia av imperium/ios-linux, 2026-12-13). Bara en variant: elprisprognos.
#   . ios-linux/variant.sh [elprisprognos]     sätter VARIANT APPNAMN BUNDLE APPID NAMN SCHEMA
VARIANT=${1:-elprisprognos}
case "$VARIANT" in
  elprisprognos) APPNAMN=Elprisprognos; BUNDLE=io.eightbitcat.elprisprognos; APPID=6842198520; NAMN="Elprisprognos"; SCHEMA=elprisprognos ;;
  *) echo "okänd variant «$VARIANT» (elprisprognos)" >&2; return 1 2>/dev/null || exit 1 ;;
esac
export VARIANT APPNAMN BUNDLE APPID NAMN SCHEMA
