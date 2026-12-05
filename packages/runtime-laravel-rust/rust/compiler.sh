#!/usr/bin/env bash
# Compile un projet Laravel Rust, ou Rust sans framework, en composants WebAssembly prêts pour le navigateur.
#
# Usage : rust/compiler.sh <fichiers de l'apprenant> <sortie> [app|tests|tout] [laravel-rust|rust]
#
# Les fichiers de l'apprenant (src/, database/, tests/) sont posés dans projet/ (ou LARAVEL_RUST_PROJET, une copie
# inscriptible, voir bin/compilateur.ts) pour Laravel Rust, dans projet-rust/ (ou RUST_PROJET) pour Rust sans
# framework, à côté du Cargo.toml commun :
# le cache de compilation (projet/target) sert d'un appel à l'autre, et seul le code de l'apprenant se recompile
# (deux à trois secondes). Sortie :
#   <sortie>/app/    le composant de l'aperçu, transpilé par jco (app.js + *.core.wasm) : l'application Laravel Rust
#                    (export handle), ou le programme src/main.rs d'un projet Rust (export run, comme les tests)
#   <sortie>/tests/  les tests (cargo test), transpilés de même
#   <sortie>/erreurs.txt si la compilation échoue (code de sortie 1)
#   <sortie>/journal.txt chaque commande (« $ cargo … », « $ jco … ») suivie de ce qu'elle écrit, au fil de l'eau :
#                    bin/compilateur.ts le relaie au navigateur pendant la compilation
set -euo pipefail
ICI="$(cd "$(dirname "$0")" && pwd)"
SOURCE="$(cd "${1:?usage : compiler.sh <fichiers> <sortie> [app|tests|tout]}" && pwd)"
SORTIE="$(mkdir -p "${2:?usage : compiler.sh <fichiers> <sortie> [app|tests|tout]}" && cd "$2" && pwd)"
QUOI="${3:-tout}"
GENRE="${4:-laravel-rust}"
case "$GENRE" in
    laravel-rust) PROJET="${LARAVEL_RUST_PROJET:-$ICI/projet}" ;;
    rust) PROJET="${RUST_PROJET:-$ICI/projet-rust}" ;;
    *) echo "Genre de projet inconnu : $GENRE" >&2; exit 2 ;;
esac
JCO="${JCO:-$ICI/../node_modules/.bin/jco}"
# Le cache de Cargo : CARGO_TARGET_DIR s'il est donné, sinon target/ dans le projet. Un projet Rust sans framework
# garde le sien (target/ dans son projet) : ses crates « projet » et « app » ne doivent pas écraser ceux de Laravel Rust.
if [ "$GENRE" = rust ]; then
    export CARGO_TARGET_DIR="$PROJET/target"
fi
CIBLE="${CARGO_TARGET_DIR:-$PROJET/target}"

[ "$GENRE" = rust ] || [ -d "$PROJET/correctifs" ] || { echo "Projet non préparé : lancer rust/preparer.sh" >&2; exit 2; }
for dossier in src database tests; do
    rm -rf "${PROJET:?}/$dossier"
    [ -d "$SOURCE/$dossier" ] && cp -R "$SOURCE/$dossier" "$PROJET/$dossier"
done
mkdir -p "$PROJET/database/migrations" "$PROJET/tests"

