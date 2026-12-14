#!/bin/sh
# Converte model.h5 in formato TensorFlow.js e copia il vocabolario in public/model
set -e
cd "$(dirname "$0")"
tensorflowjs_converter --input_format=keras ./out/model.h5 ../public/model
cp ./out/vocab.json ../public/model/vocab.json
