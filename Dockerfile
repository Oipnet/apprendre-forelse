#syntax=docker/dockerfile:1

# Image de production du moteur : plateforme Symfony servie par FrankenPHP (Caddy).
# Les packs de contenu ne sont PAS dans l'image : ils sont montés dans /packs.
# La base PostgreSQL est un service à part (voir compose.yaml), indiquée par DATABASE_URL.

# --- 0. Goravel en WebAssembly (runtime goravel-wasm, packages/runtime-goravel) -----------
# Le framework Go compilé pour le navigateur. Même version de Go que go.mod ; le chargeur wasm_exec.js
# vient du même compilateur (il change avec lui).
FROM golang:1.27 AS goravel_wasm
WORKDIR /src/go
COPY packages/runtime-goravel/go/go.mod packages/runtime-goravel/go/go.sum ./
RUN go mod download
COPY packages/runtime-goravel/go/ ./
RUN ./build.sh /out


# --- 1. Playground : build Vite (îlot JS, runtime WebAssembly) -------------------------
# Même version majeure que .nvmrc, avec laquelle la CI teste le playground (elle vérifie qu'elles concordent).
FROM node:24-slim AS playground

# Le contrat des runtimes : le playground et chaque paquet de runtime en dépendent (lien npm « file: »),
# il doit donc être présent avant le moindre « npm ci ».
COPY packages/runtime-contract /src/packages/runtime-contract

# Le simulateur Nuxt est un paquet de runtime : le playground le découvre parmi ses dépendances.
WORKDIR /src/packages/simulateur-nuxt
COPY packages/simulateur-nuxt/package.json packages/simulateur-nuxt/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY packages/simulateur-nuxt/src ./src

# Goravel aussi : son binaire vient de l'étape 0, et le playground l'émet comme un asset (virtual:goravel-wasm).
WORKDIR /src/packages/runtime-goravel
COPY packages/runtime-goravel/package.json packages/runtime-goravel/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY packages/runtime-goravel/src ./src
COPY packages/runtime-goravel/bin ./bin
COPY --from=goravel_wasm /out/goravel.wasm ./dist/goravel.wasm
COPY --from=goravel_wasm /out/wasm_exec.js ./src/wasm_exec.js

# Laravel Rust : seul son worker entre dans le build ; le code Rust est compilé par le service « compilateur »
# (étape 4 bis, image à part).
WORKDIR /src/packages/runtime-laravel-rust
COPY packages/runtime-laravel-rust/package.json packages/runtime-laravel-rust/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY packages/runtime-laravel-rust/src ./src

WORKDIR /src/playground
COPY playground/package.json playground/package-lock.json ./
COPY playground/stubs ./stubs
RUN npm ci --no-audit --no-fund
COPY playground/ ./
# Les gabarits : la feuille du thème default n'en garde que les classes qu'ils emploient (@source, theme-default.css).
COPY platform/templates /src/platform/templates
# Sortie : /src/platform/public/build (voir playground/vite.config.ts)
RUN npm run build
# Variantes .br, .zst et .gz à côté de chaque fichier, servies telles quelles par Caddy (docker/Caddyfile).
RUN node precompresser.ts /src/platform/public/build


# --- 2. Base PHP commune ----------------------------------------------------------------
# Version épinglée, et non le tag flottant 1-php8.6 : une image reconstruite garde la base vérifiée, et Dependabot
# propose chaque nouvelle version (.github/dependabot.yml). PHP 8.5.12 depuis 1.13.2 (correctif PHP2Shell,
# CVE-2026-109618 et 109619) ; 1.13.4 corrige en plus les failles du mode worker et Brotli (Node2Shell, CVE-2026-111497) ; 1.13.5 (Caddy 2.11.9)
# corrige 17 failles de php_server, du mode worker et de HTTP/2. 1.13.6 apporte PHP 8.5.13 (correctif de sécurité du 19/11/2026,
# sévérité CRITICAL) : épinglé jusqu'au correctif de PHP, « 1.13.6-php8.5 » étant un tag flottant que le cache de la CI
# (cache-from: type=gha) pouvait garder sur l'ancien PHP. Après un correctif de PHP, monter ici le dernier chiffre.
# PHP 8.6.0 depuis le 21/11/2026 : le playground exécute la même version (playground/package.json).
# FrankenPHP 1.14.2 apporte PHP 8.6.1 (correctif de sécurité du 17/12/2026, sévérité CRITICAL). FrankenPHP ne
# reconstruit que sa dernière version : le correctif n'existait pas en 1.13.x. Épinglé sur la version complète de PHP.
FROM dunglas/frankenphp:1.14.2-php8.6.1 AS php_base

