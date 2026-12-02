#!/usr/bin/env bash
# Prépare le projet Rust commun (projet/) : télécharge les crates (cargo fetch, seul moment où il faut le réseau),
# copie ceux à corriger dans projet/correctifs/ puis y pose les fichiers de correctifs/, et monte la racine
# système C de wasi (pour SQLite). À relancer après un changement de Cargo.lock ou de correctifs/.
#
# Usage : rust/preparer.sh
set -euo pipefail
cd "$(dirname "$0")"
ICI="$(pwd)"

rustup target add wasm32-wasip2 > /dev/null
# Cargo.toml désigne les crates corrigés : ils doivent exister avant que Cargo lise le manifeste. On copie donc
# d'abord ceux du cache, en les téléchargeant si besoin avec un projet minimal qui les réclame.
REGISTRE="${CARGO_HOME:-$HOME/.cargo}/registry/src"
manquants=()
for dossier in correctifs/*/; do
    crate="$(basename "$dossier")"
    ls -d "$REGISTRE"/*/"$crate" > /dev/null 2>&1 || manquants+=("$crate")
done
if [ "${#manquants[@]}" -gt 0 ]; then
    tmp="$(mktemp -d)"
    trap 'rm -rf "$tmp"' EXIT
    mkdir -p "$tmp/src" && touch "$tmp/src/lib.rs"
    printf '[package]\nname = "telechargement"\nversion = "0.0.0"\nedition = "2024"\n[dependencies]\n' > "$tmp/Cargo.toml"
    for crate in "${manquants[@]}"; do
        nom="${crate%-*}"; version="${crate##*-}"
        printf '%s = "=%s"\n' "$nom" "$version" | sed 's/^io-lifetimes = "=3/io-lifetimes3 = { package = "io-lifetimes", version = "=3/; s/^\(io-lifetimes3.*\)"$/\1" }/' >> "$tmp/Cargo.toml"
    done
    (cd "$tmp" && cargo fetch --quiet)
fi

rm -rf projet/correctifs
mkdir -p projet/correctifs
for dossier in correctifs/*/; do
    crate="$(basename "$dossier")"
    source="$(ls -d "$REGISTRE"/*/"$crate" | head -n 1)"
    cp -R "$source" "projet/correctifs/$crate"
    cp -R "$dossier". "projet/correctifs/$crate/"
done

# Le reste des dépendances, pour compiler ensuite sans réseau : pour toutes les cibles, car les macros et les
# scripts de build se compilent pour la machine hôte, avec des dépendances que wasm32 n'a pas (core_detect…).
(cd projet && cargo fetch --quiet --config net.offline=false)

# SQLite (libsqlite3-sys) se compile en C : clang a besoin des en-têtes et de la libc de wasi. Celles de Debian
# (paquet wasi-libc) sont rangées sous /usr/include/wasm32-wasi et /usr/lib/wasm32-wasi : on en fait une racine.
if [ -d /usr/include/wasm32-wasi ]; then
    mkdir -p "$ICI/.sysroot/lib"
    ln -sfn /usr/include/wasm32-wasi "$ICI/.sysroot/include"
    ln -sfn /usr/lib/wasm32-wasi "$ICI/.sysroot/lib/wasm32-wasi"
fi
echo "Projet prêt : $ICI/projet"
