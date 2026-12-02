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
rm -f "$SORTIE/erreurs.txt"
compiler() {
    # Messages courts et sans couleur : c'est l'apprenant qui les lit.
    if ! cargo "$@" --release --message-format short --color never > /dev/null 2> "$SORTIE/cargo.txt"; then
        # Sans les avertissements des crates corrigés (correctifs/, des dépendances locales pour Cargo) : seul le code
        # de l'apprenant l'intéresse.
        grep -vE '^\s*(Compiling|Finished|Blocking|Locking)\b|^correctifs/|^warning: `[^`]+` \([^)]*\) generated ' "$SORTIE/cargo.txt" > "$SORTIE/erreurs.txt" || true
        rm -f "$SORTIE/cargo.txt"
        exit 1
    fi
    rm -f "$SORTIE/cargo.txt"
}

if [ "$QUOI" != tests ]; then
    rm -rf "$SORTIE/app"
    if [ "$GENRE" = rust ]; then
        compiler build --bin app
        "$JCO" transpile "$CIBLE/wasm32-wasip2/release/app.wasm" -o "$SORTIE/app" --name app --instantiation async --quiet
    else
        compiler build --example composant
        "$JCO" transpile "$CIBLE/wasm32-wasip2/release/examples/composant.wasm" -o "$SORTIE/app" --name app --instantiation async --quiet
    fi
fi
if [ "$QUOI" != app ]; then
    # --no-run donne le binaire de chaque fichier de tests/ ; on ne garde que les tests d'intégration (pas ceux de
    # la bibliothèque ni de l'exemple), un composant par fichier.
    compiler test --no-run --tests
    rm -rf "$SORTIE/tests"
    mkdir -p "$SORTIE/tests"
    cargo test --release --no-run --tests --message-format json --color never 2> /dev/null \
        | node -e '
            let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
                for (const line of s.split("\n")) {
                    if (!line.startsWith("{")) continue;
                    const m = JSON.parse(line);
                    if (m.reason === "compiler-artifact" && m.executable && m.target.kind.includes("test") && m.target.src_path.includes("/tests/"))
                        console.log(m.target.name + "\t" + m.executable);
                }
            });' \
        | while IFS=$'\t' read -r nom binaire; do
            "$JCO" transpile "$binaire" -o "$SORTIE/tests/$nom" --name "$nom" --instantiation async --quiet
        done
fi