SHELL ["/bin/bash", "-euxo", "pipefail", "-c"]
WORKDIR /app

# mbstring : l'image FrankenPHP en PHP 8.6 ne l'embarque plus (celle en 8.5 l'avait), or les environnements l'exigent.
# gd (avec FreeType) dessine les images de partage des pages (App\Share\ShareImageRenderer).
RUN install-php-extensions @composer gd intl mbstring opcache pdo_pgsql pcntl \
    # pcntl pour les seules commandes longues (worker, empaqueteur), qui la chargent avec « php -d extension=pcntl » :
    # elle leur fait entendre le SIGTERM d'un arrêt. Pas pour FrankenPHP (serveur multithread), d'où l'ini retiré.
    && rm "$PHP_INI_DIR/conf.d/docker-php-ext-pcntl.ini"
ENV COMPOSER_ALLOW_SUPERUSER=1


# --- 3. Dépendances de la plateforme ----------------------------------------------------
FROM php_base AS platform

WORKDIR /app/platform
COPY platform/composer.json platform/composer.lock platform/symfony.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-progress --no-interaction
COPY platform/ ./
RUN composer dump-autoload --no-dev --classmap-authoritative
# `composer install --no-scripts` n'a pas copié les assets des bundles (EasyAdmin) dans public/bundles,
# et ce dossier est ignoré par git : on le fait ici, avec de vrais fichiers (pas de liens symboliques).
RUN APP_ENV=prod php bin/console assets:install public --no-interaction


# --- 4. Environnements d'exécution des exercices (archive + index de complétion) -------
FROM php_base AS environments