export CFLAGS_wasm32_wasip2="--sysroot=$ICI/.sysroot --target=wasm32-wasi"
cd "$PROJET"
rm -f "$SORTIE/erreurs.txt" "$SORTIE/journal.txt"
JOURNAL="$SORTIE/journal.txt"
touch "$JOURNAL"
# Une commande, dans le journal, comme on la taperait.
annoncer() {
    printf '$ %s\n' "$*" >> "$JOURNAL"
}
# Cargo en JSON : les binaires produits, et le rendu complet de rustc (avec ses « help: »), que le format court perd.
compiler() {
    annoncer cargo "$@" --release
    # Sa sortie d'erreur (« Compiling … », « Finished … ») va au journal ; le verdict d'un échec en est la fin.
    local debut
    debut=$(($(wc -l < "$JOURNAL") + 1))
    if ! cargo "$@" --release --message-format json --color never > "$SORTIE/cargo.json" 2>> "$JOURNAL"; then
        # Seuls les messages du code de l'apprenant, pas les avertissements des crates corrigés (correctifs/, des
        # dépendances locales pour Cargo), puis le verdict de cargo (« could not compile … »).
        node "$ICI/messages-cargo.mjs" erreurs "$PROJET" < "$SORTIE/cargo.json" > "$SORTIE/erreurs.txt"
        tail -n "+$debut" "$JOURNAL" | grep -vE '^\s*(Compiling|Finished|Blocking|Locking)\b|^warning: `[^`]+` \([^)]*\) generated ' >> "$SORTIE/erreurs.txt" || true
        rm -f "$SORTIE/cargo.json"
        exit 1
    fi
}
# La conversion d'un composant pour le navigateur.
transpiler() {
    annoncer jco transpile "$3.wasm"
    "$JCO" transpile "$1" -o "$2" --name "$3" --instantiation async --quiet 2>> "$JOURNAL"
}

# Tous les fichiers de tests/ dans un seul binaire, _ensemble : une édition de liens et une conversion jco (≈ 15 Mo
# chacune) au lieu d'une par fichier, et un seul module à charger dans le navigateur. Chaque fichier en devient un
# module (`#[path]`), ses tests s'appellent `fichier::test`, et src/project.ts (TESTS_REGROUPES) rend chacun à son
# fichier. Les messages et les panics gardent le chemin tests/fichier.rs. Faux si un nom de fichier ne peut pas
# servir de module (mot réservé, nom d'un crate, caractère interdit) ou si _ensemble.rs est pris : chaque fichier
# reste alors un binaire.
TESTS_REGROUPES=_ensemble
regrouper_tests() {
    local racine="$PROJET/tests/$TESTS_REGROUPES.rs" fichier nom
    [ -e "$racine" ] && return 1
    : > "$racine.tmp"
    for fichier in "$PROJET"/tests/*.rs; do
        [ -e "$fichier" ] || continue
        nom="$(basename "$fichier" .rs)"
        if ! [[ "$nom" =~ ^[a-z_][a-z0-9_]*$ ]] || [ "$nom" = _ ] || [[ " $NOMS_PRIS " == *" $nom "* ]]; then
            rm -f "$racine.tmp"
            return 1
        fi
        printf '#[path = "%s.rs"]\nmod %s;\n' "$nom" "$nom" >> "$racine.tmp"
    done
    mv "$racine.tmp" "$racine"
}
# Les mots réservés de Rust, et les crates qu'un fichier de tests peut utiliser (`use laravel::…`) : un module du même
# nom les masquerait.
NOMS_PRIS="as async await break const continue crate dyn else enum extern false fn for gen if impl in let loop match
mod move mut pub ref return self static struct super trait true try type unsafe use where while yield abstract become
box do final macro override priv typeof unsized virtual app std core alloc proc_macro test laravel serde axum http
tokio tower wit_bindgen"

if [ "$QUOI" != tests ]; then
    rm -rf "$SORTIE/app"
    if [ "$GENRE" = rust ]; then
        compiler build --bin app
        transpiler "$CIBLE/wasm32-wasip2/release/app.wasm" "$SORTIE/app" app
    else
        compiler build --example composant
        transpiler "$CIBLE/wasm32-wasip2/release/examples/composant.wasm" "$SORTIE/app" app
    fi
fi
if [ "$QUOI" != app ]; then
    # Les tests d'intégration seulement : --tests compilerait aussi ceux de la bibliothèque et de l'exemple.
    if regrouper_tests; then
        compiler test --no-run --test "$TESTS_REGROUPES"
    else
        compiler test --no-run --test '*'
    fi
    rm -rf "$SORTIE/tests"
    mkdir -p "$SORTIE/tests"
    node "$ICI/messages-cargo.mjs" tests "$PROJET" < "$SORTIE/cargo.json" \
        | while IFS=$'\t' read -r nom binaire; do
            transpiler "$binaire" "$SORTIE/tests/$nom" "$nom"
        done
fi
rm -f "$SORTIE/cargo.json"
