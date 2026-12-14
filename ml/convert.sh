#!/bin/sh
# Converts model.h5 to TensorFlow.js format and copies the vocabulary.
# ./convert.sh: out/ -> public/model    ./convert.sh it: out-it/ -> public/model-it
set -e
cd "$(dirname "$0")"
src=./out${1:+-$1}
dst=../public/model${1:+-$1}
tensorflowjs_converter --input_format=keras "$src/model.h5" "$dst"
cp "$src/vocab.json" "$dst/vocab.json"
