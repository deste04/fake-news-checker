#!/bin/sh
# Converts model.h5 to TensorFlow.js format and copies the vocabulary to public/model
set -e
cd "$(dirname "$0")"
tensorflowjs_converter --input_format=keras ./out/model.h5 ../public/model
cp ./out/vocab.json ../public/model/vocab.json