RUN apt-get update && apt-get install -y --no-install-recommends zip && rm -rf /var/lib/apt/lists/*
COPY environments/ /app/environments/
# Le simulateur Docker : dépôt Composer « path » de l'environnement docker (voir environments/README.md).
COPY packages/simulateur-docker/ /app/packages/simulateur-docker/
# Écrit /app/platform/public/envs/<id>.zip et <id>.completion.json, pour tous les environnements.
RUN mkdir -p /app/platform/public && /app/environments/bin/build-env.sh


# --- 4 bis. Compilateur Laravel Rust (image à part, `--target compilateur`) ---------------
# Compile le code Rust des apprenants en composants WebAssembly (packages/runtime-laravel-rust/bin/compilateur.ts).
# Image séparée de celle du site : la chaîne Rust pèse plus d'un gigaoctet, et ce service tourne sans réseau, sans
# base ni secrets (deploy/compose.yaml, profil laravel-rust). Rien ici n'entre dans l'image du site.
FROM node:24-slim AS laravel_rust_node
COPY packages/runtime-contract /opt/runtime-contract
WORKDIR /opt/laravel-rust
COPY packages/runtime-laravel-rust/package.json packages/runtime-laravel-rust/package-lock.json ./
RUN npm ci --no-audit --no-fund --omit=dev

FROM rust:1.100.1-slim-trixie AS compilateur
SHELL ["/bin/bash", "-euxo", "pipefail", "-c"]
# clang et la libc de wasi : SQLite (libsqlite3-sys) se compile en C vers wasm32. llvm : son archiveur (llvm-ar).
RUN apt-get update && apt-get install -y --no-install-recommends clang llvm wasi-libc libclang-rt-dev-wasm32 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 1000 --home /travail formation
COPY --from=node:24-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=laravel_rust_node /opt/runtime-contract /opt/runtime-contract
COPY --from=laravel_rust_node /opt/laravel-rust /opt/laravel-rust
COPY packages/runtime-laravel-rust/rust /opt/laravel-rust/rust
COPY packages/runtime-laravel-rust/bin/compilateur.ts /opt/laravel-rust/bin/compilateur.ts
# Les crates, téléchargés une fois pour toutes (le service n'a pas de réseau) et rangés pour la cible wasm32-wasip2.
RUN /opt/laravel-rust/rust/preparer.sh
# Le projet de travail et le cache de Cargo vivent dans /travail : un volume par compilateur, que Docker remplit avec
# ce qui est ici à sa création. Compiler une fois l'environnement laravel-rust-1 y laisse un cache chaud : la première
# compilation d'un apprenant prend alors quelques secondes, et non deux minutes.
ENV LARAVEL_RUST_PROJET=/travail/projet \
    RUST_PROJET=/travail/projet-rust \
    CARGO_TARGET_DIR=/travail/cible \
    CARGO_HOME=/travail/cargo \
    COMPILATIONS_DIR=/compilations
COPY environments/laravel-rust-1 /tmp/laravel-rust-1
# rust-1 (Rust sans framework, aucune dépendance) : une seconde suffit, mais la bibliothèque standard se lie une fois.
COPY environments/rust-1 /tmp/rust-1
RUN mkdir -p /travail/cargo /compilations \
    && ln -s /usr/local/cargo/registry /travail/cargo/registry \
    && node /opt/laravel-rust/bin/compilateur.ts --prechauffer /tmp/laravel-rust-1 \
    && node /opt/laravel-rust/bin/compilateur.ts --prechauffer /tmp/rust-1 rust \
    && rm -rf /tmp/laravel-rust-1 /tmp/rust-1 /compilations/* \
    && chown -R formation:formation /travail /compilations
USER formation
WORKDIR /travail
VOLUME ["/travail"]
CMD ["node", "/opt/laravel-rust/bin/compilateur.ts"]


# --- 5. Image finale --------------------------------------------------------------------
FROM php_base AS app

RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/php.ini "$PHP_INI_DIR/conf.d/zz-app.ini"
COPY docker/Caddyfile /etc/frankenphp/Caddyfile
COPY docker/caddy/ /etc/frankenphp/caddy/
COPY --chmod=755 docker/docker-entrypoint.sh /usr/local/bin/docker-entrypoint

COPY --from=platform /app/platform /app/platform
COPY --from=playground /src/platform/public/build /app/platform/public/build
COPY --from=environments /app/platform/public/envs /app/platform/public/envs
# vendor/ des environnements conservé : permet `bin/console content:check` dans le conteneur.
COPY --from=environments /app/environments /app/environments
COPY examples/ /app/examples/
# Version du moteur : lue par App\Version (%kernel.project_dir%/../VERSION), affichée en pied de page.
COPY VERSION /app/VERSION

ENV APP_ENV=prod \
    APP_DEBUG=0 \
    APP_TIMEZONE=UTC \
    CONTENT_PACKS_PATHS=/packs \
    ENVIRONMENTS_DIR=/app/environments,/environnements \
    INSTALLED_ENVIRONMENTS_DIR=/environnements \
    ENVIRONMENTS_AUTO_INSTALL=0 \
    THEMES_DIR=/themes \
    BRANDING_DIR=/marque

# Utilisateur non privilégié ; le binaire peut tout de même écouter sur 80/443.
# git et zip : l'administration installe un environnement depuis un dépôt et l'empaquette ici même
# (voir README, « Ajouter un environnement depuis un dépôt Git »). util-linux fournit setsid, qui détache
# l'installation de la requête HTTP qui la lance.
RUN apt-get update && apt-get install -y --no-install-recommends libcap2-bin git zip util-linux && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 1000 --home /app formation \
    && setcap CAP_NET_BIND_SERVICE=+eip /usr/local/bin/frankenphp \
    && mkdir -p /data/app /config /packs /themes /marque /environnements /verifications /compilations /app/platform/var \
    && chown -R formation:formation /data /config /environnements /verifications /compilations /app/platform/var \
    # Réussites à vérifier (voir le service « verificateur ») : fermé à l'utilisateur sous lequel le code est rejoué.
    && chmod 700 /verifications
USER formation

VOLUME ["/data"]
EXPOSE 8080 80 443

# /sante passe par PHP et fait un SELECT 1 : base arrêtée ou PHP en panne, le conteneur devient « unhealthy ».
# Adresse interne au conteneur, déclarée dans le Caddyfile. file_get_contents échoue aussi sur un 503.
HEALTHCHECK --start-period=30s CMD php -r 'exit(false === @file_get_contents("http://127.0.0.1:2020/sante", context: stream_context_create(["http" => ["timeout" => 5]])) ? 1 : 0);'

WORKDIR /app/platform
ENTRYPOINT ["docker-entrypoint"]
CMD ["frankenphp", "run", "--config", "/etc/frankenphp/Caddyfile"]
