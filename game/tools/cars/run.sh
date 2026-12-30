#!/bin/sh
# Builds every car, several at the same time:  sh tools/cars/run.sh <output folder> [options of build_cars.py]
# CARS="saloon van" builds only those.
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; out="$1"; shift
for c in ${CARS:-hybrid saloon mini classic electric suv offroad pickup van coupe taxi police police-suv}; do
  "$B" -b --factory-startup -P tools/cars/build_cars.py -- "$out" only=$c "$@" 2>&1 | grep -E "triangles|Error|error|File|WARNING: M|lost" &
done
wait
