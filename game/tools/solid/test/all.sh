#!/bin/bash
# all.sh <game dir> <name>   ten places, four at a time
export SEC=${SEC:-120} EXTRA='{"BRT Sports City":[-2600,-3800],"BRT Tabarbour":[1400,-4600],"BRT Sweileh":[-7800,-7800],"BRT Mahatta":[3000,-1400],"BRT north":[200,-4800]}'
n=0; for g in "Husseini,BRT Swei" "Omar,Rainbow,BRT north" "Ras,BRT Sports" "Princess,BRT Taba,BRT Maha"; do ONLY="$g" timeout 580 node run.mjs $1 count.mjs > /tmp/$2-$n.txt 2>&1 & n=$((n+1)); done; wait
cat /tmp/$2-?.txt > /tmp/$2.txt; grep -v "^TOTAL\|frames: 0" /tmp/$2.txt
echo SUM; grep -oE "'?(car|bus|loose)-(car|parked|bus|loose|bus)'?: '[0-9]+ pairs" /tmp/$2.txt | tr -d "'" | awk '{a[$1]+=$2} END{for(k in a)print k,a[k]}'
