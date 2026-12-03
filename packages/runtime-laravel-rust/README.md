# Runtime Laravel Rust (`laravel-rust-wasm`)

[Laravel Rust](https://laravel.com/rust/docs) (bêta 0.x) dans le navigateur. Le playground découvre ce paquet parmi ses
dépendances (`forelse.runtime` dans package.json) ; le moteur le désigne par le profil `laravel-rust`
(`platform/src/Content/Framework/Profiles/LaravelRustProfile.php`) et l'environnement `environments/laravel-rust-1`.

## Comment ça tourne

Le navigateur ne sait pas compiler du Rust : **le serveur compile, le navigateur exécute.**

1. Le worker (`src/browser/laravel-rust-worker.ts`) envoie le code de l'apprenant (`src/`, `database/`, `tests/`) à
   `POST /api/compilation` (`platform/src/Controller/Api/CompilationApiController.php`). Un code déjà compilé
   (même empreinte) répond tout de suite.
2. Sinon la demande va dans un dossier partagé (`COMPILATIONS_DIR`), où le service **compilateur** (`bin/compilateur.ts`,
   image à part, sans réseau ni base ni secrets) la prend et lance `rust/compiler.sh` : Cargo compile pour
   `wasm32-wasip2` (2 à 6 s grâce au cache, ≈ 2 min à froid), puis `jco` transpile le composant.
3. Le service **relais-compilation** (`app:compilation:relais`) publie la fin sur le hub Mercure de FrankenPHP ; le
   worker l'attend là, et interroge l'adresse de suivi toutes les deux secondes au cas où.
4. Le worker télécharge le composant (`/compilations/<empreinte>/`, servi par Caddy, ≈ 5 Mo en gzip) et l'instancie
   avec le shim WASI de jco (`src/hote.ts`). L'aperçu appelle l'export `handle` (le routeur axum de l'application,
   `rust/projet/runtime/composant.rs`) ; la base SQLite en mémoire vit tant que le composant n'est pas recompilé.
5. Les tests (`#[laravel::test]`) sont compilés en un composant par fichier ; chaque test tourne dans une instance
   neuve (panic=abort en wasm). content:check fait la même chose sous Node (`bin/tests.ts`), avec Cargo local.

## Rust sans framework (`rust-1`)

Le profil `rust` et l'environnement `environments/rust-1` passent par ce même runtime : le worker envoie
`projet: rust` à l'API, et le compilateur assemble les fichiers avec `rust/projet-rust/` (aucune dépendance, une
seconde de compilation, ≈ 60 Ko de wasm) au lieu de `rust/projet/`. L'aperçu est la sortie de `src/main.rs`, relancé à
chaque affichage ; les tests sont les `#[test]` de `tests/`, un composant par fichier comme pour Laravel Rust. Il
suffit de Rust et de la cible `wasm32-wasip2` (pas de `prepare:rust`). Limite : selon la version de Rust, un `exit(3)`
arrive en code 3 ou ramené à 1 (WASI 0.2 sans `exit-with-code`).

## Les correctifs

Laravel Rust et ses dépendances ne visent pas wasm : 12 crates sont rapiécés (`rust/correctifs/`, fichiers posés
par-dessus ceux du registre par `rust/preparer.sh`). Voir `rust/correctifs/LISEZMOI.md` pour chaque correctif et la
marche à suivre pour monter de version.

## En local

Il faut Rust (version du Dockerfile, étape `compilateur`), la cible `wasm32-wasip2`, clang, llvm et `wasi-libc`.

```bash
npm ci
npm run prepare:rust   # crates, correctifs, racine système wasi
npm test               # compile environments/laravel-rust-1 et le fait tourner sous Node
```

Avec Docker : `docker compose --profile laravel-rust up --build` (construction longue : chaîne Rust et cache chaud).

## Sécurité

Le compilateur exécute les macros des crates et compile du code d'inconnus : conteneur sans réseau, lecture seule,
sans capacités, utilisateur sans privilège, temps et mémoire bornés. L'API n'accepte que des `.rs` de `src/`,
`database/`, `tests/` (Cargo.toml, build.rs et le composant sont ceux du serveur) et refuse `include_str!` & co,
`env!` (hors variables `CARGO_*`), `#[path]` et `#![feature]` (`platform/src/Compilation/SourceGuard.php`).
Le composant ne reçoit aucune interface réseau.

## Limites connues

- Bêta 0.x de Laravel Rust : les API changent avant la 1.0 ; épinglé à `=0.1.4`.
- Chaque compilation produit ≈ 15 Mo de wasm (5 Mo transférés), retéléchargés à chaque essai.
- Le cache de Cargo du volume `/travail` grossit avec les versions : `docker volume rm` le remet à zéro (l'image le
  remplit de nouveau).
