# Journal des modifications

Les versions de ce moteur suivent le [versionnage sémantique](https://semver.org/lang/fr/) :
ce qu'un changement **majeur**, **mineur** ou **correctif** engage vis-à-vis des packs de contenu
et des instances auto-hébergées est décrit dans la section « Versionnage » du [README](README.md).

Le format de ce fichier suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

## Non publié

### Ajouté

- **Environnement `symfony-8-3-dev`** : Symfony 8.3 en développement (8.3.x-dev, figé par son `composer.lock`),
  mêmes composants que `symfony-8-2-dev`, pour les exercices de Pratique sur les nouveautés de 8.3 avant sa sortie
  (premier : `#[RedirectFrom]`, des redirections déclarées sur la route).

## 3.44.3 — 2026-12-22

### Sécurité

- **Twig 3.32.1** (CVE-2026-156285 à 156288, dont un contournement du bac à sable, sévérité haute) et
  **league/commonmark 2.11.1** : avis publiés après la 3.44.2 (`composer audit` faisait échouer la CI).

### Corrigé

- **Inscription, mot de passe** : la règle du mot de passe se voit avant l'envoi. Une aide sous le champ
  (inscription, compte, réinitialisation), et la bulle du navigateur tant que le mot de passe est trop faible, avec
  la même estimation que le serveur. Un mot de passe court et varié (« Xk9#mP2$vL7q ») était refusé sans prévenir, et
  chaque refus vidait le champ : six envois d'affilée le 16/12.
- **Inscription** : chaque refus est journalisé avec les règles en cause (`Inscription refusée : plainPassword:
  mot_de_passe.trop_faible`), sans rien de ce qui a été saisi.
- **Compte** : le champ « Nouveau mot de passe » n'affiche plus « 8 caractères minimum », qui ne suffit pas.

## 3.44.2 — 2026-12-18

### Sécurité

- **PHP 8.6.1** (correctif de sécurité du 17/12/2026, sévérité CRITICAL) : image de base FrankenPHP 1.14.2
  (au lieu de 1.13.6 en PHP 8.6.0).

## 3.44.1 — 2026-12-17

### Sécurité

- **Simulateur Nuxt** : Vite 8.4.4 (avis critique GHSA-p4f5-76q4-ffq7 sur Vite 8.3.0 à 8.3.6, serveur de
  développement). Seul le simulateur l'utilisait, en dépendance de développement.

## 3.44.0 — 2026-12-17

### Ajouté

- **Traceur d'Umami ouvert à un relais** : `ANALYTICS_TRACKER_IPS` (plages séparées par des espaces) laisse ces
  adresses charger `/script.js` et envoyer `/api/send` sur le nom d'hôte `ANALYTICS_SERVER_NAME`, et rien d'autre :
  si `ANALYTICS_ALLOWED_IPS` est renseignée, le tableau de bord leur répond toujours 403. Pour un relais installé sur un autre serveur, qui mesure son propre
  site. Vide : rien n'est ouvert, comme avant.

### Sécurité

- **Dépendances** : EasyAdmin 5.11.2, Symfony 8.1.15 (selon les composants), league/commonmark 2.10.13, pour les
  91 avis publiés le 16/12 (`composer audit`). Symfony reste en 8.1.

## 3.43.0 — 2026-12-07

### Ajouté

- **Laravel Rust, Rust** : un bouton « Compiler ». Modifier le code ne recompile plus l'aperçu à chaque frappe :
  l'aperçu garde la dernière compilation, et le bouton porte un point tant que le code a changé. Dans le bac à
  sable, « Exécuter » compile.
- **Laravel Rust, Rust** : une popin pendant la compilation (bouton « Compiler » ou tests). Elle affiche :
  - les étapes (file d'attente, cargo, jco, chargement) et le temps écoulé ;
  - la sortie du compilateur en direct, par Mercure, ou par l'adresse de suivi interrogée chaque seconde sans
    Mercure ;
  - les erreurs complètes de rustc quand l'aperçu ne compile pas.
- **Contrat des runtimes** : `compile()` et `onCompileProgress()`, facultatifs (option `compile` de
  `WorkerRuntime`).

### Modifié

- **Laravel Rust** : les tests compilent plus vite (environ 14 s → 9 s sur un cœur après une modification).
  - Les fichiers de `tests/` forment un seul binaire : une édition de liens et une conversion jco au lieu d'une par
    fichier, et un seul module de 15 Mo à charger dans le navigateur.
  - Les tests de la bibliothèque ne sont plus compilés pour rien.
  - Il n'y a plus de deuxième passe de cargo.
- **Laravel Rust** : les erreurs de compilation sont complètes, avec les `help:` et `note:` de rustc (« try using
  a conversion method: `.to_string()` »), au lieu du format court de cargo qui les retirait.

## 3.42.2 — 2026-12-04

### Corrigé

- **Workers** : leurs scripts ne sont plus en cache « immutable » mais revalidés (`no-cache`). Leur CSP arrive avec
  le script : un navigateur qui l'avait en cache gardait l'ancienne CSP (« Failed to fetch » Laravel Rust après la
  3.42.1 tant que le cache n'était pas vidé).
- **Laravel Rust** : un échec réseau vers le serveur de compilation affiche un message lisible au lieu de
  « Failed to fetch ». Le script du worker change de nom au passage : les navigateurs qui gardaient l'ancien le
  rechargent.

## 3.42.1 — 2026-12-04

### Corrigé

- **Laravel Rust** : « Failed to fetch » à la première compilation sans hub Mercure. La CSP du worker n'autorisait
  que `/api/compilation` exactement, pas l'adresse de suivi `/api/compilation/<empreinte>` qu'il interroge.
- **Hub Mercure** : avec `MERCURE_JWT_SECRET`, l'application ne démarrait plus (FrankenPHP 1.13.6 embarque
  Mercure 1.x, qui refuse `publisher_jwt` hors mode compatibilité). Le hub déclare `protocol_version_compatibility 8`,
  le protocole que parlent le relais et le navigateur. La CI valide désormais le Caddyfile module par module
  (`frankenphp validate`) au lieu de sa seule syntaxe. Les blocs public et interne partagent un hub nommé, comme Mercure 1.x l'exige.

## 3.42.0 — 2026-12-04

### Ajouté

- **Laravel Rust (bêta)** : runtime `laravel-rust-wasm` (`packages/runtime-laravel-rust`), profil `laravel-rust` et
  environnement `laravel-rust-1`. Le code Rust de l'apprenant est compilé en WebAssembly par le serveur et exécuté
  dans le navigateur : API `POST /api/compilation` (limites par compte et par IP, file bornée), service
  `compilateur` (image `apprendre-forelse-compilateur`, sans réseau ni secrets) et service `relais-compilation` qui
  publie la fin des compilations sur le hub Mercure de FrankenPHP. Éteint par défaut : profil Compose `laravel-rust`
  (et `laravel-rust-2` pour un second compilateur), `MERCURE_JWT_SECRET` pour le hub. Tests Rust reconnus par
  content:check (`cargotest`).
- **Rust sans framework** : profil `rust` et environnement `rust-1` (une bibliothèque `src/lib.rs`, son programme
  `src/main.rs` et des tests `#[test]` dans `tests/`), pour le parcours « Rust pour les devs PHP ». Même runtime et
  même compilateur que Laravel Rust, avec un second projet Cargo sans dépendance (`rust/projet-rust/`, compilation
  en une seconde, ≈ 60 Ko de wasm) : l'API de compilation reçoit `projet: rust`, et l'aperçu montre la sortie du
  programme. content:check passe le framework au module de test (`FORELSE_FRAMEWORK`). Un fichier `tests/*.rs` éditable compte
  parmi les tests de l'apprenant (objectifs `own-tests` et mutants).

### Modifié

- **Symfony 8.2.0 stable pour les exercices 8.2** : les environnements `symfony-8-2-dev` et `symfony-8-2-doctrine-dev`
  passent de 8.2.0-BETA1 à 8.2.0 (sortie du 27/11/2026), et le second à Doctrine ORM 3.8 et DoctrineBundle 3.4,
  qu'exige le pont KeyManagement 8.2.0. Les identifiants ne changent pas (les exercices publiés les citent) ; seuls
  les titres perdent « en développement ».
- **Symfony 8.2 pour tous les environnements Symfony** : `symfony-8` (et ceux qui le prolongent : `-app`, `-doctrine`, le
  bac à sable, `-easyadmin`, leurs versions anglaises), `symfony-8-ia` et `securite-boutique` passent de 8.1 à 8.2.0,
  ainsi que le catalogue de paquets du bac à sable Symfony. Le mentor parle de Symfony 8.2.
- **RateLimiter dans `symfony-8-2-dev`** (`symfony/rate-limiter` 8.2.0), pour les exercices sur `#[RateLimit]`.

### Sécurité

- **ws 8.23.0** dans le playground (surcharge npm) : GHSA-37g9-w4hg-h9qr (épuisement mémoire par réponses pong) bloquait l'audit npm de la CI.

## 3.41.0 — 2026-11-30

### Ajouté

- **Exercice d'accueil, guidé pas à pas** : après une inscription sans page où revenir (le lien « Créer un compte »
  du menu, avec un mot de passe ou un fournisseur), le nouveau compte arrive sur l'exercice marqué `welcome: true`
  dans `exercise.yaml`, dans la langue de l'inscription, au lieu de l'accueil. Inscrit depuis un exercice (presque
  toujours), il y passe aussi d'abord : la barre propose « Passer la démo », la réussite « Reprendre : <l'exercice> »
  au lieu de l'exercice suivant. Une page demandée en clair (`?suite=` : « Acheter », l'exercice suivant depuis le
  panneau de réussite) ou une page protégée passe avant la démo. La clé `guide:` (traduisible) y ajoute une barre de guidage : quoi
  écrire, puis « Cliquez sur ▶ Lancer les tests », puis, après un échec, « lisez le message et corrigez », avec un
  halo sur l'endroit où agir ; la réussite la ferme et le panneau habituel (XP, exercice suivant) prend le relais.
  Les 11 premiers inscrits venus de ChatGPT étaient tous restés à 0 XP. Aucune nouvelle mesure d'audience.
- **Bac à sable, un parcours proposé sous l'aperçu** : un parcours qui déclare `scratch: [php]` (ou `symfony`,
  `laravel`) dans son `track.yaml` est proposé dans un encart discret sous l'aperçu de ce bac à sable, à partir de la
  2e exécution réussie (« Exécuter » suivi d'une réponse sans erreur), jamais au premier clic. Texte et prix viennent
  du serveur : le prix que ce visiteur paierait (fondateur compris), et rien si le parcours est gratuit, réservé aux
  administrateurs, pas traduit dans la langue de la page, déjà ouvert à ce visiteur ou si le paiement n'est pas
  configuré. La croix le ferme pour de bon dans ce navigateur. Mesuré par l'événement `bac-a-sable-offre`
  (`action` = `vue`, `clic` ou `fermee`, avec `parcours`). Un moteur antérieur ignore la clé.

### Modifié

- **Connexion et inscription sans `?suite=`** : les liens « Connexion » (en-tête, pied de page, playground) et « Créer un compte » (en-tête, exercice, Pratique, classement) mènent tous à `/connexion` ou `/inscription`, sans paramètre ni `rel="nofollow"`. La page où revenir vient du Referer (`App\Security\ReturnPath`) : toute page du site pour la connexion, un exercice pour l'inscription (ailleurs, le nouveau compte commence par l'exercice d'accueil). Une page protégée qui renvoie à la connexion passe toujours avant. Chaque page fabriquait sa propre adresse de connexion, que Google relevait (« bloquée par robots.txt ») et qu'Ahrefs signalait (liens nofollow). `?suite=` reste accepté (anciens liens, « Acheter », classe gratuite, inscription depuis le panneau de réussite). La variable `login_suite` des thèmes vaut désormais toujours `null` et sera retirée dans une version majeure.
- **Environnement `symfony-8-easyadmin`** : EasyAdmin 5.8.0 → 5.10.2 (avec les correctifs Symfony 8.1.11 et Doctrine ORM 3.8 que la mise à jour entraîne, dont celui de `symfony/yaml`, CVE-2026-123792). Depuis la 5.10, `Actions::setPermission()` et `disable()` protègent aussi l'URL d'une action personnalisée (403), et plus seulement son bouton : un prochain exercice Pratique en dépend. Les exercices `easyadmin-5-8-badges` et `easyadmin-5-8-filtres-imbriques` restent verts.
- **PHP 8.6** : le serveur passe à PHP 8.6.0 (FrankenPHP 1.13.6-php8.6.0, CI en 8.6), et le playground exécute la même version dans le navigateur, et les environnements du moteur déclarent `php: '8.6'`. php-wasm ne publie pas encore PHP 8.6 : `@php-wasm/web-8-5` est remplacé par notre compilation (même interface, binaires 8.6.0 avec intl), hébergée sur le fork `Oipnet/wordpress-playground`. Les 77 exercices de Pratique passent sur ces binaires (énoncé rouge, solution verte). Un pack qui demande encore 8.5 tourne en 8.6.
- **Code du moteur en PHP 8.6** (`composer.json` : `php >=8.6`) : application partielle (`f(?, $a)` à la place de
  `fn ($x) => f($x, $a)`), callables de première classe et `clamp()` (#458).

### Corrigé

- **Sécurité** : Symfony 8.1.11 → 8.1.12 (avis du 25/11, dont CVE-2026-133743, CVE-2026-133746, CVE-2026-133753 et
  CVE-2026-134790 : URL générées vers un autre hôte, règles access_control en stratégie unanime, redirections de
  connexion) et EasyAdmin 5.10.2 → 5.10.4 (avis du 25/11 : setPermission() sur les onglets, recherche et tri sur des
  champs masqués, téléversements), qui faisaient échouer `composer audit` en CI.
- **Sécurité** : Twig 3.30.0 → 3.31.1 et twig/html-extra 3.29.0 → 3.31.1 (avis du 23 et 24/11, dont CVE-2026-133768, CVE-2026-133771 et CVE-2026-133769 ; contournements du bac à sable Twig et échappement manquant), qui faisaient échouer `composer audit` en CI.
- **Inscription d'une classe derrière la même adresse IP** : le blocage après 10 inscriptions refusées pour email déjà pris (par IP et par heure) ne compte plus qu'une fois chaque adresse. Un élève qui retente la sienne, ou celle d'un voisin, ne bloque plus toute la salle ; tester une liste d'adresses différentes reste bloqué au même seuil. Le 24/11, une classe a été bloquée une heure après 4 inscriptions.
- **Débutants** : une `Parse error` ou une `Fatal error` affichée dans l'aperçu (servie en 200 par PHP) compte comme une erreur, et le mentor propose de l'expliquer. Le bouton d'indice passe sous les objectifs, et les consignes défilent jusqu'à lui après des tests en échec. Dans la Gazette, une erreur de syntaxe est expliquée en français avant le message de PHP (#462).
- **Référencement** : les pages 2 et suivantes de la Pratique (`/pratique?page=N`, `/en/practice?page=N`) annoncent la même page dans l'autre langue (hreflang), et plus la première, qui ne les nommait pas en retour (Ahrefs : « missing reciprocal hreflang »). Une langue qui n'a pas autant de pages n'est pas annoncée (#459).

## 3.40.2 — 2026-11-20

### Corrigé

- **Bac à sable** : « Exécuter » montre un chargement (bouton grisé, aperçu pâli, roue) jusqu'à ce que la page soit
  affichée, et le statut donne l'heure de l'exécution. Faute de retour visible, des visiteurs recliquaient 9 fois en
  8 secondes ; les clics pendant un rechargement ne relancent plus rien et ne comptent plus dans la mesure d'audience.

## 3.40.1 — 2026-11-20

### Sécurité

- **PHP 8.5.13** (correctif de sécurité du 19/11/2026, sévérité CRITICAL) : l'image de base est épinglée sur
  `dunglas/frankenphp:1.13.6-php8.5.13` (FrankenPHP 1.13.6), version de PHP comprise, pour qu'une image reconstruite ne garde pas
  PHP 8.5.12 par le cache de la CI.

## 3.40.0 — 2026-11-18

### Ajouté

- **Éditeur du playground** : les fichiers `.go` (parcours « Découvrir Goravel ») sont colorés. Monaco chargeait PHP,
  Twig, YAML, JS… mais pas Go, et `.go` retombait en texte brut, dans l'éditeur comme dans la comparaison avec la
  solution.
- **Goravel, `github.com/goravel/framework/errors`** : le code de l'apprenant peut l'importer (`errors.Is(err,
  errors.OrmRecordNotFound)` après un `FirstOrFail` de l'ORM). Un import qu'aucun paquet du navigateur ne fournit
  affiche maintenant la liste des paquets disponibles, au lieu de « unable to find source related to ».
- **Goravel en anglais** : l'environnement `goravel-1-en` (page d'accueil, route d'exemple `/hello/{nom}` et tests du
  squelette en anglais), pour la traduction anglaise du parcours « Découvrir Goravel ». Sous `/en`, les messages du
  runtime (démarrage, résumé des tests, import oublié ou indisponible, page « The Go code does not start ») sont en
  anglais : le playground passe la langue de la page au runtime (option `locale`), qui la donne au code Go
  (`FORELSE_LANG`).

### Corrigé

- **Goravel, import oublié** : `func(router route.Router)` sans importer `contracts/route` affichait
  `panic: runtime error: invalid memory address or nil pointer dereference`, sans fichier ni ligne (yaegi panique
  au lieu de refuser le code). Le runtime repère maintenant un `paquet.Nom` dont le paquet n'est pas importé et
  affiche l'erreur du compilateur : `routes/web.go:31:51: undefined: route`, avec l'import à ajouter.
- **Sécurité, admin** : EasyAdmin 5.9.0 → 5.10.2, pour les avis publiés le 17/11 (XSS stockées, contournement de
  `setEntityPermission()`) qui faisaient échouer `composer audit` en CI.

## 3.39.1 — 2026-11-17

### Corrigé

- **Environnements `symfony-8-easyadmin` et `symfony-8-easyadmin-en`** : l'admin s'affichait sans style dans le
  playground. L'archive écartait aussi `vendor/easycorp/easyadmin-bundle/public/manifest.json`, d'où EasyAdmin tire
  l'adresse de ses CSS et JS (`app.98b03d1a.css`) : sans lui, il demandait `app.css`, qui n'existe pas. Le manifeste
  reste maintenant dans l'archive, et la CI vérifie sa présence.

## 3.39.0 — 2026-11-16

### Ajouté

- **Pratique** : filtre « À faire seulement » (`?restants=1`, en anglais « Not done yet only ») qui cache les exercices
  déjà réussis, combinable avec les autres filtres et gardé par la pagination. Pour un apprenant connecté, il suit sa
  progression ; pour un visiteur sans compte, ses réussites gardées dans le navigateur, que la page recopie dans un
  cookie `pratique_reussis` (la liste les marque aussi « Réussi »). La politique de confidentialité le mentionne.

### Corrigé

- **Environnements `symfony-8-easyadmin` et `symfony-8-easyadmin-en`** : toute page d'admin plantait dans le playground
  (« The icon "internal:user" does not exist »). L'archive écartait tout `vendor/easycorp/easyadmin-bundle/assets/`, or
  EasyAdmin 5.8 y lit ses icônes SVG. `.archiveignore` garde maintenant `assets/icons` (CSS, JS et images restent
  écartés, ils sont servis depuis `public/bundles/easyadmin`). La CI vérifie que les icônes sont dans l'archive, et
  reconstruit les environnements quand un `.archiveignore` change.
- **Aperçu** : après un déploiement qui modifie le Service Worker de l'aperçu (`preview-sw.js`), l'ancien servait encore
  l'aperçu jusqu'au rechargement suivant (le JSON restait brut juste après la v3.38.0). Son adresse porte maintenant
  l'empreinte du fichier : le nouveau s'installe dès l'ouverture de l'exercice.

## 3.38.0 — 2026-11-16

### Ajouté

- **Mesure d'audience** : un admin connecté n'est plus mesuré. Ses pages ne portent pas la configuration du traceur
  (ni page vue, ni événement), et le navigateur retient `umami.disabled` pour rester exclu après la déconnexion.
  Le traceur n'est plus chargé du tout quand `umami.disabled` est posé.
- **Pratique** : la liste se découpe en pages de 20 exercices (`/pratique?page=2`, `/en/practice?page=2`), avec des
  liens précédent, numéros et suivant qui gardent les filtres et le tri, et le rang affiché (« 21 à 40 »). Une page
  après la dernière renvoie une 404. Les pages 2 et suivantes sont leur propre canonical, en `noindex, follow`.

### Modifié

- **Aperçu** : une page qui répond en JSON (`application/json`, `application/*+json`) s'affiche indentée et colorée,
  case « Impression élégante » cochée par défaut pour revenir au texte brut. Le `fetch()` du code de la page reçoit
  toujours la réponse telle quelle.

### Corrigé

- **SEO** : une liste de Pratique filtrée par notion (`notions[]=`), par recherche ou triée par titre restait
  indexable (la règle attendait `notion`) ; elle passe en `noindex, follow` comme le filtre par framework.

## 3.37.0 — 2026-11-16

### Ajouté

- **Pratique en PHP sans framework** : environnement `php-8-pratique` (le projet de `php-8`, plus PHPUnit ; tests cachés
  dans `tests/Pratique/`). Un exercice PHP peut annoncer sa version (`version: '8.6'`) : elle se vérifie contre la clé
  `php` de l'environnement, et les exercices parus d'une même version font leur page de nouveautés
  (`/pratique/nouveautes/php-8-6`), comme pour Symfony et Laravel. Les exercices PHP 8.6 ne passeront qu'une fois le
  playground (php-wasm) et l'image du serveur (FrankenPHP) en PHP 8.6.
- **Complétion** : l'éditeur propose les classes de l'extension URI (`Uri\WhatWg\UrlBuilder`…) et, dans un index
  construit avec PHP 8.6, ses nouveautés (`Time\Duration`, `SortDirection`, `StreamException`…).

### Modifié

- **Environnements Symfony 8.2 en développement** (`symfony-8-2-dev`, `symfony-8-2-doctrine-dev`) : passage à
  Symfony 8.2.0-BETA1, ajout de Messenger (chaînes de messages, stamps propagés) et de `phpdocumentor/type-resolver`
  (le Serializer lit les génériques `@template` des PHPDoc). Côté Doctrine, la contrainte `#[EntityExists]` a son
  validateur déclaré, en attendant que DoctrineBundle le fasse, et la route de connexion OIDC propre à cet
  environnement disparaît : il reprend celle de sa base, que BETA1 avait cassée.
- **Index de complétion** : les événements de formulaire, `EntryTypeProviderInterface`, `#[EntityExists]` et
  `ExpressionLanguage` (avec `ConstantFunctionProvider`) sont proposés à l'éditeur, pour les nouveaux exercices de
  Pratique sur Symfony 8.2.

### Corrigé

- **content:check** : un exercice de Pratique annoncé pour Symfony 8.2 était refusé sur un environnement en
  8.2.0-BETA1, la bêta passant pour antérieure à 8.2. Une préversion (alpha, bêta, RC) compte désormais comme la
  version qu'elle prépare.

## 3.36.2 — 2026-11-13

### Modifié

- **Umami 3.5.0** (au lieu de 3.4.0) : Umami exige désormais `APP_SECRET`. Les fichiers Compose lui donnent la valeur
  qu'il prenait avant à sa place (son adresse de base) : connexions au tableau de bord, identifiants de visite et
  double authentification restent valides, rien à ajouter au `.env`. La montée migre sa base (tables du suivi des
  erreurs du navigateur, que le site n'active pas) : sauvegarder la base `umami` avant, puis
  `docker compose up -d umami`.

## 3.36.1 — 2026-11-09

### Modifié

- **Atelier COBOL** : un lien de défi (`#defi=01`) ouvre le défi tout de suite pour un visiteur qui n'a pas encore de
  programme à lui, sans bandeau ni exemple par défaut (#424).

## 3.36.0 — 2026-11-09

### Ajouté

- **Atelier COBOL** (`/atelier-cobol`, et `/atelier-cobol/terminal` en terminal 3270) : un générateur de batchs COBOL
  à l'ancienne, inspiré des générateurs des années 1990. On décrit rubriques, enregistrement, état (filtres, ruptures,
  totaux) et traitements en langage structuré, avec fichiers en sortie et base façon DB2 (opérateur `SQL` et codes
  d'accès R, W, RW, D, P, RN, CL ; SQLite en JavaScript pur, sql.js). Le source COBOL est généré puis exécuté dans le
  navigateur par un interpréteur, dont les sorties sont comparées à celles de GnuCOBOL (`playground/tests/cobol.test.ts`).
  **Partage par lien** : le programme voyage dans l'adresse après le `#` (rien n'est envoyé ni gardé sur le serveur),
  et celui qui ouvre le lien choisit de le charger ou de garder le sien. En français seulement.
  Au plus près du batch de VisualAge Pacbase (manuel IBM) : **appel des fichiers** façon `-CD` (utilisation C, P, M, R,
  argument, niveaux de rupture et de synchronisation, zones `dd00-`, `1-dd00-`, `dd-PEn`, `dd-DEn`, `dd-CFn`),
  fonctions générées F01, F05, F10, F20, F24, F70, F73, F76, F8E, F90 et F9099 enchaînées par GO TO, sous-fonctions
  `FffSS` / `FffSS-FN`, et **mise à jour** d'un fichier principal par des mouvements (création, modification,
  annulation, fichier résultat, compte rendu des mouvements rejetés). Les programmes et liens d'avant sont repris.
  **Défis** : un lien `/atelier-cobol#defi=01` charge un programme à écrire et la SYSOUT attendue (celle d'une
  solution de référence passée par GnuCOBOL) ; chaque exécution est comparée ligne à ligne, et un défi réussi s'envoie
  par le formulaire de contact, prérempli avec le lien du programme (`/contact?defi=01&programme=…`, repris seulement
  s'il mène à l'atelier du site). Rien n'est mesuré.

## 3.35.0 — 2026-11-06

### Corrigé

- **Titre de la page auteur** : trop long avec la marque, il garde le nom et le métier (« Arnaud Pointet, Développeur
  Symfony freelance à Bordeaux ») au lieu de tomber sur le nom seul (audit Ahrefs, « Title too short »).

### Ajouté

- **Clé IndexNow aussi à la racine** (`/<clé>.txt`, l'adresse par défaut du protocole) : un outil qui soumet sans
  `keyLocation`, comme le bouton IndexNow d'Ahrefs, peut la vérifier. `/indexnow.txt` reste servie.

## 3.34.0 — 2026-11-06

### Ajouté

- **Exercices à étapes** (`steps:` dans `exercise.yaml`), pour avancer au rythme du TDD : rouge, vert, refacto. Chaque
  étape a sa consigne (`steps/<id>/instructions.md`), ses fichiers modifiables, ses objectifs et sa solution
  (`steps/<id>/solution/`) ; l'apprenant garde son code d'une étape à l'autre. Le playground montre la frise des
  étapes, verrouille les tests au vert et au refacto (le code au rouge) et propose « Étape suivante » quand l'étape est
  réussie ; la réussite de l'exercice vient à la dernière. Une étape rouge se valide quand un test de l'apprenant
  échoue sur son code (`own-tests: fail`, avec le message de PHPUnit) **et** passe sur le code attendu, celui de l'étape
  verte suivante (`own-tests: reference`). La progression retient l'étape (`exercise_progress.step`, migration), « Voir
  la solution » donne celle de l'étape en cours, la vérification d'une réussite rejoue les objectifs de la dernière
  étape, et `content:check` vérifie les étapes une à une. Voir « Exercices à étapes » dans le README.
- **Environnement `php-8-tdd`** pour le parcours « Apprendre le TDD en PHP » : `php-8` avec PHPUnit, le code dans
  `src/` (`App\`), les tests dans `tests/` (`App\Tests\`).

### Sécurité

- **FrankenPHP 1.13.5** (image `dunglas/frankenphp:1.13.5-php8.5`, Caddy 2.11.9) : 17 failles corrigées. Celles qui
  touchent la configuration du moteur (`php_server` + mode worker) : destructeurs d'une requête exécutés pendant la
  réponse du client suivant en mode worker, cookies de session compris (GHSA-8qcf-v46r-g2mc) ; `request_body_timeout`
  sans effet, un client lent par thread bloquait tout PHP (GHSA-j45x-h238-h4xx) ; en-tête `host` en HTTP/2 qui
  remplaçait `HTTP_HOST` routé par Caddy (GHSA-2725-rh2w-9j9w) ; redirection ouverte sur la barre oblique finale de
  `php_server` (GHSA-jvmv-5538-pqpg) ; plantages à distance (`die(-1)`, dépassement de `max_input_vars` :
  GHSA-q6vv-3p75-53wr, GHSA-5359-vg53-5464). La faille la plus grave, un fichier non PHP téléversé exécuté comme PHP
  (GHSA-j99q-3wr8-xj43), ne touche pas le moteur : rien n'est jamais écrit sous `platform/public`. Changements de
  comportement sans effet ici : 404 pour un script introuvable, 413 pour un corps trop gros, `error_get_last()`
  conservé entre deux requêtes d'un worker.
- **Symfony 8.1.11** : corrige les failles publiées le 04/11 (`composer audit` bloquait la CI), dont
  http-foundation, security-http (connexion programmatique qui sautait `checkPostAuth()`), serializer (fichier du
  serveur lu par `UploadedFile` ou une URI `data:`), validator (contrainte `Ip` contournable en IPv6) et yaml (temps
  d'analyse exponentiel).

### Corrigé

- **La page des offres (/formations, /en/training) et la page auteur (/auteurs/…) s'indexent** : elles manquaient à la
  liste blanche de `SearchIndexing` et partaient en `noindex` (sans canonical ni Open Graph), alors que le sitemap les
  annonçait.
- **Sans compte, « Acheter » et « Créer ma classe gratuite » mènent droit à la connexion** (`/connexion?suite=…`, qui
  ramène à la page demandée) au lieu d'une adresse qui y redirige en 302 : les robots ne voient plus de liens vers des
  redirections.
- **Descriptions plus complètes** (audit Ahrefs, « Meta description too short ») : une description courte prend le
  premier complément qui tient dans les 155 caractères, du plus parlant au plus court, au lieu d'y renoncer. Les
  sommaires de chapitre à description écrite ont maintenant le leur, et un exercice dont la consigne s'ouvre sur une
  phrase qui annonce une liste (« Depuis : ») garde le premier élément de cette liste.
- **Titre du blog** : « Le blog : Symfony, Laravel et PHP en pratique », au lieu de « Le blog » seul (et en anglais).
- **L'adresse du serveur MCP (/mcp) ouverte dans un navigateur** redirige (301) vers la page d'installation
  (/en/playground/ai ou /bac-a-sable/ia selon la langue) : les annuaires MCP y renvoient. Un client MCP (POST, ou GET
  en `text/event-stream`) n'est pas concerné.

## 3.33.0 — 2026-11-04

### Ajouté

- **Tableau de bord d'Umami réservé à quelques adresses** : `ANALYTICS_ALLOWED_IPS` (plages séparées par des espaces)
  restreint le nom d'hôte `ANALYTICS_SERVER_NAME` ; les autres visiteurs reçoivent une 403, sans voir la page de
  connexion. Vide : aucune restriction, comme avant. Derrière le proxy commun, c'est l'adresse du visiteur qui est
  vérifiée.

## 3.32.0 — 2026-11-03

### Ajouté

- **Page des offres** (`/formations`, `/en/training`) : ce que la personne du thème vend de son temps, formations en
  entreprise et audits, prix affichés. En-tête avec un extrait de code et ses tests, chiffres clés, offres en cartes
  (une ancre chacune, `#audit-acces`), ce qui les distingue, un exemple de programme et de constat d'audit, le déroulé,
  les questions fréquentes et un dernier appel ; chaque bouton mène au rendez-vous (`offers.booking`, sinon
  `person.booking`, sinon la page de contact). Nouvelle clé facultative `offers` de `theme.yaml`, traduite en entier
  sous `locales.<langue>.offers` ; sans elle, pas de page (404). Données structurées : un `Service` par offre, avec son
  `Offer` quand `amount` donne le prix en chiffres, rendu par la personne du thème, et la FAQ en `FAQPage`. La page
  entre dans le plan du site. Les classes `offers-*` du gabarit servent d'accroches aux thèmes.

## 3.31.1 — 2026-11-03

### Modifié

- **Signature des articles** : le nom de l'auteur, sous le titre, mène à sa page (`/auteurs/<nom>`), et c'est bien
  l'auteur de l'article (clé `author`), plus toujours la personne du thème.

## 3.31.0 — 2026-11-03

### Ajouté

- **Page auteur en vitrine** (`/auteurs/<nom>`) : pastille de disponibilité, métier et ville sous le nom, bouton
  principal (le premier profil) et prise de rendez-vous, chiffres clés, expertises en étiquettes, services en cartes,
  parcours, mentions (« Ils en parlent »), avis de clients, et un dernier appel avant le pied de page. Nouvelles clés
  facultatives de `person` (et des `authors`) : `location`, `availability`, `booking`, `cta`, `expertise`, `skills`,
  `stats`, `services`, `press`, `testimonials`, traduisibles sous `locales.<langue>.person` (sauf `booking`). Les
  données structurées de la page ajoutent `knowsAbout` et la ville (`address`), le titre de la page le métier et la ville.
  Les classes `author-*` du gabarit servent d'accroches aux thèmes.
- **Page d'exercice en clair ou en sombre, selon le système** (éditeurs de l'atelier compris) : palette claire neutre
  du moteur, Monaco en `vs` ou `vs-dark`, bascule à chaud. Les blocs de code, la sortie des tests et la console restent
  sombres. Un thème habille le clair avec la clé `editor_light:` (mêmes clés que `editor:`) ; un thème qui n'a que
  `editor:` garde ses pages sombres (`data-editor-scheme="dark"`).
- **Télécharger le projet** : un bouton ⤓ dans l'explorateur de l'éditeur (exercices et bac à sable) télécharge le
  projet en .zip, tel que l'explorateur le montre (sans vendor/ ni caches, sans les tests cachés), avec les dernières
  frappes.

### Modifié

- **Explorateur** : les `.gitkeep` ne s'affichent plus ; leur dossier reste visible.
- **composer.json en lecture seule** : le message de l'éditeur explique pourquoi (dépendances préinstallées dans le
  navigateur, pas d'accès à Packagist) et renvoie au téléchargement du projet. Avec un catalogue de paquets (PHP sans
  framework), il indique `composer require` dans la console et, au bac à sable, le bouton 📦.
- **Bouton 📦 du bac à sable PHP** : cocher ou décocher un paquet met aussi à jour composer.json et composer.lock (comme
  `composer require`/`remove`), de même pour les paquets d'un lien partagé au démarrage : le projet téléchargé les
  retrouve avec un `composer install`.

## 3.30.0 — 2026-11-03

### Modifié

- **Mesure d'audience sans les robots** : le traceur d'Umami n'est chargé qu'au premier geste du visiteur (souris,
  toucher, molette, clavier). Un robot qui fait tourner un vrai Chrome sans `navigator.webdriver` (Chrome Linux
  1920x1080 en-US : 163 visites en 5 jours, toutes d'une page sans aucun événement) n'est plus compté. Les événements
  mesurés avant ce geste (`exercice-ouvert`, `compte-cree`…) attendent le traceur. Rien de plus n'est collecté ; un
  visiteur qui repart sans rien toucher n'est plus compté.

## 3.29.0 — 2026-11-03

### Ajouté

- **Liens courts du bac à sable** (`/bac-a-sable/s/<id>`, `/en/playground/s/<id>`, 8 caractères au lieu de ~1600) :
  la boîte de partage propose une case « Lien court », cochée par défaut, avec une info-bulle qui dit que le code est
  alors gardé sur le serveur (table `scratch_share`, migration). Durée au choix : sans limite (par défaut), 1 an,
  6 mois ou 1 mois ; un lien expiré répond 410 et le planificateur (`scheduler_scratch`, à ajouter au worker des
  instances qui ont leur propre `compose.yaml`) l'efface dans l'heure. Le navigateur qui a créé un lien en garde la clé
  et peut le supprimer (« Vos liens courts »). Décochée, la case redonne le lien long d'avant : rien n'est stocké. Le
  lien court redirige vers le lien long (`X-Robots-Tag: noindex`), les anciens liens marchent toujours, `read_sandbox`
  (MCP) relit aussi les liens courts. Limite : 30 liens par heure et par adresse IP (`scratch_share`).
- **Paquets Composer dans le bac à sable Symfony**, avec leurs recettes Flex : form, validator, security-bundle,
  serializer, messenger, mailer, workflow, translation, uid, expression-language, rate-limiter, object-mapper,
  ux-twig-component, doctrine-fixtures-bundle, zenstruck/foundry, knp-paginator-bundle (`symfony-8-doctrine/paquets.json`).
  Ils se résolvent contre le `composer.lock` de l'environnement (aucune version déjà installée ne bouge). Les recettes
  sont lues à l'empaquetage sur les dépôts de Flex (`environments/bin/recettes-flex.php`, même choix de version que
  Flex) ; le navigateur les applique comme Flex (bundle dans `config/bundles.php`, fichiers de `config/` et `src/` s'ils
  n'existent pas, bloc du `.env`), vide le cache du conteneur et montre dans la console le `composer require`
  équivalent. Décocher défait la recette, sans supprimer un fichier modifié. Le lien partagé et le serveur MCP
  (`create_sandbox`) acceptent ces paquets.

### Modifié

- **PHP 8.5 dans le navigateur** (`@php-wasm/web-8-5`), la version du serveur et du vérificateur : un exercice qui
  emploie une nouveauté de 8.5 (`|>` par exemple) ne passe plus côté serveur pour planter dans le navigateur. Les
  environnements du moteur déclarent `php: '8.5'` ; PHP 8.4 n'est plus embarqué, et un environnement de pack qui
  demande encore 8.4 tourne en 8.5. Les textes du bac à sable, de la FAQ et du serveur MCP disent 8.5.

### Sécurité

- **Réseaux Docker cloisonnés** (`deploy/compose.yaml`) : plus de réseau commun à tous les services. La base est sur
  `base` (avec l'application, le worker et Umami), Meilisearch sur `recherche` (application et worker), tous deux
  internes, donc sans Internet ; l'application et le worker sortent par `sortie`, Umami a son propre réseau pour le
  port du tunnel SSH. Umami ne joint plus Meilisearch, Meilisearch ne joint plus la base. En préproduction, Mailpit
  n'est plus que sur `courrier` (interne) et `front`. Au déploiement, tous les conteneurs sont recréés une fois ;
  supprimer ensuite l'ancien réseau `…_default` (voir `deploy/README.md`).
- **Utilisateur PostgreSQL dédié à Umami** : Umami ne se connecte plus avec l'utilisateur du site (`formation`), qui
  ouvrait toute la base (comptes, achats) à une faille d'Umami. `umami-base` crée l'utilisateur `umami`, lui donne la
  base `umami` et ses tables, et ferme la base du site aux autres utilisateurs. **Nouvelle variable obligatoire**
  `UMAMI_DB_PASSWORD` dans le `.env` de chaque instance, à poser avant le déploiement (`deploy/README.md`, section 8).

## 3.28.1 — 2026-11-02

### Modifié

- **Encart « Écrit par »** : photo de 80 px alignée en haut, présentation en plus petit et en gris, et « Me contacter »
  en bouton principal (aussi sur la page auteur).

### Corrigé

- **Complétion du parcours IA** : l'index de complétion de `symfony-8-ia` connaît Symfony AI (agent, messages, exceptions,
  outils, store), les attributs MCP, les exceptions du client HTTP, `LoggerInterface` et `Uuid`. `content:check` refusait
  13 exercices sur 36 du pack le-comptoir, dont l'éditeur n'aurait pas proposé les imports.

## 3.28.0 — 2026-11-02

### Ajouté

- **Appels aux API d'IA depuis le navigateur** (parcours IA) : un environnement qui déclare `network:` (`anthropic`,
  `gemini`, `mistral`, `openai`) démarre un worker PHP dont les requêtes HTTPS deviennent des `fetch()` du navigateur,
  vers ces API seulement (CSP du worker dans `docker/Caddyfile`, liste vérifiée à chaque appel). Bouton « Clé API » : la
  clé de l'apprenant reste dans l'onglet et n'atteint que l'aperçu et la console (variable d'environnement), jamais
  les tests, les fichiers, les liens partagés ni le mentor. Le bac à sable n'a jamais le réseau. Méthode facultative
  `setSecrets()` dans le contrat des runtimes.

- **Un parcours sur chaque article** : dans la colonne collante (écran large) ou en fin d'article (téléphone), l'encart « Aller plus loin » propose le
  parcours nommé par la nouvelle clé `course:` de l'article, ou à défaut celui du framework de son exercice de
  Pratique. Le parcours doit exister (`content:check`) ; il n'apparaît que s'il est visible et traduit dans la langue
  de la page. Clics comptés dans Umami (`article-parcours`).
- **Les auteurs** : la personne du thème accepte `bio`, `about` (Markdown), `links` (`malt`, `linkedin`, `github`,
  `site`, en https) et `portrait` (image de `assets/`) ; `authors:` déclare d'autres auteurs par identifiant, et un
  article nomme le sien (`author:`). Sous chaque article, l'encart « Écrit par » (présentation, profils, contact) ;
  pour chaque auteur présenté, une page `/auteurs/<identifiant>` (`/en/authors/…`) avec ses articles, une
  `ProfilePage` et le sitemap. Les profils passent dans les données structurées (`sameAs`). Clics comptés dans Umami
  (`article-auteur`, `auteur-lien`).
- **Sommaire des articles** : chaque intertitre reçoit une ancre, et un article d'au moins trois intertitres affiche
  son sommaire en tête.
- **Copier un bloc de code** d'un article en un clic (événement Umami `code-copie`).
- **Partager un chapitre terminé** : la réussite du dernier exercice d'un chapitre de parcours propose de l'annoncer
  (LinkedIn, X, Bluesky, lien), avec un lien vers la page publique du parcours (`utm_campaign=chapitre`). Rien pour un
  parcours en préparation.
- **« Essayer ce code »** : un bloc de code d'article annoncé `sandbox=php` (ou `symfony`, `laravel`, avec un fichier
  facultatif : `sandbox=symfony:src/Controller/MenuController.php`) est suivi d'un lien qui l'ouvre dans le bac à
  sable, le code dans l'adresse. Vérifié par `content:check` ; clics comptés dans Umami (`article-essayer`).
- **Intégrer un exercice de Pratique sur un autre site** : la boîte « Partager » du playground donne un code à coller
  (une carte en iframe, `/integrer/pratique/<id>`, puis un lien vers l'exercice). La carte est la seule page que tout
  site peut encadrer (`frame-ancestors *`, `noindex`) ; ses liens ouvrent l'exercice dans un nouvel onglet
  (`utm_source=integration`). Umami : `integration-copiee`, `integration-ouverte`.
- **Sur un téléphone, reprendre sur ordinateur** : à l'ouverture d'un exercice, une boîte propose de s'envoyer le
  lien (email, partage du téléphone, copie, `utm_source=rappel`) ou de continuer ici, choix retenu. Umami :
  `mobile-ordinateur` (`choix`).

### Modifié

- **Bac à sable Symfony avec Doctrine** : il tourne sur l'environnement `symfony-8-doctrine` (Doctrine ORM, migrations,
  MakerBundle, base SQLite) au lieu de `symfony-8`. On peut y créer une entité (`make:entity`), ses tables
  (`doctrine:schema:update --force`) et partager par un lien un exemple qui touche la base, comme ceux des articles du
  blog. Les migrations (`migrations/*.php`) sont modifiables. L'archive à télécharger est plus lourde.
- **Données structurées** (schema.org), d'après le test des résultats enrichis de Google :
  - le bac à sable se décrit en `WebPage` et non plus en `WebApplication` : Google exige une note ou des avis sur une
    application, et leur absence rendait ces pages « non valides » dans la Search Console ;
  - le `Course` d'un parcours annonce le certificat délivré (`educationalCredentialAwarded`), son formateur quand le
    thème déclare une personne (`instructor`) et sa langue avec la région (`fr-FR`) ;
  - le catalogue liste ses cours en forme « page de synthèse » (position et adresse de chaque parcours) ;
  - le sommaire d'un chapitre est une `LearningResource` rattachée au cours, comme ses exercices ;
  - les dates des articles et des exercices de Pratique portent l'heure et le fuseau.
- Environnement `symfony-8-2-dev` : ajout de `symfony/expression-language`, pour les fonctions de sécurité
  (`is_granted()`, `current_user()`…) dans les contraintes `When` et `Expression` du Validator.

## 3.27.0 — 2026-11-01

### Ajouté

- **Recherche du site** (`/recherche`, `/en/search`) : exercices de Pratique parus, articles, notions, parcours, leurs
  chapitres et leurs exercices, dans la langue de la page, avec les mots trouvés mis en valeur et un onglet par type.
  Elle s'appuie sur Meilisearch (service `recherche` des `compose.yaml`, `MEILISEARCH_URL`, `MEILISEARCH_KEY`) : le
  worker y envoie le contenu publié toutes les dix minutes (`scheduler_search`), ou tout de suite avec
  `app:recherche:indexer`. Les indices et solutions n'y entrent pas. Sans `MEILISEARCH_URL`, rien ne change. Les thèmes
  affichent un champ dans l'en-tête avec `search_enabled()` ; celui du moteur le fait. Les pages de résultats ne
  s'indexent pas (`Disallow` dans robots.txt). Un clic sur un résultat est compté par Umami (`recherche-resultat`).
- **« Ça pourrait vous intéresser »** : les contenus proches d'un article ou d'un exercice de Pratique, d'après la même
  recherche (ses notions et son titre ; exercices, articles, notions, parcours). Sur un article, une colonne qui reste
  en vue sur un écran large et trois liens sous le titre sur un téléphone ; dans le playground, en tête de « Pour aller
  plus loin » ; dans la page publique de l'exercice, pour les moteurs de recherche. Gardés une heure ; sans
  Meilisearch, rien ne s'affiche et la page ne change pas. Un clic est compté par Umami (`contenu-lie`).

## 3.26.0 — 2026-10-31

### Ajouté

- **Environnement `php-8-gazette-en`** pour la traduction anglaise du parcours « Apprendre PHP 8 » : le socle des
  tests de la Gazette (`Tests\GazetteTestCase`, `Tests\Page`) avec ses messages et commentaires en anglais, mêmes noms
  de méthodes, site servi sous `/preview` au lieu de `/apercu`.

## 3.25.0 — 2026-10-31

### Ajouté

- **Mesure de l'inscription** : un événement Umami `compte-cree`, envoyé par la page où l'inscription redirige
  (flash `mesure`, lu par `_head.html.twig` en `<meta name="mesure-evenement">`, envoyé par `playground/src/mesure.ts`
  une fois le traceur chargé). Il ne porte rien sur la personne.

### Ajouté

- **Le titre de la page dans l'aperçu** : le `<title>` de la page affichée apparaît au-dessus de la barre d'adresse
  de l'aperçu, et suit ses changements (Nuxt, `useHead`). Une iframe ne le montre nulle part : un apprenant qui
  modifiait son `<title>` ne voyait pas le résultat.

## 3.24.0 — 2026-10-30

### Ajouté

- **Les parcours pour l'en-tête d'un thème** : la fonction Twig `header_tracks()` donne les parcours ouverts au
  visiteur (`tracks`) et ceux en préparation (`upcoming`, annoncés sans lien), dans la langue de la page. Le thème
  forelse s'en sert pour son menu « Parcours ». `current_route` est désormais documentée parmi les variables de
  `_header`.

## 3.23.0 — 2026-10-29

### Ajouté

- **Composer dans la console du projet sans framework** (exercices comme bac à sable) : `composer dump-autoload` relit
  `composer.json` (psr-4, psr-0, classmap, files, `-o` avec les avertissements PSR-4 de Composer) et réécrit
  `vendor/autoload.php` ; `composer require` pose un paquet du catalogue et met à jour `composer.json` et
  `composer.lock`, `composer remove` le retire. Un petit Composer sans réseau,
  `environments/php-8/.forelse/composer.php`, sert le navigateur comme le vérificateur : avant PHPUnit, celui-ci pose
  les paquets demandés par `composer.json` depuis le catalogue et régénère l'autoload. Le catalogue gagne
  `nikic/fast-route`, et le payload d'un exercice donne son adresse (`environment.packagesUrl`).
- **Environnement `php-8-gazette`** pour le parcours « Apprendre PHP 8 » (pack la-gazette) : `php-8` avec PHPUnit et
  DomCrawler en `require-dev`, et un socle de tests (`Tests\GazetteTestCase`) qui exécute `public/index.php` comme une
  requête, sous le préfixe `/apercu` de l'aperçu, et lit la page par sélecteurs CSS avec son code HTTP.
- **Présentation d'un parcours** (`<parcours>/about.md`, facultative, traduite dans `i18n/<langue>/about.md`) : un texte
  en Markdown sous la liste des chapitres de la page du parcours (ce qu'on y apprend, pour qui, les prérequis). Les
  titres d'histoire des chapitres ne disent pas le sujet aux moteurs de recherche ; ce texte, si.
- La `description` d'un chapitre s'affiche aussi sous son titre sur la carte du parcours (chapitre replié compris) et
  dans les données structurées du cours (`syllabusSections`).

### Corrigé

- Le `vendor/autoload.php` écrit par le petit Composer se charge une seule fois : requis une seconde fois, il rend le
  chargeur déjà enregistré au lieu d'en ajouter un. Avec deux chargeurs, un fichier déplacé sans changer d'espace de
  noms était inclus deux fois et PHP s'arrêtait sur « Cannot redeclare ».

## 3.22.0 — 2026-10-29

### Ajouté

- **Image de chaque article du blog**, dessinée par le moteur comme celles de la Pratique (« Blog · Sécurité », le
  titre, le site), sur `/blog/<slug>/image-de-partage` (`/en/blog/<slug>/share-image`) : aperçu sur les réseaux
  (`og:image`), image du `BlogPosting`, et vignette du flux RSS (`enclosure`, `media:content`). Les articles n'ont
  rien à fournir.
- **Sujets des articles dans le flux RSS** (`<category>`) : dev.to en fait les tags des articles qu'il importe.
- **Bac à sable PHP** (`/bac-a-sable/php`, `/en/playground/php`) : un projet PHP 8.4 sans framework, à côté de Symfony et
  Laravel. `public/index.php` route les requêtes, les classes de `src/` sont chargées par Composer, les vues sont des
  fichiers PHP. Nouveau profil de framework `php` et environnement `php-8` (aucune dépendance) ; sa console lance un
  script comme un terminal (`php bin/bonjour.php Ada`, `$argv` compris, voir `playground/src/runtime/php-cli.php`).
- **Paquets Composer dans le bac à sable PHP** : un bouton « Paquets » ajoute ou retire des paquets d'un catalogue
  préparé sur le serveur (Carbon, ramsey/uuid, Monolog, VarDumper, Console, Validator, Twig, CommonMark, Faker,
  PHPUnit). `require 'vendor/autoload.php'` suffit, et un lien partagé emporte les noms des paquets choisis. Le
  catalogue est `environments/php-8/paquets.json` ; `build-env.sh` l'empaquette avec le nouveau
  `environments/bin/build-paquets.php` (une archive par paquet, dépendances comprises, servie depuis `/envs` : PHP
  n'a toujours pas de réseau). Un lien « Il manque un paquet ? » mène à la page de contact.

### Corrigé

- Sécurité : symfony/mime 8.1.10 (CVE-2026-45070, injection d'en-tête dans les emails par un nom de paramètre MIME).
- Durcissements : `nosniff` et HSTS aussi sur les fichiers servis par Caddy ; un chemin soumis avec un segment `.` ou
  `..` n'est jamais éditable (un joker `*` l'acceptait) ; `SafeRedirect` refuse un saut de ligne final ; le mentor
  n'affiche plus le message brut de l'API du modèle (il part dans les journaux).
- « Rester connecté » révocable, y compris pour un compte sans mot de passe (GitHub, Google, LinkedIn) : le cookie est
  signé aussi par une clé du compte (`user.remember_key`), que le bouton « Oublier tous mes appareils » du compte
  renouvelle. **À la mise à jour, les cookies « Rester connecté » déjà donnés cessent de valoir une fois** : chacun se
  reconnecte. `/admin` et `/atelier` demandent une vraie connexion, pas seulement le cookie.
- Images de partage (Pratique, certificat) : le site écrit dessus vient de `DEFAULT_URI` et non plus de l'en-tête
  `Host`. Sur une instance qui accepte tous les noms d'hôte (`SERVER_NAME=:80`), chaque Host inventé faisait dessiner
  et écrire une nouvelle image.
- Limiteurs de débit : une adresse IPv6 compte pour son bloc /64 (contact, inscription, codes d'invitation, mentor,
  rapports CSP, connexion), sinon changer d'adresse dans son bloc remettait les compteurs à zéro. La connexion passe
  pour cela par son propre limiteur (`App\Security\LoginRateLimiter`, mêmes limites qu'avant). La liste d'attente
  est limitée à 5 inscriptions par heure et par adresse IP.
- Sauvegarde quotidienne : les fichiers sont chiffrés avec age avant l'envoi sur le NAS (`SAUVEGARDE_AGE_DESTINATAIRE`,
  la clé privée reste hors du serveur ; vide, l'envoi se fait en clair avec un avertissement). Copies locales en
  `umask 077`, et l'exemple de configuration recommande un compte réservé sur le partage plutôt que l'accès invité.
- Vérification des réussites : les tests rejoués (donc le code de l'apprenant) tournent sous un second utilisateur,
  `VERIFICATION_RUNNER_UID`, distinct de celui qui lit le rapport et rend le verdict. Le rapport JUnit passe par la
  sortie d'erreur de PHPUnit et non plus par un fichier du projet, et le projet ne s'écrit plus à travers un lien
  symbolique posé par les tests. Instances auto-hébergées : reprendre `VERIFICATION_RUNNER_UID: "65533"` du service
  `verificateur` dans `auto-hebergement/compose.yaml` (sans lui, les tests tournent sous le même utilisateur qu'avant).

## 3.21.1 — 2026-10-28

### Corrigé

- Référencement (rapport de Bing, « description manquante ») : la connexion, l'inscription, le mot de passe oublié
  et le classement ont une meta description, en français et en anglais (elles restent en noindex). robots.txt
  interdit les adresses `?suite=` : le lien « Connexion » de chaque page en créait une par page du site.
- `docker compose exec app php bin/console …` générait des adresses en `http://localhost:8000` (sitemap, IndexNow) :
  les compose de production et d'auto-hébergement posent maintenant `DEFAULT_URI` et `SANDBOX_ORIGIN` (d'après
  `APP_URL` et `SANDBOX_URL`), que seul le script de démarrage de l'image fixait. IndexNow refuse d'envoyer des
  adresses locales, et `app:seo:indexnow` affiche la raison d'un refus (code HTTP et réponse d'IndexNow).
  Le cache du sitemap est séparé par adresse de site : une commande lancée sur localhost ne remplit plus le
  `/sitemap.xml` public d'adresses locales.

## 3.21.0 — 2026-10-28

### Ajouté

- **Sujets des articles** : clé `tags:` dans l'en-tête d'un article (`tags: [Symfony, Sécurité]`). La liste du blog
  propose un filtre par sujet (`/blog?sujet=securite`, suivi mais non indexé ; un sujet inconnu répond 404).

### Modifié

- **Page du blog** redessinée : l'article le plus récent à la une, les autres rangés par mois (jour et mois en
  marge, sujets au-dessus du titre), un encart sur l'auteur (la personne du thème, et un lien vers le contact), le
  flux RSS et le blog dans l'autre langue. L'intro ne présente plus le blog comme parti des exercices. Le point de
  surcharge `blog/_article_card.html.twig` garde sa variable ; son titre passe en `h4`.
- **Ordre des articles du même jour** : une heure dans `published` (`2026-10-28 14:00:00`) les départage, le plus
  tardif devant ; avant, ils se rangeaient par nom de fichier.

## 3.20.1 — 2026-10-28

### Ajouté

- **IndexNow** (Bing, Yandex, Seznam…) : avec `INDEXNOW_KEY` posée, le worker envoie toutes les heures les pages du
  sitemap nouvelles ou modifiées depuis le dernier envoi (`scheduler_indexnow`), et la clé est servie par
  `/indexnow.txt`. Le premier passage envoie tout le sitemap. Les dates envoyées sont gardées dans la base (table
  `cache_items`) ; un envoi refusé repart au passage suivant. `bin/console app:seo:indexnow` envoie tout de suite
  (`--liste` : seulement montrer ce qui partirait). Éteint sans clé ou avec `SEARCH_INDEXING=0`. Mise à jour d'une
  instance auto-hébergée : reprendre la commande du service `worker` de `compose.yaml` (planificateur ajouté).

## 3.20.0 — 2026-10-28

### Ajouté

- **Bac à sable** (`/bac-a-sable`, `/en/playground`) : un projet Symfony 8 ou Laravel 13 vierge dans le navigateur,
  sans compte, sans objectif ni test. « Exécuter » recharge l'aperçu, la console et l'explorateur restent ceux des
  exercices. « Partager » crée un lien qui porte le code modifié, compressé, après `#code=` : le serveur ne le reçoit
  pas et ne stocke rien. Un code arrivé par un lien ne s'exécute qu'après l'accord du visiteur (bandeau sur l'aperçu).
  Le brouillon reste dans le navigateur (`forelse:bac-a-sable:<projet>`). Pages dans le sitemap, en français et en
  anglais, avec leurs données structurées (`WebApplication`, FAQ), et liens dans l'en-tête et le pied de page du thème
  par défaut. Projets de départ : `platform/resources/bac-a-sable/`. Nuxt n'y est pas proposé : son code s'exécute en
  partie sur l'origine de la plateforme.
  Deux volets seulement, le code et l'aperçu : pas de volet des consignes.
  « Nouveau projet » (à la place de « Réinitialiser ») repart du projet de départ ; les cartes de `/bac-a-sable`
  ouvrent un projet vierge (`#nouveau`), le brouillon restant repris en un clic.
- Mesure d'audience : le traceur n'envoie plus le fragment des adresses (`data-exclude-hash`).
- **Classe gratuite** (`/ecoles-et-entreprises/classe-gratuite`) : un formateur crée lui-même sa classe sur des
  exercices de la Pratique, sans devis. Il en devient chef de cohorte, reçoit le lien d'invitation et suit dans `/cohorte`
  un tableau élèves × exercices (réussi, en cours, pas commencé). Ses élèves retrouvent ces exercices en tête de la
  Pratique. Aucun parcours n'est ouvert, ni aux élèves ni au formateur ; trois classes gratuites par compte au plus.
  L'équipe reçoit un email à chaque classe créée (`REGISTRATION_ALERT_EMAIL`). La page des écoles et entreprises
  propose cet essai. Migration : `cohort.free_class` et `cohort.practice_ids`.

## 3.19.0 — 2026-10-27

### Ajouté

- Environnement `symfony-8-2-dev` : paquets Symfony 8.2.x-dev du 25 octobre, avec les composants Lock (`#[Lock]` sur un
  contrôleur), Translation (filtre `trans_html`, `HtmlTranslator`), JsonSchema (`SchemaGeneratorInterface`,
  `#[JsonSchemaConstraint]`, son bundle est activé) et `dragonmantank/cron-expression` (contrainte `Cron`). L'éditeur
  complète leurs classes. Les routes de sécurité passent par `security.route_loader`, l'ancien chargeur
  `security.authenticator.oidc_login.route_loader` ayant disparu de la 8.2 ; `symfony-8-2-doctrine-dev`, qui garde son
  propre `composer.lock`, conserve l'ancien fichier.
- Environnement `laravel-13` : Laravel 13.38 (`PreventStaleDatabaseReads`, `DB::usingWritePdo()`,
  `#[DeleteWhenMissingModels]` sur les mailables, constructeurs `Rule::` pour toutes les règles). L'éditeur complète
  `HasDefaultAttributes`, `PreventStaleDatabaseReads`, `Schedule` et les attributs des commandes.

### Sécurité

- **FrankenPHP 1.13.4** (image `dunglas/frankenphp:1.13.4-php8.5`, toujours PHP 8.5.12) : corrige un plantage du
  processus entier provoqué à distance par un client en mode worker (GHSA-5f4m-ff4w-g458, gravité haute, 1.13.2 touché),
  des fuites de données d'une requête à la suivante en mode worker (variables d'environnement par requête, en-têtes de
  réponse amont : GHSA-8386-64gm-3m8q, GHSA-pmvg-8483-mw84), deux use-after-free (GHSA-rgpj-f2qx-xwhf,
  GHSA-cm3q-jw2q-9rh5) et la faille de la bibliothèque Brotli embarquée dans l'image (Node2Shell, CVE-2026-111497).

## 3.18.2 — 2026-10-24

### Ajouté

- Environnement `symfony-8-easyadmin` : Symfony 8.1, Doctrine ORM (SQLite) et EasyAdmin 5.8, avec sa variante anglaise
  `symfony-8-easyadmin-en`, pour les exercices de Pratique sur EasyAdmin et le futur parcours. Les fichiers publics
  d'EasyAdmin sont servis depuis `public/bundles/easyadmin`, et l'archive ne garde que le français et l'anglais des
  données de `symfony/intl`.
- Clé `extensions:` dans `environment.yaml` : le PHP du navigateur charge intl (extension et données ICU, environ 13,5 Mo
  compressés) pour les seuls environnements qui la demandent. EasyAdmin en a besoin pour ses champs de date, de nombre et
  de montant. L'éditeur complète aussi les classes d'EasyAdmin.

### Corrigé

- Le PHP du navigateur suit le fuseau horaire de l'apprenant : il tournait en UTC, si bien que `date()` affichait dans
  l'aperçu une heure décalée (09:06 au lieu de 11:06 à Paris).

### Sécurité

- happy-dom passe de 20.14.5 à 21.0.4 (simulateur Nuxt et playground) : l'avis GHSA-834v-8h66-3h79 (alias d'import non
  assaini, exécution de code) touche les versions 17.0.0 à 21.0.3 et faisait échouer `npm audit` en CI.

## 3.18.1 — 2026-10-22

### Modifié

- **La plateforme demande PHP 8.5** (`composer.json`) et emploie ses nouveautés : opérateur `|>`,
  `array_first()`/`array_last()`, extension URI (lecture WHATWG des origines de la CSP et du bac à sable, où un port
  par défaut écrit en clair, `https://…:443`, ne fait plus rater la comparaison), `#[\NoDiscard]`, `IntlListFormatter`
  (la liste des frameworks des titres suit la ponctuation de chaque langue).

## 3.18.0 — 2026-10-21

### Ajouté

- **Conseil dans le navigateur intégré des applications** (LinkedIn, Facebook, Instagram, webviews Android et iOS) :
  un bandeau sous la barre du haut invite à ouvrir la page dans le vrai navigateur. Le playground y démarre en 30 s et
  plus (contre quelques secondes ailleurs), et des visiteurs venus d'un post repartaient avant la fin.

### Modifié

- **PHP 8.5 côté serveur** : l'image part de `dunglas/frankenphp:1.13.2-php8.5`, épinglée (Dependabot propose les
  suivantes). FrankenPHP 1.13.2 embarque PHP 8.5.12, qui corrige PHP2Shell (CVE-2026-109618 et CVE-2026-109619, exécution
  de code à distance sans authentification), ainsi que des failles de FrankenPHP lui-même (GHSA-fq24-r53r-xcx3,
  GHSA-ccgp-ch9h-533f, GHSA-4gfw-9v29-gp9h). Les environnements d'exercice ne changent pas : le playground exécute
  toujours PHP 8.4 dans le navigateur.

## 3.17.0 — 2026-10-18

### Ajouté

- **Onglet « Base » dans le playground** : à côté de l'aperçu, de la console et des requêtes, il montre les bases SQLite
  que l'application a créées dans le projet (`var/`, `database/`), table par table, lues sans passer par
  l'application. Une valeur qui n'est pas du texte (colonne chiffrée, BLOB) s'affiche par sa taille et le début de ses
  octets en hexadécimal. L'onglet n'apparaît qu'une fois une base créée, et se relit après chaque requête ou commande
  tant qu'il est ouvert. Le contrat des runtimes gagne la méthode facultative `inspectDatabase()` ; seul le runtime PHP
  la sert (option `database` de `WorkerRuntime`).

## 3.16.1 — 2026-10-18

### Corrigé
- Environnement `symfony-8-2-doctrine-dev` : symfony/form remis au niveau de framework-bundle. Sans le mode debug,
  donc dans le navigateur, le conteneur ne se compilait plus (service `form.type_guesser.type_info.cache_warmer`
  abstrait), et les exercices de cet environnement ne démarraient pas.

## 3.16.0 — 2026-10-18

### Ajouté

- Environnement `symfony-8-2-doctrine-dev` : `symfony-8-2-dev`, plus Doctrine ORM (SQLite) et le composant KeyManagement
  (8.2.x-dev), pour les exercices de Pratique sur les colonnes chiffrées (`#[Encrypted]`) et les index aveugles
  (`#[BlindIndexed]`). Le KMS est local (OpenSSL), car le PHP du navigateur n'a pas l'extension sodium, et sa clé
  maîtresse, publique, est dans le `.env`. `symfony-8-2-dev` ne change pas.

### Modifié

- **Les robots ne sont plus comptés dans la mesure d'audience** : un navigateur piloté par un robot
  (`navigator.webdriver`) ne charge plus le traceur d'Umami. Les robots qui ouvrent un lien juste après sa publication
  sur LinkedIn faisaient des visites et des démarrages de playground ratés qu'aucun visiteur n'a vécus. Le traceur est
  désormais posé par l'entrée Vite `mesure`, configurée par `<meta name="mesure-audience">` dans `_head.html.twig`.

## 3.15.0 — 2026-10-16

### Ajouté

- **Les articles invitent à faire leur exercice** : la clé `practice:` d'un article nomme l'exercice de Pratique dont
  il part. La page y invite sous le titre et dans un encart en fin d'article ; sans la clé, l'encart mène à la
  Pratique. Les lecteurs venus d'un autre site lisaient l'article puis repartaient. Un moteur antérieur refuse la clé :
  mettre à jour le moteur avant les packs qui l'emploient.

## 3.14.0 — 2026-10-16

### Ajouté

- **Les notions anglaises rangées par thème** : `<pack>/notions/en/themes.yaml`, au même format que
  `notions/themes.yaml` mais avec les libellés anglais des notions, range l'index `/en/concepts` comme l'index
  français. Sans ce fichier, l'index anglais reste une seule liste par framework.
- Environnement `symfony-8-2-dev` : le composant Workflow (8.2.x-dev), qui décrit une machine à états ou un workflow
  dans une classe (`#[AsWorkflow]`, `#[Transition]`, `#[Place]`, `WorkflowTrait`). Les autres paquets ne changent pas.

## 3.13.0 — 2026-10-16

### Ajouté

- **Traduire un exercice de Pratique depuis l'atelier** (`/atelier/pratique/<exercice>/anglais`) : la version anglaise
  s'édite, s'enregistre et se vérifie dans le même éditeur que l'exercice français. Avec une clé d'API, le modèle
  propose la traduction entière (ou la met à jour), empreinte `source` comprise ; rien n'est enregistré avant
  relecture. Une traduction en retard est signalée dans l'éditeur.
- **Les pages légales en anglais** : `/en/legal-notice`, `/en/privacy` et `/en/terms`, traductions des mentions
  légales, de la politique de confidentialité et des CGV. Chacune rappelle que la version française fait foi et y
  renvoie. Les pages fixes traduites (contact compris) annoncent leurs autres langues aux moteurs (`hreflang`), et
  le pied de page propose de changer de langue.
- **Traduire un parcours** (`<parcours>/i18n/en/track.yaml`, fiches de cours dans `i18n/en/chapters/`, et chaque
  exercice dans son `i18n/en/` comme en Pratique) : le moteur charge la version anglaise d'un parcours entièrement
  traduit, et `content:check` vérifie chaque exercice traduit, signale une traduction en retard ou incomplète. Le
  parcours de démo `decouverte` est traduit en exemple.
- **Les parcours en anglais** : `/en/tracks`, et pour un parcours traduit `/en/tracks/<parcours>`, ses sommaires de
  chapitre, ses fiches de cours et ses exercices, joués avec les tests anglais (la réussite garde sa langue pour le
  vérificateur). Le catalogue anglais montre aussi les parcours pas encore traduits, en français ; l'adresse
  anglaise d'un tel parcours renvoie (302) vers sa page française. Les pages traduites s'annoncent aux moteurs
  (`hreflang`) et figurent au sitemap, avec des title et descriptions générés en anglais (ceux saisis dans l'admin
  restent au français).
- **Environnements par langue** : un exercice traduit tourne dans `<environnement>-<langue>` quand il existe.
  `symfony-8-app-en` (messages de Symfony en anglais, outils de test commentés en anglais) et
  `symfony-8-doctrine-en` accueillent les traductions des exercices Symfony, `laravel-13-en`
  (messages de Laravel et Faker en anglais, page d'accueil et fichiers `lang/en/` livrés) celles des exercices Laravel.
  Une traduction peut redéfinir `readonly`, pour ouvrir en lecture seule `lang/en/…` au lieu de `lang/fr/…`.
- **Les notions en anglais** : `/en/concepts` et `/en/concepts/<notion>`, faites du seul contenu traduit (exercices
  de Pratique traduits, parcours entièrement traduits), sous les libellés anglais des exercices et avec des liens vers
  leurs pages anglaises. L'intro d'une notion anglaise s'écrit dans `<pack>/notions/en/<notion>.md`, au même format
  que la française ; sans elle, la page se suit sans s'indexer. Une notion anglaise et la notion française qu'elle
  traduit (à la même place dans les `concepts` de leurs exercices) s'annoncent l'une l'autre (`hreflang`). Les pastilles
  des exercices anglais mènent aux notions anglaises, et le sitemap liste l'index anglais et les notions qui ont une
  intro.
- **L'achat en anglais** : un parcours traduit s'achète depuis sa page anglaise (`/en/tracks/<parcours>/buy`). La
  langue de l'achat est enregistrée (migration `purchase.locale`) : page de paiement Stripe, nom du produit,
  remerciement et email de confirmation en anglais. La renonciation au droit de rétractation est cochée et conservée
  dans le texte anglais.
- **Complétion des fonctions dans l'éditeur** : les fonctions de PHP (`str_contains`, `array_map`, `sprintf`…) et les
  helpers globaux de Laravel (`route`, `view`, `redirect`, `old`…) ou de Symfony (`dump`, `dd`) sont proposés, avec
  l'aide aux paramètres. L'index de complétion de chaque environnement les liste désormais (`functions`).

### Corrigé

- **Import ajouté dans la classe** : dans une classe qui utilise un trait (`use HasFactory;`), compléter `#[Fillable]`
  ou une autre classe ajoutait son `use` sous le trait, dans le corps de la classe. Il va désormais avec les autres imports.

## 3.12.0 — 2026-10-14

### Modifié

- **Le playground s'ouvre sans attendre PHP** : la consigne et le code de l'exercice s'affichent tout de suite, et
  l'apprenant peut lire et modifier son code pendant le premier chargement (une vingtaine de secondes). Seul l'aperçu
  porte l'écran de démarrage, et la barre de statut suit la progression ; le bouton Exécuter s'active quand PHP est
  prêt, et les modifications faites entre-temps lui sont transmises. Le binaire PHP se télécharge en même temps que
  l'archive du projet, et non plus après elle.
- **La mesure dit pourquoi le playground n'a pas démarré** : l'événement `demarrage-echoue` porte la `raison`, la
  première ligne de l'erreur (sans les paramètres des URL, 200 caractères au plus). Un échec chez un visiteur se
  lit dans Umami au lieu de rester une énigme.

## 3.11.0 — 2026-10-14

### Ajouté

- **Classement en anglais** (`/en/leaderboard`) : la page du classement et le choix d'y paraître existent en anglais.
  Les titres des parcours y restent en français, comme les parcours eux-mêmes.
- **Contact en anglais** (`/en/contact`) : la page de contact et son formulaire existent en anglais ; le message arrive
  dans la même boîte, et l'e-mail à l'équipe reste en français.

### Modifié

- **Fichiers du playground précompressés** : l'image contient une variante brotli, zstd et gzip de chaque fichier du
  build (`playground/precompresser.ts`), et Caddy envoie celle que le navigateur accepte. Il ne recompresse plus le
  binaire PHP (≈ 20 Mo) et les données ICU (≈ 30 Mo) à chaque nouveau visiteur, environ une seconde de processeur à
  chaque fois, et le binaire PHP pèse ≈ 5,6 Mo téléchargé (brotli au niveau maximal). La construction de
  l'image prend environ deux minutes et demie de plus.

## 3.10.0 — 2026-10-14

### Ajouté

- **Mutants traduits** : la traduction d'un exercice (`i18n/en/exercise.yaml`) déclare ses propres `mutants`, avec
  les mêmes ids que l'exercice français. Leurs libellés s'affichent en anglais, et leurs `search` visent le code
  traduit (un exercice à mutants gardait sinon des noms français dans son code anglais).

### Corrigé

- `content:check` ne s'arrête plus sur un rapport PHPUnit vide (PHP mort en cours de route, par exemple un test qui
  masque une méthode de `KernelTestCase`) : l'exercice est signalé avec la fin de la sortie de PHPUnit.

## 3.9.0 — 2026-10-14

### Ajouté

- **Pratique en anglais** (`/en/practice`) : un exercice de Pratique se traduit dans `<exercice>/i18n/en/`
  (`exercise.yaml` avec les clés traduites, `instructions.md`, et au besoin des fichiers de `starter/`, `solution/`,
  `tests/` qui remplacent ceux de l'exercice français). La liste anglaise ne montre que les exercices traduits, les
  deux versions se nomment (`hreflang`) et entrent au sitemap. Le playground et ses API parlent la langue de la page
  (`/en/api/…`). `content:check` vérifie chaque traduction à part et signale celle dont l'exercice français a changé
  (clé `source`). Une réussite en anglais est revérifiée avec les tests anglais (migration : colonne
  `exercise_progress.submitted_locale`). L'exercice du pack de démo est traduit.
- **Compte en anglais** : inscription (`/en/signup`), connexion (`/en/login`, connexion par GitHub, Google ou LinkedIn
  comprise), mot de passe oublié (`/en/forgot-password`) et page du compte (`/en/account`). Les e-mails qu'ils envoient
  (confirmation d'adresse, nouveau mot de passe, changement d'adresse, inscription avec une adresse déjà prise) partent
  dans la langue de la page. Achats, contact et e-mails de soutenance ou de certificat restent en français.
- **Mentor en anglais** : sur un exercice traduit, la revue de code et l'explication d'erreur sont rédigées en anglais.

## 3.8.0 — 2026-10-14

### Ajouté

- **Accueil en anglais** (`/en`) : servi quand le thème a ses textes en anglais. Les textes de `theme.yaml` (`chip`,
  `title`, `tagline`, sections de `home`) se traduisent sous `locales: en:` ; une section traduite remplace l'originale
  en entier. Sans `locales: en:`, `/en` répond 404 et n'entre pas au sitemap. Les deux accueils se nomment
  (`hreflang`), le pied de page du moteur mène à l'autre langue, et la fiche d'un parcours précise « In French ». Le
  thème du moteur et l'exemple `atelier-bigorneau` ont leurs textes anglais. Un moteur antérieur refuse la clé
  `locales` : un thème qui l'ajoute attend cette version.

### Modifié

- **Journaux du serveur conservés entre deux déploiements** : les services de `deploy/compose.yaml` écrivent dans le
  journal du serveur (pilote `journald` de Docker) au lieu de fichiers propres à chaque conteneur, perdus quand un
  déploiement le recrée. `docker compose logs` les lit toujours. Conservation réglée côté serveur (douze mois au plus) :
  `deploy/README.md`, section 6. `auto-hebergement/` ne change pas.

## 3.7.0 — 2026-10-14

### Ajouté

- **Textes des thèmes dans des fichiers de traduction** : un thème range ses textes dans
  `translations/theme.<langue>.yaml` (ICU) et ses gabarits les lisent avec `|trans(domain: 'theme')`, dans la langue
  de la page, avec retour au français. Relus quand ils changent, vérifiés par `app:theme:verifier` et l'admin. Voir
  « Textes et langues » dans `docs/themes.md`. Un thème sans ces fichiers n'a rien à changer.

- **Blog en anglais** : un article se traduit dans `<pack>/articles/en/<slug>.md`, avec la clé `translation_of` qui
  nomme l'article français. Les traductions parues sont servies sous `/en/blog` (liste, articles, flux RSS
  `/en/blog/rss.xml`), entrent dans le sitemap, et chaque version nomme l'autre (`hreflang`, la française en
  `x-default`) et propose de la lire. Sur ces pages, l'interface (en-tête, pied de page, blog) est en anglais ; ses
  liens mènent encore aux pages françaises. Le reste du site reste en français. Un moteur antérieur ignore le dossier
  `en/` : un pack qui l'ajoute se charge partout.

- **Volets repliables dans le playground** : sur un écran large ou moyen, les consignes et l'aperçu se replient
  en une rail étroite (bouton ‹ / › dans leur en-tête, ou Ctrl + Alt + B / P, Ctrl aussi sur Mac) pour laisser
  la place à l'éditeur. L'aperçu continue de tourner replié. La rail des consignes porte le résultat du dernier
  run, celle de l'aperçu le « ! » de la console ; les consignes se rouvrent à la réussite, pour un indice, la
  solution ou le mentor. L'état est retenu dans le navigateur pour tous les exercices, comme celui de
  l'explorateur de fichiers. Rien ne change sur petit écran. Nouvel événement de mesure `volet-replie`.

### Modifié

- **Textes de l'interface dans des fichiers de traduction** (premier palier de l'internationalisation) : les gabarits
  du site, les e-mails, le certificat, les PDF de cours, les messages flash et de validation, et le playground ne
  contiennent plus de texte en dur. Tout passe par le traducteur de Symfony (`platform/translations/`, format ICU,
  un domaine par zone : voir son README) ou, pour le playground, par un catalogue TypeScript typé
  (`playground/src/i18n/`). Le site reste servi en français seulement et son rendu ne change pas. Deux tests font
  échouer la CI sur un texte réécrit en dur. Restent en français dans leurs gabarits : l'administration, l'atelier,
  l'espace des cohortes, les pages juridiques et les e-mails envoyés à l'administrateur. Les thèmes qui surchargent
  un gabarit n'ont rien à changer.
- **Suite du premier palier de l'internationalisation** : les titres et descriptions calculés en PHP (domaine
  `seo`), les textes des images et des liens de partage, les textes que le serveur envoie au playground et les
  messages des simulateurs Nuxt et Docker passent eux aussi par des catalogues. Les filtres `date_longue`, `euros`
  et `duree` suivent la langue de la page, og:locale et `inLanguage` celle de la requête, et un nouveau filtre
  `nombre` remplace `number_format`. Rendu français inchangé.

### Sécurité

- **Une réussite annoncée sans code n'ouvre plus le certificat.** Appeler l'API de réussite sans avoir enregistré de
  brouillon (ou importer une progression d'invité aux fichiers vides) la classait « non vérifiable », que le
  certificat, le classement et le bonus de parcours acceptent : on obtenait un certificat public sans qu'aucun test
  ait tourné. Elle part désormais au verificateur comme les autres, qui rejoue alors le code de départ et l'infirme.
  Les réussites déjà classées « non vérifiable » sans code ne sont pas reprises : la requête
  `SELECT id FROM exercise_progress WHERE verification = 'unverifiable' AND submitted_files::text IN ('[]', '{}')` les liste
  (celles d'avant la vérification, du 12/10, en font partie : à regarder avant d'en infirmer une).

## 3.6.2 — 2026-10-13

### Ajouté

- **Mesure du démarrage du playground** : `exercice-ouvert` porte maintenant la durée du démarrage en secondes
  (`duree`) et `premier` (l'environnement n'était pas encore dans le cache du navigateur). Deux événements
  s'ajoutent : `demarrage-echoue` quand PHP ne démarre pas, et `demarrage-interrompu` quand la page passe en
  arrière-plan ou se ferme avant d'être prête. Une visite d'exercice sans `exercice-ouvert` disait seulement que
  le playground n'avait pas démarré ; elle dit maintenant si le visiteur est parti pendant le chargement, et au
  bout de combien de temps.

## 3.6.1 — 2026-10-13

### Corrigé

- Les pages du site qui ont des boutons de partage (classement, parcours, exercice de Pratique, certificat) ne
  chargent plus la feuille du playground, qui leur donnait un fond sombre et des liens bleus.

## 3.6.0 — 2026-10-13

### Ajouté

- `app:fuseau:convertir` : change le fuseau d'une instance qui a déjà des données. Les dates enregistrées sont
  réécrites dans le nouveau `APP_TIMEZONE` (par exemple de UTC à Europe/Paris), une seule fois, l'application arrêtée.
  Voir « Changer de fuseau » dans `auto-hebergement/README.md`.
- Partage du certificat de réussite : sa page et celle du parcours terminé proposent à son titulaire les boutons
  LinkedIn, X, Bluesky et « Copier le lien » (`utm_campaign=parcours`), qui mènent à la page publique du certificat.
  Cette page a son image d'aperçu, dessinée par le moteur : le nom du titulaire et le titre du parcours.
- **Bonus de parcours terminé** : réussir le dernier exercice d'un parcours rapporte 10 % de l'XP de ses exercices, une
  fois. Il compte au classement du mois où il tombe et part si une réussite du parcours est infirmée par la
  vérification. Nouvelle table `track_bonus` (migration). La réponse de `POST /api/progress/…/complete` gagne
  `trackBonus`.

### Modifié

- La vérification des réussites part toutes les cinq minutes au lieu de chaque heure : le certificat se débloque en
  une dizaine de minutes après le dernier exercice.
- **Classement** refait : bandeau « Votre position » (rang, apprenant à dépasser, gain du mois), podium des trois
  premiers (ou « Vous ouvrez la marche » avant trois classés, avec la copie du lien), tableau avec les parcours suivis
  et, au classement du mois, l'évolution depuis le mois précédent. Filtre par parcours (et Pratique), barème réel de
  l'XP, rappel de la vérification et de la visibilité. Le gabarit `leaderboard/index.html.twig` reçoit
  `trackFilters`, `scale` et `share` ; un thème construit avec Tailwind doit reconstruire sa feuille.

### Migration

- Après la mise à jour, attribuer une fois le bonus des parcours déjà terminés :
  `docker compose exec app php bin/console app:classement:bonus-parcours` (sans effet si on la relance).

### Corrigé

- Environnements Symfony avec Doctrine : le profilage reste actif dans les tests, qui tournent désormais sans debug.
  Sans lui, les tests qui comptent les requêtes SQL (`doctrine.debug_data_holder`) ne voyaient plus rien : un exercice
  sur les requêtes N+1 passait dès le départ, un autre échouait avec sa solution.
- Les tests d'un exercice tournent sans debug (`APP_DEBUG=0`), dans le navigateur comme au vérificateur. En debug, la
  page d'erreur de Symfony cite le code source, celui du test compris : un test qui cherche un texte dans la page
  passait sur une 404 dans le navigateur, puis la vérification infirmait la réussite. Le vérificateur ne tenait le
  `APP_DEBUG=0` que de l'image Docker, il le fixe désormais lui-même.
- Pack de démonstration, « Bonjour à vous » : `/bonjour` doit répondre 200, plus seulement afficher le texte.

## 3.5.0 — 2026-10-13

### Ajouté

- Certificat de réussite d'un parcours : une fois tous les exercices réussis, l'apprenant confirme le nom à imprimer
  et reçoit un certificat figé, avec un code. Sa page publique `/certificat/{code}` (non indexée) le rend vérifiable
  et détaille chaque exercice : sans indice, indices utilisés, ou solution consultée. PDF paysage à télécharger, et
  lien « Ajouter à mon profil LinkedIn » prérempli.
- Révocation d'un certificat, depuis l'administration (Certificats) ou par la vérification des réussites
  (`CertificateRevocation::revokeForExercise()`) : l'apprenant reçoit le motif par email et peut contester depuis la
  page du certificat (nouvel objet de contact « Un litige sur un certificat », rattaché au certificat). L'admin le
  rétablit ou maintient la révocation ; chaque décision reste dans l'historique du certificat.
- Le certificat attend que la vérification ait confirmé chaque réussite du parcours : « Vérification en cours »
  tant qu'une réussite est en file, et la liste des exercices infirmés (avec un lien de contact) si l'un ne passe pas.
  Une réussite impossible à rejouer (exercice Nuxt, par exemple) est acceptée.
- **Classement** (`/classement`) : les apprenants qui le choisissent dans « Mon compte » y paraissent sous leur
  pseudo, classés à l'XP, ce mois-ci ou depuis toujours.
- **Vérification des réussites** : le code qui a réussi est conservé, et le nouveau service `verificateur` le
  rejoue contre les tests, sans réseau, sans base ni secrets. Une réussite infirmée sort du classement. Le worker
  fait tourner le planificateur (`messenger:consume async scheduler_verification`).
- Soutenances de fin de parcours : dans l'espace des chefs (`/cohorte/{id}` → Soutenances), le chef ouvre des
  créneaux en ligne ou en présentiel. Un apprenant de la cohorte qui a réussi tous les exercices du parcours en
  réserve un depuis la page du parcours (annulable jusqu'au début) et reçoit sa convocation avec une invitation
  d'agenda. L'évaluateur lit le dossier (code rendu, indices, solutions consultées, revue du mentor), remplit la
  grille, un niveau par chapitre, et donne le résultat (validée ou à repasser), envoyé par email ; une soutenance à
  repasser se repasse sur un autre créneau. Export CSV des soutenances de la cohorte. Nouvelle table `defense`
  (migration). Le gabarit `track/show.html.twig` reçoit `defense`, et inclut `track/_defense.html.twig`.
- Environnement `symfony-8-2-dev` : Symfony 8.2.x-dev du 13 octobre. Un voter peut demander une nouvelle
  authentification plutôt qu'un 403 (`Vote::requestReAuthentication()`), et le point d'entrée de réauthentification
  lit l'attribut refusé (`SecurityRequestAttributes::RE_AUTHENTICATION_ATTRIBUTE`).
- Complétion de l'éditeur : les authenticators (`Symfony\Component\Security\Http\Authenticator\`, passeports,
  badges et credentials), les points d'entrée, `SecurityRequestAttributes`, `AuthenticationMethod` et
  `CustomUserMessageAuthenticationException`.
- Pratique : chaque exercice se partage. Sa page propose LinkedIn, X, Bluesky, la copie du lien et, quand le navigateur
  en a un, le partage du système ; le playground l'offre dans sa barre (« Partager », une boîte avec les mêmes boutons) et dans le panneau de réussite, avec un texte
  qui annonce l'exercice réussi. Les liens portent `utm_source` (`linkedin`, `x`, `bluesky`, `lien`, `natif`),
  `utm_medium=partage` et `utm_campaign=exercice`, qu'Umami lit sans réglage ; chaque clic est aussi mesuré
  (événement `partage`). Aucun script de ces réseaux n'est chargé : ce sont de simples liens.
- Pratique : chaque exercice a son image d'aperçu (Open Graph, X, données structurées), dessinée par le moteur au
  premier appel puis gardée en cache : le titre de l'exercice, son framework et sa version dans une pastille, le
  site avec le logo des emails et le nom du thème, et à droite un éditeur de code stylisé aux couleurs de l'éditeur
  du thème (`editor`). Un thème
  l'habille par `share_card` dans `theme.yaml` (fond, polices TrueType, couleurs ; voir le README). Le code
  (`App\Share`) sert à tout ce qui se partage : `ShareCard` et `ShareImage` pour l'image, `ShareLinks` pour les
  liens, `share/_buttons.html.twig` pour les boutons.
- Le moteur demande désormais l'extension `gd` de PHP (avec FreeType), ajoutée à l'image Docker.

### Migration

- **Auto-hébergement** : retéléchargez `compose.yaml` pour avoir le service `verificateur` et le volume
  `verifications`. Sans eux, rien n'est vérifié et les réussites comptent au classement.

## 3.4.2 — 2026-10-12

### Corrigé

- Éditeur : les classes natives de PHP (`DateInterval`, `DateTimeImmutable`, `DateTimeZone`, les exceptions SPL,
  `Stringable`, `#[Override]`…) sont proposées par la complétion, avec l'ajout du `use` dans un fichier à namespace.
  L'index de complétion n'indexait jusqu'ici que les classes du classmap de Composer.
- Éditeur : la signature d'une méthode Symfony montre aussi les paramètres que Symfony ajoute en commentaire en
  attendant la version majeure suivante (`UriSigner::sign(…, ?string $version = null)` en 8.2). Reflection ne les
  voyait pas.

## 3.4.1 — 2026-10-12

### Retiré

- Notions : le champ de recherche de l'index `/notions`. Avec une quarantaine de notions rangées par thème, les
  onglets et le filtre par thème suffisent ; la recherche du navigateur fait le reste.

## 3.4.0 — 2026-10-12

### Ajouté

- Notions : l'index `/notions` a un onglet par framework (seulement ceux qui ont une notion à ouvrir), un encart
  « Le fil rouge » pour la notion la plus pratiquée, une recherche et un filtre par thème. Un pack range les notions
  par thème dans `<pack>/notions/themes.yaml` (par framework : `title`, `description`, `notions`) ; une notion rangée
  sans page encore s'annonce « bientôt », une notion non rangée tombe dans « Autres notions ». Un moteur antérieur
  ignore ce fichier. Le gabarit `concept/index.html.twig` reçoit désormais `catalog` au lieu de `concepts`.

## 3.3.0 — 2026-10-12

### Ajouté

- Notions : une intro écrite dans le pack (`<pack>/notions/<notion>.md`, du Markdown sans titre, nommé comme
  l'adresse de la notion) ouvre la page de la notion et fait sa description. Un en-tête YAML facultatif donne son
  `title`, le nom de la page tel qu'on le cherche (« Voter Symfony : contrôler l'accès à un objet »), qui remplace
  l'étiquette courte dans le titre et le `<h1>`. `content:check` signale une intro que rien n'affiche.

### Modifié

- Notions : une page de notion sans intro écrite ne s'indexe plus (`noindex, follow`) et sort du sitemap. Ce n'est
  qu'une liste de liens, que les moteurs jugent mince : Search Console les laissait en « Détectée, actuellement non
  indexée », et elles diluaient les pages qui ont du texte. L'index `/notions` les liste toujours.

- Pratique : une fois le playground monté, la page garde ce que lit un moteur de recherche. Le titre de l'exercice
  est le `<h1>` de la barre du haut, le résumé ouvre le volet Consignes, les notions qui ont une page y mènent, et
  une rubrique « Pour aller plus loin » propose les autres nouveautés de la version, le parcours du framework et toute
  la Pratique. Jusqu'ici, le playground remplaçait l'intro de la page : il ne restait ni titre, ni résumé, ni lien
  vers le reste du site. La page publique d'un exercice de Pratique relie aussi ses notions, comme celle d'un
  exercice de parcours.

## 3.2.0 — 2026-10-12

### Ajouté

- Pratique : un exercice propose le parcours du même framework, quand un parcours de ce framework est visible. Le
  lien apparaît après la réussite dans le playground, et sur la page publique de l'exercice (instance sur
  invitation). Les visiteurs arrivent surtout par un exercice de Pratique, et repartaient sans voir les parcours.

### Modifié

- Blog : dans le flux RSS, les liens du texte qui mènent au site portent `utm_source=rss`, `utm_medium=feed` et
  `utm_campaign=<slug de l'article>`. Les copies (dev.to, Hashnode) masquent souvent leur referrer : sans ces
  paramètres, leurs visites se confondaient avec le trafic direct. Le lien de l'article (`<link>`, `<guid>`), dont les
  copies font leur URL canonique, reste sans paramètre.

## 3.1.0 — 2026-10-12

### Ajouté

- Blog : un flux RSS des articles parus, texte complet compris, à `/blog/rss.xml`, annoncé par chaque page
  (`<link rel="alternate">`) et par un lien « S'abonner au flux RSS » sous le titre du blog. Les liens relatifs des
  articles y deviennent absolus. De quoi suivre le blog dans un lecteur de flux, ou reprendre ses articles sur dev.to
  ou Hashnode, qui importent un flux et pointent vers l'article d'origine.

### Modifié

- Environnement `laravel-13` : Laravel 13.35 (13.31 jusqu'ici), pour les exercices de Pratique sur les nouveautés
  de septembre et d'octobre : `copyToDisk()` / `moveToDisk()`, l'attribut `#[Refreshes]`, `assertDatabaseCount()`
  sur plusieurs tables, les routes `QUERY`, les assertions des faux par propriétés et `response()->markdown()`. Seul
  le verrou change. À refaire suivre aux instances auto-hébergées : l'archive de l'environnement est reconstruite
  (`environments/bin/build-env.sh laravel-13`).

### Sécurité

- Simulateur Nuxt : `devalue` 5.9.4 (5.9.2 jusqu'ici) et `source-map-js` 1.2.2, que `npm audit` signalait à haut
  risque (GHSA-j22f-vq7h-c4qm et suivantes, GHSA-68fv-2mgg-jv7q). Les tests de conformité contre le vrai Nuxt de
  `conformite/reference`, resté en `devalue` 5.9.2, passent toujours.

## 3.0.0 — 2026-10-01

Cette version sera la **3.0.0** : une instance auto-hébergée sans thème change d'apparence, et les gabarits ou
feuilles qui s'appuyaient sur `site.css` perdent leur rendu. La section « Migration » ci-dessous dit quoi faire,
selon ce que votre instance avait.

### Migration depuis 2.x

- **Image Docker** : l'étiquette par défaut de `auto-hebergement/compose.yaml` passe à `:3`. Une instance qui suit
  `:2` reste en 2.x : changez `APP_IMAGE` pour passer en 3.0.
- **Vos packs** : un pack qui borne le moteur (`moteur: '>=1.0 <3'` dans `pack.yaml`) est refusé par la 3.0, et la
  plateforme répond en 500. Le format des packs ne change pas : élargissez la borne (`<4`) avant de mettre à jour.
- **Vous n'aviez pas de `marque.yaml`** : rien à faire. Votre instance passe au thème `default` du moteur (sobre,
  nommé « default »). Le design de Forelse n'est plus livré avec le moteur ; pour donner un nom et des couleurs à
  votre instance, installez un thème (README, « Thèmes »).
- **Vous aviez un dossier `marque/`** : il reste actif, comme le thème `instance`, jusqu'à la 4.0. Pour passer au
  nouveau format :
  1. renommez `marque.yaml` en `theme.yaml` ;
  2. déplacez le dossier dans `themes/<nom>/` (volume `./themes`, monté sur `/themes`) ;
  3. activez-le depuis `/admin` → Thèmes (ou `bin/console app:theme:activer <nom>`).
- **Vous aviez `colors`, `editor` ou `fonts`** : ils s'appliquent désormais au thème default et à l'éditeur ;
  vérifiez le rendu avec l'aperçu de `/admin` → Thèmes. `colors.gold` devient `--color-highlight`. Sans `editor`,
  l'éditeur prend la nouvelle palette neutre (gris et bleu) ; pour garder l'ancienne, violette, déclarez-la :

  ```yaml
  editor:
    accent: '#7c6cf2'
    accent-fill: '#6655e0'
    accent-text: '#9186f5'
    gold: '#e0b04a'
    background: '#16171d'
    surface: '#1e1f26'
    surface-2: '#25262e'
    line: '#33343d'
    ink: '#e6e6ea'
    muted: '#9a9aa6'
    success: '#3fbf7f'
    error: '#ef5a5a'
  ```
- **Vous surchargiez des gabarits ou visiez des classes de `site.css`** : `site.css` n'existe plus, ni ses variables
  `--lp-*`. Les pages sont écrites en utilitaires Tailwind sur des jetons (`--color-*`, `--font-*`, voir
  `docs/themes.md`).

  | Avant (2.x) | Maintenant |
  | --- | --- |
  | `--lp-*` sur `body.site-page` | les jetons `--color-*` et `--font-*` sur `<html>` |
  | `.lp-header`, `.lp-brand`, `.lp-serif`, `.lp-chip` | `_header.html.twig` ; repères `.site-header`, `.site-brand`, `.site-name`, `.site-chip` |
  | `.lp-account`, `.lp-account-menu` | `.account`, `.account-menu` |
  | `.ft-brand` | `_footer.html.twig` ; repère `.footer-brand` |
  | `.lp-hero`, `.lp-cta` | `home/_hero.html.twig` ; `.home-hero`, `.home-cta` |
  | les sections `lp-*` de l'accueil | un point de surcharge par section (`home/_tracks`, `_showcase`, `_author`, `_signup`, `_faq`…) ; repères `.home-*`, `.track-*`, `.waitlist-*` |
  | `home/_promise`, `_how`, `_ai`, `_audience` | vides dans le thème default : un thème les remplit |
  | les animations de `site.ts` (barre de lecture, cartes, démonstration, onglets) | `assets/theme.js` du thème, via `scripts` |
  | Newsreader, Instrument Sans | une police du thème, déclarée dans sa feuille et `preload` |

  Plus généralement, **aucune classe de `site.css` n'a plus de style** : les familles `lp-*`, `ft-*`, `ac-*`
  (compte), `pr-*` et `practice-*` (Pratique), `tr-*` et `track-*` (parcours), `st-*` et `studio-*` (atelier),
  `exercise-*`, `chapter-outline-*`, `lesson-*`, `blog-*`, `concept*`, `legal-*`, `error-*`, `contact-*`, `flash-*`,
  `form-card`, `price-box`, `xp-badge`. Quelques-unes restent dans le HTML comme repères, sans style (`st-*`,
  `ac-featured`, `ac-kpis`, `ac-tag`, `tr-chapter-meta`) ; seules `hl-*` (coloration du code) gardent le leur. Les
  variables `--lp-*` (`--lp-bg`, `--lp-ink`, `--lp-gold`, `--lp-serif`…) sont toutes retirées : une feuille de thème
  qui les lisait passe aux jetons `--color-*` et `--font-*`.

  Les surcharges de `exercise/play.html.twig`, `studio/edit.html.twig` et `studio/lesson.html.twig` ne sont plus
  prises en compte : ces pages étendent `editor_base.html.twig`, verrouillée. Elles s'habillent par `editor`,
  `fonts.mono`, le nom et le logo du thème.
- **`SELF_HOSTING_PAGE`** est supprimée : `/auto-hebergement` n'existe que si le thème actif fournit
  `self_hosting/index.html.twig`. Retirez la variable de votre `.env`.
- **Le logo, la favicon et l'image de partage** ne sont plus fournis par le moteur (sauf une favicon neutre) :
  déclarez les vôtres (`logo`, `icon`, `share`).

### Modifié (incompatible : 3.0)

- **Le thème default passe à Tailwind (#228)** : `base.html.twig`, l'en-tête, le pied de page, la page d'erreur, les
  pages légales et les formulaires (`form/theme.html.twig`) sont réécrits en utilitaires, polices du système, thème
  sombre suivant le système. La feuille du site (`theme`, 6 ko gzip) remplace `site.css` sur ces pages ; la page
  d'exercice et les éditeurs de l'atelier gardent la leur. Les autres pages suivent (#229, #230).
  - Les clés `colors` et `fonts` de `theme.yaml` redéfinissent désormais les jetons Tailwind (`--color-accent`,
    `--font-serif`…) sur `<html>`, et plus les variables `--lp-*` sur `body.site-page`. Un thème dont la feuille lisait
    ces variables doit passer aux nouveaux noms (voir `docs/themes.md`, « Construire un thème Tailwind »).
  - Les repères de l'en-tête changent : `.site-header`, `.site-brand`, `.site-name`, `.site-chip`, `.account`,
    `.account-menu`, `.footer-brand` remplacent `.lp-header`, `.lp-brand`, `.lp-serif`, `.lp-chip`, `.lp-account`,
    `.lp-account-menu`, `.ft-brand`. Le lien « Questions » quitte la navigation.
  - Newsreader et Instrument Sans ne sont plus préchargées (`FontPreloadExtension` retirée) : un thème précharge ses
    polices avec `preload`.
- **Thème default, pages de contenu (#229)** : accueil, catalogue, parcours, sommaire et fiche de chapitre, page
  publique d'un exercice, blog, notions et Pratique passent en utilitaires Tailwind. Le minimum par page : données,
  liens, formulaires et données structurées restent ; le décor part dans les thèmes.
  - L'accueil garde le bandeau (nom et accroche du thème), les parcours, l'inscription ou la liste d'attente et la
    FAQ (publiée aussi en données structurées). `home/_promise`, `_how`, `_ai` et `_audience` sont vides : un thème
    les remplit. Plus d'onglets de parcours ni d'animations dans le thème default.
  - Les repères des tests et des thèmes changent : `.home-hero`, `.home-cta`, `.home-tracks`, `.track-card`,
    `.track-offer`, `.track-price`, `.track-chapters`, `.home-upcoming`, `.home-faq`, `.home-showcase`, `.showcase-sign`,
    `.home-author`, `.home-demo`, `form.waitlist-form` et `.waitlist-notice` remplacent leurs équivalents `lp-*`.
  - Nouveaux composants du thème : `tag`, `breadcrumb`, et la coloration du code (`--color-hl-*`).
- **Le moteur ne livre plus la marque Forelse (#231)**. Sans thème installé, l'instance s'appelle « default ».
  - Le `theme.yaml` du moteur n'a plus que `name: default`, `title` et `tagline` : ni puce, ni logo, ni image de
    partage, ni `person`, ni textes d'accueil. Une favicon neutre reste.
  - Supprimés : `site.css`, les polices Newsreader et Instrument Sans, les logos, `og-forelse.png`, `favicon-32.png`,
    `apple-touch-icon.png` et `favicon.ico` ; les animations d'accueil de `site.ts` (barre de lecture, apparition des
    cartes, démonstration, onglets), qui reviennent aux thèmes.
  - **`/auto-hebergement`** n'existe plus que si le thème actif fournit `self_hosting/index.html.twig` (sinon 404, ni
    lien ni entrée de sitemap). **`SELF_HOSTING_PAGE` est supprimée.** Le pied de page lie le code du moteur (AGPL).
  - `NoEngineBrandTest` et une étape de la CI vérifient qu'aucune page, aucun email, aucun gabarit, aucune feuille ni
    aucune image servie ne parle de Forelse.
- **La page d'exercice et les éditeurs de l'atelier sortent du thème (#235)** : ils étendent `editor_base.html.twig`
  (verrouillée, comme `_head.html.twig` et `_theme_preview.html.twig`) et ne chargent ni la feuille, ni les scripts,
  ni les gabarits du thème actif, ni la feuille du thème default.
  - Leur feuille, `editor.css`, est autonome : plus de `site.css` sous l'éditeur. Le titre des consignes passe en
    police système ; JetBrains Mono reste, remplaçable par `fonts.mono` (`--font-mono`).
  - **Palette neutre** de l'éditeur (gris et bleu, contrastes AA vérifiés). L'ancienne, violette, est celle de
    Forelse : une instance qui la veut la déclare sous `editor:`. Nouvelles clés `editor.accent-fill` et
    `editor.accent-text`.
  - `base.html.twig` n'a plus de variable `theme_assets` : les éditeurs ne l'étendent plus.
- **Thème default, comptes et atelier (#230)** : connexion, inscription, mot de passe oublié, compte, achat, contact,
  écoles et entreprises, et les pages de l'atelier côté site (liste des parcours, parcours, Pratique, post LinkedIn)
  passent en utilitaires Tailwind. L'administration et l'espace des chefs de cohorte gardent EasyAdmin.
  - **Emails** : plus aucune couleur Forelse écrite en dur. Liens et bouton prennent l'accent du thème actif
    (`Theme::emailColors`), le texte du bouton reste lisible (blanc sur un accent sombre, encre sur un accent clair) ;
    sans `colors`, ce sont les jetons du thème default.

### Ajouté

- **Un thème d'exemple complet (#232)** : `examples/themes/atelier-bigorneau/` a maintenant une feuille écrite à la
  main (`assets/theme.css`), un court script qui respecte `prefers-reduced-motion` (`assets/theme.js`), une surcharge
  du bandeau d'accueil (`templates/home/_hero.html.twig`) et une palette `editor`. `make dev` pointe `THEMES_DIR` sur
  `examples/themes` : le thème apparaît dans l'admin, prêt à être prévisualisé.
- **Documentation des thèmes (#232)** : README, « Thèmes » (installer, choisir, format, ce qu'un thème ne touche
  pas) ; `docs/themes.md` (animations, AGPL) ; `auto-hebergement/README.md`, « Vos thèmes », avec le volume
  `./themes` et `THEMES_HOST_DIR`, `THEME` dans `.env.example`.
- **Vérifier un thème externe contre le moteur** : `ThemeSitemapTest` rend chaque page du sitemap avec le thème
  désigné par `THEME_UNDER_TEST`, sur les packs de `CONTENT_PACKS_PATHS`, et demande chaque fichier qu'il apporte. Le
  dépôt qui publie un thème s'en sert dans sa CI (voir `docs/themes.md`).
- **`person` pour tous les thèmes** : la personne derrière les parcours et les articles (`name`, `jobTitle`), publiée
  comme auteur dans les données structurées. Réservée jusqu'ici au thème du moteur ; un thème qui n'en déclare pas
  n'en a pas.
- **`email_logo`** : un logo propre aux emails (PNG, JPEG ou GIF), quand celui du site est un webp ou un svg que les
  clients mail lisent mal. Le site garde son logo léger, les emails ont le leur.

- **Le contrat des gabarits (#227)**, décrit dans `docs/themes.md` : les points de surcharge qu'un thème peut
  remplacer, chacun documenté en tête (`{# @theme … #}` : variables, ce qui est obligatoire), et versionnés.
  - L'en-tête des pages (`_header.html.twig`), chaque section de l'accueil (`home/_hero`, `_promise`, `_how`,
    `_tracks`, `_ai`, `_audience`, `_author`, `_signup`, `_faq`) et la fiche d'un article du blog
    (`blog/_article_card.html.twig`) deviennent des gabarits à part : un thème en remplace un sans recopier la page.
    Le HTML servi ne change pas.
  - La page d'exercice et les éditeurs de l'atelier sont verrouillés : un thème qui les dépose est ignoré.
  - La page d'erreur se remplace depuis `<thème>/templates/bundles/TwigBundle/Exception/error.html.twig`.

- **Plusieurs thèmes installés, et le choix du thème actif depuis l'admin (#233).** Un thème par sous-dossier de
  `THEMES_DIR` (`/themes` dans l'image, volume `./themes` des `compose.yaml`), nommé par son dossier.
  - `/admin` → **Thèmes** : l'état de chaque thème (`theme.yaml` valable, gabarits qui se compilent), un **aperçu**
    réservé à l'administrateur (sa session, un bandeau sur chaque page, aucune mise en cache), et **Activer**. Un
    thème en erreur ne s'active pas ; chaque bascule est enregistrée (qui, quand) et journalisée.
  - `bin/console app:theme:activer <thème>` fait de même, pour les déploiements scriptés.
  - La bascule se voit dès la requête suivante, sans redémarrer ni vider le cache (mode worker compris).
  - Thème actif : le choix de l'admin, sinon `THEME`, sinon `instance` (l'ancien `BRANDING_DIR`), sinon `default`.
    Un thème choisi puis retiré laisse la place au thème du moteur : le site reste en ligne et l'admin le signale.
  - Rien ne se téléverse depuis l'admin : un thème arrive par le dossier monté, en lecture seule.
  - Migration : table `instance_setting`.

- **Un thème apporte ses feuilles de style, ses scripts et ses polices, sans reconstruire l'image (#226).** Clés
  `stylesheets`, `scripts` et `preload` de `theme.yaml`, qui listent des fichiers du dossier `assets/` du thème ;
  `replaces_engine_styles: true` retire la feuille du moteur.
  - Servis sur `/theme/<thème>/<version>/assets/…`, en cache immuable ; la version suit le fichier le plus récent
    du dossier. Seuls les `.css`, `.js`, `.woff2`, `.svg`, `.png`, `.webp` et `.jpg` de `assets/` sont servis,
    jamais un chemin qui en sort.
  - Posés après ceux du moteur sur les pages du site ; la page d'exercice et les éditeurs de l'atelier ne les
    chargent pas. Les scripts s'ajoutent à ceux du moteur, ils ne les remplacent pas.
  - Chaque fichier déclaré est vérifié au chargement (présent, sous `assets/`, bonne extension), et
    `app:theme:verifier` les liste.

### Modifié

- **« Marque » devient « thème » (#234)**, premier pas vers les thèmes (#225). Le dossier monté ne porte plus
  seulement une identité : il habille l'instance.
  - Le fichier s'appelle `theme.yaml` (même format), la variable des gabarits `theme` (`{{ theme.name }}`), la
    commande `app:theme:verifier`. Exemple : `examples/themes/atelier-bigorneau/`.
  - Les images du thème sont servies sur `/theme/<thème>/<date>/<rôle>` (`/theme/instance/…` pour le dossier
    monté).
  - Rien à changer tout de suite pour une instance existante. Le dossier reste `BRANDING_DIR` (`/marque`).

### Déprécié

- `BRANDING_DIR` (volume `/marque`) : encore lu, comme le thème `instance`. Déposez plutôt le dossier dans
  `THEMES_DIR`. Retrait en 4.0.

- `marque.yaml` : encore lu quand `theme.yaml` est absent, avec un avertissement (journaux, et
  `app:theme:verifier`). Renommez-le en `theme.yaml`. Retrait en 4.0.
- La variable `marque` des gabarits surchargés (`BRANDING_DIR/templates/`) reste un alias de `theme`. Retrait en 4.0.
- `app:marque:verifier` reste un alias de `app:theme:verifier`. Retrait en 4.0.
- Les anciennes adresses d'images `/marque/<rôle>` redirigent (301) vers les nouvelles. Retrait en 4.0.

### Corrigé

- **Un gabarit de thème modifié sur le serveur se voit sans redémarrer** : en production, Twig ne revérifie pas un
  gabarit compilé et un worker garde ses classes en mémoire. La date du fichier entre maintenant dans la clé de cache
  des gabarits du thème : redéposer un thème suffit.

## 2.5.1 — 2026-09-30

### Modifié

- **Le blog a son lien dans le menu principal**, à côté de Parcours et Pratique, dès qu'un article est paru (le pied de
  page seul le rendait difficile à trouver). Sans article, rien ne change.

## 2.5.0 — 2026-09-30

### Ajouté

- **Un blog, écrit dans les packs.** Un fichier `<pack>/articles/<slug>.md` (en-tête YAML `title`, `description`,
  `published`, et facultativement `updated` et `visibility`, puis du Markdown) devient la page `/blog/<slug>`,
  listée sur `/blog` du plus récent au plus ancien. Les articles parus entrent dans le sitemap (datés de leur
  dernière révision) et portent leurs données structurées `BlogPosting` ; un article daté d'un jour à venir paraît
  seul ce jour-là. Sans article, rien ne change : pas de page `/blog`, pas de lien. Format : README, « Packs de
  contenu ».
- **Connexion avec Google et avec LinkedIn** (facultatives), sur le modèle de GitHub et avec les mêmes règles :
  « Continuer avec Google / LinkedIn » dès que `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`, ou `LINKEDIN_CLIENT_ID`
  et `LINKEDIN_CLIENT_SECRET`, sont renseignés. Les URL de retour sont `<APP_URL>/connexion/google/retour` et
  `<APP_URL>/connexion/linkedin/retour` (voir `auto-hebergement/README.md`). Vides, rien ne change.
  - OpenID Connect, sans bibliothèque externe : seuls l'identité, l'adresse et le nom sont demandés, et le jeton
    d'accès n'est pas gardé.
  - Un compte existant n'est rattaché que si son adresse est confirmée et que le fournisseur l'a vérifiée.
  - Un compte peut lier plusieurs fournisseurs depuis sa page, et en délier un tant qu'il lui reste un mot de passe
    ou un autre fournisseur.
  - La politique de confidentialité nomme chaque fournisseur activé, et seulement lui.

### Modifié

- **FrankenPHP sert la plateforme en mode worker** : Symfony démarre une fois par worker au lieu de redémarrer à
  chaque requête. Mesuré sur les 151 pages du sitemap avec le contenu de Forelse, le temps passé par le serveur est
  divisé par deux (médiane de 24 à 12 ms, pages de parcours de 27 à 13 ms). Rien à changer dans une instance :
  - un pack redéposé, un environnement installé ou un `marque.yaml` modifié se voient toujours à la requête suivante,
    sans redémarrer ;
  - `FRANKENPHP_WORKERS` règle le nombre de workers (deux par cœur par défaut), `FRANKENPHP_LOOP_MAX` le nombre de
    requêtes après lequel un worker est relancé (500 par défaut).
- **Le contenu des packs est lu au démarrage** (`cache:clear`), et non plus par la première page servie : après un
  déploiement, la première requête passe d'environ 350 à 140 ms (mesuré en local). Un pack invalide n'empêche pas le
  démarrage.

### Corrigé

- **Simulateur Docker : le code monté par-dessus l'image retrouve le `vendor/` de l'image.** Depuis 2.4.0 (#159),
  `require __DIR__.'/../vendor/autoload.php'` depuis un fichier d'un montage (`-v ./public:/var/www/html/public`)
  cherchait `vendor/` à côté du dossier de l'hôte et répondait 500 : 16 exercices du parcours Docker (à partir de
  « Travailler sur le pont ») échouaient. Un chemin qui sort d'un montage par `..`, ou qui désigne un voisin de sa
  source, est traduit depuis la cible du montage, dans le conteneur.
- **`robots.txt` et `sitemap.xml` gardent leur heure de cache.** Ils sont les mêmes pour tous, mais la vérification
  « visiteur connecté ? » faite pour l'ETag des pages publiques les rendait privés, sans cache.
- **`robots.txt` écarte `/mesure/`** (traceur de mesure d'audience et son point de collecte) : un robot qui affiche
  une page ne les charge plus, et ne se compte plus comme visite.
- **`/favicon.ico` est mis en cache un mois**, comme les autres images du site.
- **Les manifestes du build Vite (`/build/.vite/`) ne sont plus servis** : la plateforme les lit sur le disque, le
  navigateur n'en a jamais besoin.

### Sécurité

- **`league/commonmark` 2.10.3** (GHSA-3q6v-r5mr-hxv8 et un second avis publié le 30/09) : un tableau GFM mal formé
  prenait un temps quadratique, et une balise HTML interdite en fin de bloc échappait à `DisallowedRawHtml`. Le moteur
  rend avec lui les fiches de cours, les consignes et les articles du blog ; il supprime déjà tout HTML brut
  (`html_input: strip`).
- **Confirmer son identité (compte sans mot de passe) passe par un fournisseur déjà lié au compte.** Avec plusieurs
  fournisseurs, lier un nouveau compte pendant la confirmation aurait suffi, avec une session volée, à changer
  l'adresse ou à supprimer le compte.

## 2.4.0 — 2026-09-29

### Ajouté

- **Sauvegarde quotidienne de la production (#5, #148).** Chaque nuit, `deploy/sauvegarde/sauvegarder.sh` copie la
  base (`pg_dump -Fc`, relue avant d'être gardée) et le volume `data`, puis les dépose sur le NAS de la Freebox Pro
  par un VPN IPsec éphémère ; les copies de plus de 30 jours sont retirées. `deploy/copier-base.sh` est partagé avec
  `deployer.sh`, qui copie la base avant chaque migration, et `deploy/verifier-sauvegarde.sh` restaure une copie dans
  une base temporaire pour vérifier qu'elle se relit. Mise en place : `deploy/README.md`, section 5.
- **Thème sombre des pages du site.** Accueil, parcours, fiches, compte, Pratique et atelier suivent la préférence du
  système (`prefers-color-scheme`) : un apprenant en mode sombre n'est plus ébloui en quittant l'éditeur. Les couleurs
  claires écrites en dur dans `site.css` deviennent des variables (`--lp-on-ink`, `--lp-sand`, `--lp-ko-bg`…),
  redéfinies par le thème sombre ; les contrastes AA des deux thèmes sont vérifiés par un test. Une instance qui
  déclare `colors` dans `marque.yaml` garde sa palette claire. L'éditeur d'exercice reste sombre (#175).
- **Champs SEO des parcours : `level` et `description` de chapitre.** `level` (beginner, intermediate, advanced)
  devient `educationalLevel` du `Course` et des exercices ; la `description` d'un chapitre s'affiche sur son sommaire
  et en devient la meta description. Les exercices de parcours déclarent un `LearningResource` (notions en `teaches`,
  durée, gratuité, `isPartOf` vers le `Course`, qui gagne un `@id`) (#181).
- **Anciennes adresses : clé `former_ids`.** Dans `track.yaml` ou l'`exercise.yaml` d'un exercice (parcours ou
  Pratique), les anciens identifiants d'un parcours ou d'un exercice renommé : une page introuvable sous l'un d'eux
  redirige (301) vers la même page sous l'identifiant actuel (parcours, sommaire, exercice, Pratique ; pas l'API).
  Le chargement refuse un ancien identifiant qui en désigne deux. La progression enregistrée sous l'ancien
  identifiant n'est pas reprise (#180).
- **Image de partage par parcours : clé `image` de `track.yaml`.** Un PNG, JPEG ou WebP du dossier du parcours,
  d'au moins 1200 × 630 au format 1,91:1, servi par `/parcours/<id>/image-de-partage` (URL datée du fichier, en cache
  immuable). Les pages du parcours, de ses sommaires et de ses exercices l'annoncent (`og:image`, `og:image:alt`) et
  le `Course` la reprend ; sans elle, rien ne change. Le chargement du pack refuse une image absente, hors du dossier
  ou mal dimensionnée. Sans image du tout, `twitter:card` vaut désormais `summary` au lieu d'être absent (#179).
- **Catalogue des parcours : `/parcours`.** Une page indexable qui liste les parcours publiés, avec les mêmes fiches
  que l'accueil (`home/_track_card.html.twig`), les parcours en préparation et un filtre par framework
  (`?framework=`, suivi mais non indexé). Titre et description nomment les frameworks, données structurées
  `ItemList` de `Course`, entrée dans le sitemap. Le lien « Parcours » de l'en-tête, du pied de page, de la page
  d'erreur et des pages qui renvoyaient à `/#parcours` y mène (#178).
- **Connexion avec GitHub** (facultative) : « Continuer avec GitHub » sur les pages de connexion et
  d'inscription, dès que `GITHUB_CLIENT_ID` et `GITHUB_CLIENT_SECRET` sont renseignés (application OAuth à créer
  sur GitHub, avec pour URL de retour `<APP_URL>/connexion/github/retour`). Vides, rien ne change.
  - Un nouvel apprenant choisit son pseudo (proposé d'après GitHub) et, s'il en a un, son code d'invitation :
    l'inscription sur invitation (`REGISTRATION_INVITE_ONLY`) s'applique de même. Son compte n'a pas de mot de
    passe, et son adresse est celle que GitHub a vérifiée, sans email de confirmation.
  - Un compte existant est rattaché d'office seulement si GitHub a vérifié l'adresse **et** que le compte l'a
    confirmée ; sinon, on se connecte avec son mot de passe et on lie GitHub depuis son compte.
  - Depuis son compte : lier ou délier GitHub. Un compte sans mot de passe confirme son identité en repassant par
    GitHub (moins de cinq minutes) pour changer d'adresse ou se supprimer, et ne peut pas délier GitHub avant
    d'avoir choisi un mot de passe (« Mot de passe oublié ? »).
  - La politique de confidentialité mentionne GitHub quand la connexion est active.
- **Données structurées des parcours : `courseWorkload`.** Le `CourseInstance` d'un parcours annonce sa durée,
  que le résultat enrichi « Cours » de Google exige ; l'image du `Course` retombe sur le logo quand la marque n'a
  pas d'image de partage (#177).

### Modifié

- **Mots de passe : la même règle partout, et plus robuste (#183).** Une contrainte `App\Validator\StrongPassword`
  sert l'inscription, le compte et la réinitialisation : au moins 8 caractères, une entropie « moyenne »
  (`PasswordStrength`, sans règle de composition), et le refus d'un mot de passe publié dans une fuite connue
  (Have I Been Pwned, par k-anonymat ; accepté si le service ne répond pas, `PASSWORD_BREACH_CHECK=0` pour une
  instance sans accès sortant). Les messages proposent une phrase de passe. Les mots de passe existants ne sont
  pas invalidés : la règle vaut à la prochaine saisie.
- **Emails : un gabarit commun, un bouton par action, l'expéditeur de la marque (#194, #195, #196, #197, #198).**
  - Un layout HTML commun (`emails/_layout.html.twig`) : `lang="fr"`, 600 px, texte d'aperçu propre à chaque email,
    en-tête au nom et au logo de la marque (PNG, adresse absolue ; le nom seul pour un logo webp), pied avec
    signature, lien vers le site et « Vous recevez cet email parce que… ». Les versions texte ont le même pied.
  - Un bouton pour l'action principale (« Confirmer mon adresse », « Choisir un mot de passe », « Commencer le
    parcours », « Me connecter »), l'adresse en clair dessous ; des libellés pour les liens secondaires.
  - Confirmation d'achat : reçu et facture sur une ligne quand ils mènent au compte, `#achats` dans les deux
    versions, plus de lignes vides en double, destinataire avec son nom, date de paiement protégée, identité du
    vendeur (`LEGAL_*`) en pied quand elle est renseignée.
  - Un service `App\Mail\Sender` : un `MAILER_FROM` sans nom prend celui de la marque, et les emails aux apprenants
    répondent à l'adresse de contact. Objets harmonisés (« Choisissez un nouveau mot de passe sur … », le nom de
    la marque partout, l'instance dans l'alerte d'inscription) ; sans adresse de contact, l'avis de changement
    d'adresse renvoie aux mentions légales au lieu de « répondez à cet email ».
  - `EmailTemplatesTest` rend chaque gabarit dans ses variantes : mêmes liens en HTML et en texte, pas de lignes
    vides en double, langue et pied de page, marque blanche sans trace du moteur.
- **Polices préchargées.** Les pages du site annoncent (`<link rel="preload">`) les deux polices du haut de page,
  Newsreader et Instrument Sans, avec leur URL tirée du manifeste Vite : le titre s'affiche plus tôt, sans changer de
  police en cours de route. Une police que la marque de l'instance remplace n'est pas préchargée ; l'éditeur
  d'exercice n'en précharge aucune (#182).
- **Accueil : « Essayer » mène un visiteur à la Pratique.** Le premier chapitre d'un parcours demande un compte :
  le bouton ouvrait donc une page verrouillée. Il mène désormais au plus récent des exercices de Pratique, qui se
  joue sans compte ; un compte connecté, ou une instance sur invitation, garde le premier exercice du premier
  parcours (#166).
- **Connexion : retour à la page d'origine.** `/connexion?suite=/chemin` (chemin local uniquement) ramène après la
  connexion, et après un échec le formulaire s'en souvient. Les liens « Se connecter » d'un exercice verrouillé, du
  playground, de l'en-tête et du pied de page passent la page courante. Case « Rester connecté·e » : cookie signé de
  30 jours, invalidé par un changement de mot de passe. L'erreur de connexion est annoncée (`role="alert"`) (#174).
- **Playground : lecteurs d'écran.** Barre de statut et étape de démarrage en `role="status"`, résultat des tests
  dit en toutes lettres, état de chaque objectif en texte masqué, focus sur la réussite, écran de démarrage `inert`
  une fois estompé (#168).
- **Playground : se repérer et aller plus vite.** Le fil d'Ariane donne le chapitre, la place de l'exercice
  (« 3/5 ») et des flèches vers les exercices voisins ; le titre reste sur petit écran. `ExercisePayload` gagne
  `chapter` et `previous` (#170). Ctrl+Entrée (⌘ sur Mac) lance les tests, Ctrl+S enregistre le brouillon tout de
  suite, et le bouton ⌨ liste les raccourcis (#169).
- **Playground : démarrage.** Le premier téléchargement d'un environnement est annoncé comme tel ; un démarrage en
  échec propose « Réessayer » et « Lire la consigne » ; un exercice qui ne se charge pas dit pourquoi (session
  expirée, accès terminé, introuvable, serveur absent) au lieu d'un code HTTP (#172).
- **Accessibilité.** Focus clavier visible partout (`:focus-visible`), lien « Aller au contenu », objectifs marqués
  ✓ / ✕ en plus de leur couleur, `--accent-fill` et `--accent-text` pour un contraste AA (texte blanc sur les
  boutons principaux, liens sur fond sombre), `cursor: not-allowed` sur un bouton désactivé (#173).
- **Playground : la consigne, telle que la page publique la montre.** `ExercisePayload` gagne `instructionsHtml`,
  rendu par `LessonRenderer` : le code y est coloré et le titre de tête, qui répétait l'en-tête, disparaît. Le
  playground l'affiche (après DOMPurify) au lieu de refaire le rendu avec `marked` ; `instructions` reste envoyé
  en markdown (#171).
- **Finitions UX.** Les emojis décoratifs sont masqués aux lecteurs d'écran (`aria-hidden`), les boutons réduits à
  leur icône sur petit écran gardent leur libellé pour eux, et la liste des exercices dit l'état (« Réussi »,
  « Exercice final ») au lieu de « coche » ou « étoile ». Consulter la solution et réinitialiser passent par une
  boîte de dialogue du playground au lieu de `confirm()` / `alert()`, et une réinitialisation s'annule pendant dix
  secondes. `prefers-reduced-motion` couvre le démarrage et la réussite, qui arrive d'un petit rebond. La page
  d'erreur ne montre la requête (méthode, chemin) qu'en debug, et propose « Reprendre où j'en étais » (#176).

### Corrigé

- **Paiement : une contestation arrivée avant le paiement n'est plus ignorée.** Stripe n'ordonne pas ses
  événements : `charge.dispute.created` pouvait précéder `checkout.session.completed` (quelques secondes après le
  paiement). Ignorée, la contestation laissait ensuite le paiement ouvrir l'accès pour de bon. Sans achat payé, elle
  répond maintenant en erreur, et Stripe la renvoie une fois l'achat payé.
- **Chef de cohorte : un parcours en préparation que propose sa cohorte s'ouvre (#165).** Le chef le voyait dans
  `/cohorte` mais recevait une 404 sur sa page s'il n'était pas lui-même apprenant de la cohorte.
- **Fil d'Ariane des données structurées : un exercice titré comme son chapitre ne l'efface plus (#165).**
  `SchemaOrg::breadcrumb()` prend une liste de paires `[nom, adresse]`.
- **CI : une poussée sur main n'interrompt plus le déploiement de la préproduction (#164).** Sur main, un nouveau
  passage attend la fin du précédent au lieu de l'annuler : l'annulation tuait `deployer.sh` au milieu des
  migrations ou de `compose up`. Les PR gardent l'annulation du passage précédent.
- **Environnements des packs : l'archive est refaite quand ses sources changent (#162).** Une empreinte du contenu
  de la chaîne de dossiers (`extends:` compris, hors `vendor/`, `node_modules/`, `var/`) est notée à côté de
  l'archive ; quand elle change, `app:environnement:synchroniser`, le bouton de l'administration et
  `ENVIRONMENTS_AUTO_INSTALL` réempaquettent l'environnement. Jusqu'ici, l'apprenant téléchargeait l'ancien projet
  pendant que `content:check` vérifiait le nouveau. L'administration affiche « Sources modifiées : à
  réempaqueter ». Une archive faite avant cette version est réempaquetée une fois.
- **Runtimes : une exception du worker ne fait plus échouer tous les appels, et un démarrage ne bloque plus sans
  fin (#161).**
  - Une exception non rattrapée dans le worker après son démarrage (un `setTimeout` qui lève dans une route Nuxt)
    est journalisée ; les appels en cours aboutissent. Seul un échec avant la fin du démarrage (import cassé) les
    fait échouer, y compris ceux envoyés ensuite.
  - Le démarrage et la reprise après un redémarrage sont surveillés : sans signe de vie (progression, réponse)
    pendant 90 s, ils échouent avec un message (« … ne démarre pas : rechargez la page ») et la reprise émet
    `failed`. Une instanciation Wasm refusée (mémoire indisponible sur mobile) fait échouer le démarrage de PHP au
    lieu de le laisser en suspens.
  - L'URL `blob:` du worker de développement est libérée après sa création.
- **Playground : les tests voient toujours le dernier code, et un brouillon non enregistré se dit (#160).**
  - Les frappes partent vers le runtime en un seul lot (`writeFiles`) ; un « Lancer les tests » ou une requête
    pendant une écriture en cours l'attend, au lieu de tester l'ancien code. Un lot refusé reste en attente et part
    avec l'écriture suivante (le runtime rejoue de toute façon le lot entier après un redémarrage).
  - L'échec de l'enregistrement automatique du brouillon (session expirée, accès terminé) s'affiche dans la barre
    de statut au lieu de la seule console.
  - À la fermeture de la page (`pagehide`), le brouillon en attente part tout de suite (`fetch` avec `keepalive`) :
    les dernières frappes ne sont plus perdues.
- **Paiement : compte supprimé pendant un paiement ouvert, achat contesté (#158).**
  - Supprimer son compte ferme d'abord la session Stripe encore ouverte : plus rien ne peut y être payé.
  - Si Stripe n'a pas pu la fermer (paiement différé déjà lancé) et que le paiement aboutit, l'achat sans compte
    est remboursé automatiquement, sans l'email « votre accès est ouvert » ; si le remboursement échoue, une erreur
    critique demande de le faire depuis l'administration.
  - La page de remerciement d'un achat contesté dit « Paiement contesté » (accès suspendu le temps de la
    procédure) au lieu d'« Achat remboursé ».
- **Simulateur Docker : six écarts avec le vrai Docker (#159).**
  - Un montage `:ro` n'est plus contourné par `sed -i`, `find -delete` (ou `-exec`), `ln`, ni par le PHP du
    conteneur : « Read-only file system », et le fichier de l'hôte reste intact.
  - `env_file: .env` est trouvé (le point n'est plus retiré), et `../commun.env` garde son dossier parent.
  - `find` refuse un prédicat qu'il ne connaît pas (`find: unrecognized: …`, code 1) au lieu de l'ignorer puis
    d'appliquer `-delete` ; il gère `!`/`-not`, `-o`, les parenthèses, `-path`, `-mindepth`, `-empty`,
    `-exec … +` et plusieurs points de départ, et `-delete` ne vide plus un dossier plein.
  - `${VAR:?}` vide dans la dernière commande de `sh -c` arrête le conteneur avec le message du shell et le code 1,
    au lieu d'une erreur fatale du simulateur.
  - Un chemin absolu dans le PHP d'un conteneur (`/data/compteur.txt`) est celui du conteneur : un volume garde ce
    qui y est écrit. Limite : SQLite ouvre ses fichiers sans PHP, un DSN écrit en dur (`new PDO('sqlite:/data/…')`)
    n'est pas traduit ; passé par une variable d'environnement, il l'est.
  - `COPY sr* /x/` copie le contenu du dossier trouvé ; `COPY src/../composer.json /y/` est normalisé, sans
    jamais sortir du contexte.
- **Atelier : un enregistrement ne casse plus le chargement du contenu.** Un format invalide (faute de syntaxe YAML,
  liste écrite comme une valeur, objectif manquant…) n'est plus gardé sur le disque : les fichiers d'avant sont remis,
  l'éditeur affiche l'erreur et garde le travail (réponse 422). Jusqu'ici, il était écrit, et toutes les pages
  répondaient 500, atelier compris. Un titre avec « : », « [ » ou « # » est cité dans `exercise.yaml` au lieu de le
  casser ou d'y être tronqué ; une faute de syntaxe YAML et une liste mal écrite (`concepts`, `hints`, `editable`,
  `readonly`, `objectives`, `docs`, `requests`, `setup`, `mutants`) sont des erreurs de format signalées, plus des
  erreurs 500. Le premier exercice d'un chapitre vide s'ajoute ; une création ratée ne laisse ni dossier ni ligne dans
  `track.yaml`. Une frappe pendant l'enregistrement reste marquée « non enregistrée », et un aperçu de fiche arrivé en
  retard ne remplace plus le plus récent (#156).
- **Marque blanche : titres de secours.** Le sommaire de chapitre et les pages de notions écrivaient « Forelse » en
  dur dans leur titre de secours ; ils prennent le nom de la marque de l'instance (#182).
- **Comptes : les adresses email ne dépendent plus de la casse.** Inscrit en `Ada@example.test`, on ne pouvait
  pas se connecter en `ada@example.test`, le mot de passe oublié ne trouvait pas le compte, et une nouvelle
  inscription créait un second compte. Les adresses sont désormais enregistrées et cherchées en minuscules
  (connexion, mot de passe oublié, inscription, changement d'adresse, `app:admin`, `app:auteur`), et la base
  refuse deux adresses qui ne diffèrent que par la casse. La migration met les adresses existantes en
  minuscules ; si des comptes ne diffèrent que par la casse de leur adresse, elle s'arrête et les liste
  **sans rien fusionner** : gardez-en un par adresse, changez l'adresse des autres (ou supprimez-les) dans
  `/admin`, puis relancez le déploiement. Les liens de confirmation d'adresse envoyés avant la mise à jour à
  une adresse qui contenait des majuscules ne sont plus valables : demandez-en un nouveau depuis le compte.
- **Pratique : le code écrit sans compte n'est plus perdu à la connexion.** Il était envoyé à l'import, ignoré
  par le serveur, puis effacé du navigateur. Il est désormais repris dans le compte (#167).

### Sécurité

- **Vérification des exercices Nuxt : les tests ne voient plus les secrets de la plateforme.** Lancé par
  « Vérifier » dans l'atelier ou par `content:check`, le code de test d'un exercice Nuxt lisait dans
  `process.env` les variables de la plateforme (`DATABASE_URL`, `APP_SECRET`, clés Stripe et Anthropic…).
  Node tourne désormais sans elles, comme PHPUnit pour les exercices PHP.

## 2.3.0 — 2026-09-28

### Ajouté

- Environnement `symfony-8-2-dev` : Symfony 8.2.x-dev du 27 septembre, qui ordonne les écouteurs et les services
  taggés avec `before` / `after`. La complétion de l'éditeur connaît les écouteurs du noyau
  (`Symfony\Component\HttpKernel\EventListener\`), les cibles naturelles de ces contraintes.

### Modifié

- **Packs : `access` n'est plus validée.** La clé, dépréciée depuis la 0.8.0 et sans effet, n'est plus lue :
  `content:check` continue de signaler sa présence, quelle que soit sa valeur, et une valeur inconnue ne bloque
  plus le chargement du pack. Retirez-la de vos `exercise.yaml` : elle sera refusée à la 3.0. Côté moteur,
  `Exercise::$access` et l'énumération `App\Content\Access` disparaissent.

### Corrigé

- **Administration des cohortes : le mode de financement se lit.** La liste proposait « 0 » et « 1 » au lieu
  d'« Établissement » et « Apprenants ». La section du formulaire s'appelle désormais « Financement et accès ».
- **Auto-hébergement : une instance neuve démarre en 2.x.** L'image par défaut de
  `auto-hebergement/compose.yaml` et de `.env.example` était encore `:1`, une branche qui ne reçoit plus rien.
  Une instance existante qui a `APP_IMAGE=…:1` dans son `.env` y reste : passez à `:2` après avoir lu les
  changements cassants de la 2.0.0. `tools/release.sh` refuse désormais de publier une majeure que l'image par
  défaut ne suit pas.
- **Paiement différé refusé** (prélèvement rejeté) : l'achat restait « en attente » et l'apprenant ne pouvait
  plus repayer. Il est maintenant abandonné, et la page de retour propose de réessayer. Ajoutez l'événement
  `checkout.session.async_payment_failed` au webhook déclaré chez Stripe.
- **Limites de débit** (mentor, contact, emails, connexion…) : leurs compteurs repartaient à zéro à chaque
  redémarrage. Ils sont désormais dans la base (table `cache_items`, créée par migration), et les compteurs
  expirés sont purgés au démarrage.

## 2.2.0 — 2026-09-25

### Ajouté

- **Suivi des erreurs** (Sentry, ou GlitchTip qui parle le même protocole) : les exceptions non rattrapées
  des pages, des commandes et du worker arrivent avec leur pile, la version du moteur et le nom de
  l'instance (`SENTRY_ENVIRONMENT`). Seules les erreurs du serveur partent, pas les 404 ni les accès
  refusés ; rien qui désigne un utilisateur non plus (ni adresse IP, ni compte, ni contenu des
  formulaires). Désactivé tant que `SENTRY_DSN` est vide, le cas par défaut d'une instance
  auto-hébergée. `app:sentry:essai` lève une erreur volontaire pour vérifier le branchement.

## 2.1.0 — 2026-09-25

### Ajouté

- **Cinq événements dans la mesure d'audience** (`exercice-ouvert`, `tests-lances`, `exercice-reussi`,
  `indice-demande`, `solution-consultee`), avec l'identifiant de l'exercice et du parcours. Les pages vues
  disaient qui arrivait, jamais qui écrivait du code : c'est maintenant lisible dans *Events*. Rien de ce
  que l'apprenant écrit n'est transmis, et une instance sans mesure d'audience n'envoie rien.
- **Journaux d'accès du serveur web** : Caddy note chaque page demandée, en écartant les fichiers servis
  tels quels (build, images, archives d'environnement, traceur). C'est la seule façon de voir passer les
  robots des moteurs de recherche, qui n'exécutent pas le JavaScript et échappent donc à la mesure
  d'audience. La production limite ces journaux à cinq fichiers de 10 Mo (`deploy/compose.yaml`) ;
  `auto-hebergement/README.md` donne les commandes pour les lire.

- **Une page par version de framework dans la Pratique** (`/pratique/nouveautes/symfony-8-2`) : les exercices
  qui annoncent la même `version:` s'y retrouvent. « Les nouveautés de Symfony 8.2 » est ce qu'un développeur
  cherche dans un moteur de recherche, et il tombe ici sur des exercices à faire plutôt que sur un billet à
  lire. Rien n'y est obligatoire à écrire : la page se remplit quand un exercice paraît, et tant que personne
  n'a écrit son intro, elle annonce qu'elle ne liste pas toutes les nouveautés de la version — seulement celles
  qui ont un exercice. Une version qu'un seul
  exercice pratique n'a pas de page, comme une notion vue une seule fois ; un exercice programmé n'y entre pas
  avant sa parution, même pour un administrateur. Le groupement suit le rythme de chaque framework, déclaré
  par son profil : Symfony se range par version mineure (« Symfony 8.2 »), Laravel par version majeure
  (« Laravel 13 »), parce qu'une nouveauté y sort dans une mineure parmi vingt. La liste `/pratique` mène à
  ces pages, la pastille de version d'un exercice mène à la sienne, et le sitemap les porte.
- **Le texte d'une page de nouveautés se personnalise.** Par défaut il se compose des notions de ses exercices
  (« 6 exercices courts, autour de Form, Console et Validator »), si bien qu'aucune page n'est du gabarit et
  que deux pages ne se ressemblent pas — sans rien écrire. Un pack peut écrire la sienne dans
  `<pack>/versions/<version>.md` (du Markdown, sans titre) : elle remplace l'intro **et** la description pour
  les moteurs de recherche, et la page retire sa réserve sur l'exhaustivité, puisque l'auteur répond désormais
  de ce qu'elle promet. `content:check` signale une intro que rien n'affiche (faute de frappe dans le nom du
  fichier, ou version qu'un seul exercice pratique).
- **Trois brouillons de post LinkedIn, depuis l'atelier.** Un bouton sur la page d'un parcours et sur
  l'éditeur d'un exercice de Pratique — les deux objets du contenu qui ont une page publique — ouvre une
  page où le modèle écrit trois variantes sous trois angles : l'annonce, les coulisses d'une décision, et
  une notion expliquée pour de bon. Elles partent de ce qui est déjà écrit (résumé, chapitres, notions,
  consignes), pas d'une page blanche, et l'auteur peut donner une demande en une phrase (« insister sur
  les tests », « pour des devs qui sortent d'un bootcamp »). Chaque brouillon se retouche sur place, avec
  le compte de caractères que LinkedIn impose sous les yeux, puis se copie. L'atelier ne parle jamais à
  LinkedIn : pas d'API, pas d'OAuth, pas de jeton à renouveler — et rien n'est enregistré dans le pack, un
  post n'étant pas du contenu. Facultatif comme le reste de l'assistance : sans `ANTHROPIC_API_KEY`, le
  bouton n'apparaît pas.
- **`AI_MODEL_POST`** choisit le modèle des seuls brouillons de post. Écrire un texte qui partira sous le
  nom de l'auteur n'est pas relire du code : on peut vouloir ici un modèle plus fort sans le payer sur
  chaque revue du mentor. Vide (par défaut) : `AI_MODEL`, comme avant. Le reste de l'assistance ne
  change pas.

- **Les emails partent d'une file d'attente**, vidée par un nouveau service `worker` dans les `compose.yaml`
  (même image, mêmes réglages que `app`, `bin/console messenger:consume async`). Un serveur SMTP lent ou en
  panne ne bloque plus l'inscription ni le mot de passe oublié : l'email part à son retour, avec de nouvelles
  tentatives pendant deux heures, puis attend dans `messenger:failed:show`. La file est une table de la base
  (`messenger_messages`, migration jouée au démarrage), rien d'autre à installer. **Pour une instance
  auto-hébergée**, retéléchargez `compose.yaml` pour avoir le worker ; sans lui, rien ne change : par défaut
  (`MESSENGER_TRANSPORT_DSN=sync://`), les emails partent pendant la requête, comme avant. En dev, même chose ;
  `make dev-worker` sert à essayer la file.

### Modifié

- Les liens vers la page d'inscription portent `rel="nofollow"` : elle est déjà en `noindex`, les moteurs
  de recherche n'ont pas à la suivre.
- **La Pratique s'écrit sans compte.** Un visiteur ouvre l'éditeur, écrit son code, lance les tests et voit
  s'il a réussi — l'inscription n'est proposée qu'après, pour garder la progression. Elle était jusqu'ici
  demandée avant d'avoir rien montré, au moment exact où le visiteur est le plus motivé. Ses essais sont
  gardés dans son navigateur et remontent sur son compte s'il en crée un (mécanique déjà en place). Ce qui
  coûte ou engage reste fermé : le mentor (facturé sur la clé de l'instance), les retours et la progression
  en base répondent 401 sans compte. La consigne reste servie dans le HTML de la page, donc rien ne change
  pour les moteurs de recherche. Une instance sur invitation (`REGISTRATION_INVITE_ONLY=1` : école,
  entreprise, préproduction) garde la Pratique fermée comme avant.
- **L'image précharge les classes de Symfony** (`opcache.preload`) : environ 2 300 classes du framework et du
  conteneur sont chargées une fois au démarrage, au lieu d'être relues à chaque requête. Mesuré sur l'image
  (trois pages, `ab -c 4`) : +3 % de requêtes par seconde sur l'accueil, que les requêtes SQL dominent,
  +10 % sur `/pratique`, +22 % sur `/connexion` ; opcache occupe 15 Mo de plus, sur 128. Rien à faire côté
  instance : la liste des classes est écrite par le `cache:clear` du démarrage.
- **Les packs de contenu ne sont plus relus à chaque requête.** Leur chargement (tous les YAML et Markdown,
  validés) est gardé en cache entre les requêtes, et reste valable tant que chaque fichier et dossier lu garde
  sa date et sa taille : un pack déposé, modifié ou retiré se voit dès la requête suivante, sans redémarrage,
  et l'atelier le vide à chaque écriture. Mesuré sur l'image avec six packs (313 exercices), `ab -c 4` :
  l'accueil passe d'environ 8 à 71 requêtes par seconde, `/pratique` de 8 à 300, une page de parcours de 8 à
  130, un exercice de Pratique de 8 à 200.
- **Les tarifs des parcours sont lus en une requête**, au lieu d'une par parcours et par chapitre : la table est
  chargée d'un bloc et gardée le temps de la requête. Les places fondateur restantes de tous les parcours sont
  aussi comptées en une seule requête. L'accueil passe de trois requêtes SQL par parcours affiché à deux en tout,
  et la page d'un parcours ne lit plus qu'une fois les tarifs.
- **Chaque conteneur fait tourner ses journaux** (cinq fichiers de 10 Mo au plus), dans `deploy/` comme dans
  `auto-hebergement/` : seul `app` le faisait, et les journaux Docker des autres services grossissaient sans
  limite. Pour une instance auto-hébergée, `docker compose up -d` suffit à l'appliquer.
- **Un déploiement coupe le site deux fois moins longtemps.** Mesuré le 25/09/2026 : ~22 secondes, dont 10 à
  attendre l'arrêt des services `worker` et `empaqueteur`. Ces commandes PHP n'entendaient pas le `SIGTERM` de
  Docker, et Compose les arrêtait avant de redémarrer `app`, dont elles dépendaient. Elles s'arrêtent désormais
  aussitôt (`init: true`, et l'extension `pcntl`, installée dans l'image et chargée par ces seules commandes : le
  worker finit le message en cours), et en production elles ne dépendent plus d'`app`, puisque les migrations sont
  jouées avant. Le premier déploiement avec ce changement paie encore l'attente ; les suivants non. Pour une
  instance auto-hébergée, reprendre `compose.yaml` suffit.
- **Les migrations peuvent se jouer avant de redémarrer la plateforme** (`MIGRATIONS_AT_STARTUP=0`) : une
  migration en échec laisse alors l'ancienne version en service, au lieu de la remplacer par un conteneur qui ne
  démarre pas. La production le fait désormais (`deploy/deployer.sh` les joue avec la nouvelle image, dans un
  conteneur à part, puis bascule). Rien ne change pour une instance auto-hébergée : par défaut, elles sont
  toujours jouées au démarrage ; la commande pour les jouer à part est dans le README d'auto-hébergement.
- **Umami est épinglé en 3.4.0** au lieu de `postgresql-latest`, et un déploiement du moteur ne tire plus que
  son image : une nouvelle version d'Umami (qui migre sa base) ou de PostgreSQL n'arrive plus avec un commit du
  moteur. Monter de version devient un choix : changer le numéro dans `compose.yaml`, sauvegarder, puis
  `docker compose up -d umami`.
- **Le contrôle de santé de l'image interroge PHP et la base** : il appelle `/sante`, qui fait un `SELECT 1`,
  au lieu de l'API d'administration de Caddy, qui restait verte avec une base arrêtée ou un PHP qui ne démarre
  pas. Le conteneur passe donc en `unhealthy` dans ces cas-là, et `docker compose up --wait` échoue au lieu de
  déclarer le déploiement réussi. L'appel passe par une adresse interne au conteneur (`127.0.0.1:2020`), si bien
  qu'il marche quel que soit `SERVER_NAME`. `/sante` répond aussi sur l'origine de la plateforme (`ok`, ou 503
  sans détail), pour une sonde de disponibilité externe ; elle n'ouvre aucune session.
- **Un déploiement raté remet la version précédente** (`deploy/deployer.sh`, lancé par la CI sur le serveur) :
  si les conteneurs ne deviennent pas `healthy` ou si `/sante` ne répond pas de l'extérieur, l'image qui
  tournait avant est relancée, et le job reste rouge. Seule l'image revient, pas la base : une migration
  qui retire ou renomme une colonne doit donc se faire en deux déploiements. Le jeton du registre est aussi
  retiré du serveur quand le déploiement échoue, et plus seulement quand il réussit ; les secrets du job
  de déploiement passent par l'environnement au lieu d'être interpolés dans ses scripts.

### Corrigé

- **Une section `home` mal écrite dans `marque.yaml` est expliquée**, au lieu d'une erreur PHP (« Undefined
  constant ») : le message liste les sections acceptées (showcase, author, demo).
- **Simulateur Docker : un `compose.yaml` mal formé est signalé** (`yaml: line N: …`) au lieu de faire planter
  le simulateur, et **`id -u -n` donne le nom de l'utilisateur**, comme `id -un` et comme sur une vraie image.
  Trois défauts trouvés par l'analyse statique, désormais lancée en CI.
- **Le cache du simulateur Docker suit celui de BuildKit.** Modifier un `LABEL`, un `EXPOSE`, un `CMD`, un
  `ENTRYPOINT`, un `HEALTHCHECK` ou un `VOLUME` rejouait tous les `COPY` et `RUN` suivants : l'exercice
  enseignait un faux ordre des couches. Ces instructions n'entrent plus dans la clé de cache ; `ENV` et les
  `ARG` n'invalident que les `RUN` (qui les reçoivent tous, utilisés ou non), `USER` les `RUN` et les
  `WORKDIR`. Chaque règle a été relevée sur un vrai `docker build` (Docker 29.3) et fait l'objet d'un test.
- **Un `WORKDIR` créé après `USER` appartient à cet utilisateur**, comme avec BuildKit (dossiers parents
  compris ; un dossier existant garde son propriétaire). Le simulateur le créait en root, et un `RUN` qui y
  écrivait échouait avec « Permission denied », là où un vrai build réussit.
- **Un exercice s'ouvre plus vite.** L'éditeur (Monaco, 3,8 Mo) n'est plus importé avant tout le reste : il
  se télécharge pendant que PHP démarre, comme le relais de l'aperçu, qui attendait la fin du démarrage. Le
  projet de départ part au worker en un seul message (`writeFiles`, ajouté au contrat des runtimes) au lieu
  d'un par fichier. Mesuré sur un exercice Symfony, réseau bridé à 50 Mbit/s : 7,3 s → 6,6 s jusqu'à la
  première page de l'aperçu.
- **L'aperçu ne reste plus bloqué sans rien dire quand son Service Worker ne s'active pas.** Au bout de 10 s,
  il dit pourquoi (et tout de suite si le navigateur bloque les Service Workers, ou n'en a pas en navigation
  privée) ; il restait figé sur « Démarrage de PHP ». Une page d'aperçu injoignable est signalée au bout de
  20 s, et une erreur du relais survenue après le démarrage apparaît dans la console.
- **Une URL mal encodée (`/menu%`) donne une 400 dans l'aperçu PHP**, comme sur un vrai serveur, au lieu d'une
  500 qui affichait la pile d'appels du worker. Plus aucune erreur interne n'expose sa pile dans l'aperçu :
  elle reste dans la console de la plateforme.
- **L'aperçu PHP s'affiche sans attendre l'instance de tests.** Chaque écriture attendait que la seconde
  instance PHP, celle des tests, soit entièrement créée ; et cette création copiait tout le projet d'un seul
  bloc, pendant lequel le worker ne répondait à rien. Les écritures vont désormais dans l'aperçu tout de
  suite, et dans l'instance de tests seulement quand elle est prête (elle applique à sa création ce qu'elle
  a manqué) ; sa copie du projet rend la main au worker toutes les 50 ms. Mesuré sur `symfony-8` : les
  écritures du démarrage passent de 4,4 s à 0,2 s, la première page de l'aperçu arrive 4 s plus tôt, et
  l'instance de tests est prête 0,4 s plus tard qu'avant. Une écriture différée qui échoue n'est plus une
  promesse rejetée sans gestionnaire.
- **Une commande console ne remet plus le curseur au début d'un fichier qu'elle n'a pas changé.** L'éditeur
  ignore un contenu identique à celui qu'il affiche (son historique d'annulation est conservé).
- **Les workers traitent leurs messages un par un, dans l'ordre.** Leurs écouteurs `async` les traitaient en
  parallèle : une frappe arrivée pendant la notation par mutants était écrasée par la restauration du code
  d'origine, et l'instance de tests gardait l'ancien code ; une frappe arrivée pendant une commande console
  passait pour une modification de la commande. Le répartiteur, jusqu'ici copié dans les deux workers, devient
  `serveRuntime()` dans `@forelse/runtime-contract` : file d'appels, méthode vérifiée avant l'appel, typage du
  contrat de bout en bout (plus de transtypage), et transfert des corps de réponse du worker PHP au lieu d'une
  copie. Le battement de cœur passe hors de la file. Les requêtes de l'aperçu attendent désormais la fin d'un
  run de tests en cours.
- **Une boucle infinie ne fige plus l'exercice.** Un `while (true)` dans une route bloquait le worker (PHP
  comme Nuxt : `max_execution_time` ne s'applique pas sous wasm), et tout restait en attente, le bouton sur
  « Tests en cours… ». Le playground surveille désormais le worker par un battement de cœur : au bout de
  10 s sans réponse, il l'arrête, l'appel en cours échoue avec un message qui évoque une boucle infinie, et
  un worker neuf redémarre avec les fichiers du projet (et les commandes de préparation), sans recharger la
  page. Un worker lent mais vivant, pendant une notation par mutants, n'est pas concerné. Le contrat des
  runtimes gagne `onRestart()`, facultatif.
- **Deux onglets de paiement ne donnent plus deux achats payés.** Une nouvelle demande de paiement pour un
  parcours reprend la session Stripe encore ouverte de l'achat en attente, au lieu d'en ouvrir une seconde :
  Stripe n'encaisse qu'une fois par session. Si elle vient d'être payée, l'apprenant arrive sur la page de
  remerciement. Si elle a expiré, ou si le prix (ou les CGV) a changé depuis, elle est close chez Stripe et
  l'achat passe au nouveau statut « Abandonné » avant qu'un autre ne commence. Deux demandes simultanées
  (double clic) se suivent grâce à un verrou sur le compte. Un Stripe injoignable n'enregistre plus d'achat
  sans session.
- **Un événement Stripe en échec garde son erreur.** Un paiement confirmé pour une session sans achat fermait
  l'EntityManager avant que l'échec soit noté : l'événement restait en base sans message. Le message est
  désormais écrit à part, quelle que soit l'erreur.
- **`app:stripe:rejouer` ne s'arrête plus au premier événement en échec** : chacun est traité à part, et les
  suivants passent (ils échouaient tous avec « EntityManager is closed »).
- **L'XP d'une réussite n'est plus comptée deux fois, ni perdue.** Deux réussites simultanées (double clic,
  nouvel essai, deux exercices dans deux onglets) se suivent derrière un verrou sur le compte, et chacune relit
  l'XP et la progression une fois ce verrou obtenu. La seconde donnait jusqu'ici l'XP une deuxième fois, ou
  écrasait le total écrit par la première.
- **Le quota de places au prix fondateur n'est plus dépassé** quand plusieurs paiements sont lancés en même temps
  sur les dernières places. Un paiement en cours réserve sa place : le décompte compte désormais les achats en
  attente, en plus des achats payés, sauf celui de l'apprenant qui revient sur la page de paiement (il garde son
  prix). La réservation dure autant que la session Stripe, désormais limitée à une heure au lieu de 24 : passé
  ce délai, la place est rendue, et l'apprenant qui n'a pas payé recommence depuis la plateforme.
- **Une cohorte et les accès qu'elle ouvre s'enregistrent ensemble, ou pas du tout.** Les parcours choisis par
  un chef (ou dans l'administration), une inscription avec un code de cohorte, le changement de cohorte d'un
  apprenant : si l'ouverture des accès échouait, le reste était déjà enregistré. Une sélection de parcours
  restait sans ses accès, et un compte existait sans les parcours de sa cohorte, sans pouvoir se réinscrire
  puisque son email était pris.

### Sécurité

- **Le code Nuxt de l'apprenant ne peut plus appeler la plateforme avec sa session.** Le simulateur Nuxt évalue
  les routes `server/` dans un worker de l'origine de la plateforme, où `fetch('/api/…')` partait avec les cookies.
  Les scripts des workers sont désormais servis avec `connect-src` limité aux archives d'environnement et aux
  fichiers du build (`docker/Caddyfile`) : vérifié sous Chrome sur l'image, l'appel est refusé depuis le worker,
  et les exercices Nuxt, PHP et Docker démarrent, testent et affichent leur aperçu comme avant. Une instance
  derrière son propre serveur web doit poser le même en-tête sur `/build/assets/*worker*.js`.
- **Les codes d'invitation de cohorte ne se devinent plus.** Choisis à la main (« iut-2026 ») et essayables sans
  limite, ils ouvraient des comptes, et les parcours payants d'une cohorte financée par l'établissement. Une
  nouvelle cohorte reçoit une partie aléatoire de 10 caractères après la partie lisible (« iut-2026-k3m9x7q2pw »,
  sans caractères qui se confondent), et 10 codes inconnus en une heure depuis une adresse IP ferment les codes
  depuis celle-ci, bon code compris. **Les cohortes existantes gardent leur code** : pour celles qui financent des
  parcours, remplacez-le dans `/admin` → Cohortes et renvoyez le lien d'invitation.
- **La connexion se bloque après 5 échecs en 15 minutes** pour un même compte depuis une même adresse IP
  (`login_throttling`), même avec le bon mot de passe ensuite : contre la force brute et les mots de passe fuités.
- **Plus de redirection vers un autre site après l'inscription.** `?suite=/%09/site.tld` passait le contrôle du
  chemin local, et le navigateur, qui retire la tabulation, allait sur `//site.tld`. Le chemin de retour refuse
  désormais tout blanc et tout caractère de contrôle.
- **Changer l'adresse de son compte demande le mot de passe**, et l'ancienne adresse est prévenue une fois le
  changement confirmé. Sur un poste partagé ou avec une session volée, mettre son adresse, la confirmer puis
  réinitialiser le mot de passe suffisait à garder le compte et ses achats. Le pseudo, lui, se change toujours
  sans mot de passe.
- **Le coût du mentor a des plafonds.** Une demande envoie au plus 120 000 caractères au modèle (422 au-delà) ;
  le mentor demande une **adresse email confirmée** (428 sinon, avec le chemin pour la confirmer) ; au quota de
  40 appels par heure et par compte s'ajoutent 100 par adresse IP, et un budget de toute l'instance,
  `MENTOR_DAILY_LIMIT` appels par jour (500 par défaut), au-delà duquel il répond « revenez demain ». Un compte
  qui n'a jamais confirmé son adresse perd le mentor jusqu'à ce qu'il le fasse.
- **La revue de code du mentor attend la réussite de l'exercice.** Le modèle reçoit la solution de référence
  pour comparer : avant la réussite, du code qui lui demandait de la recopier obtenait la solution sans passer par
  « Voir la solution », donc sans perdre l'XP. L'API répond désormais 409 tant que l'exercice n'est pas réussi,
  sans appeler le modèle.
- **`ROLE_AUTEUR` est documenté comme un rôle d'administrateur sur des packs modifiables** : **Vérifier** lance
  les tests que l'auteur écrit avec l'utilisateur système de la plateforme, qui lisent alors sessions, secrets et
  variables d'environnement. En production, les `compose.yaml` montent les packs en lecture seule : l'atelier
  n'y écrit rien, et Vérifier ne lance que le contenu du dépôt (un test le vérifie). Le README, l'auto-hébergement,
  le choix des rôles dans `/admin` et `app:auteur` le disent désormais.
- **Installer un environnement n'exécute plus le code de son dépôt à côté des secrets.** `git clone` puis
  `composer install` (dont les greffons et les scripts de l'autoload tournent) se faisaient dans le conteneur
  `app`, qui porte les clés Stripe et Anthropic, `APP_SECRET` et l'accès à la base. Les `compose.yaml` ont
  un nouveau service **`empaqueteur`** (même image) : sans aucun de ces secrets, sur son propre réseau (Internet,
  mais ni la base ni les autres services), 1 Go et un processeur au plus. La plateforme ne fait plus que déposer
  la demande dans le volume `environnements` (`ENVIRONMENTS_BUILDER=empaqueteur`), et il la traite
  (`app:environnement:empaqueteur`) ; `ENVIRONMENTS_AUTO_INSTALL` passe aussi par lui. Sans ce service (un
  `compose.yaml` plus ancien), rien ne change : la plateforme empaquette elle-même. **Plafonds de ressources**
  sur `app` (1536 Mo, 512 processus), `worker`, `empaqueteur` et `umami`, réglables dans `.env`.
- **Les fichiers à télécharger d'un parcours sont réservés à ceux qui y ont accès.** `/telechargements` servait tout
  fichier de `DOWNLOADS_DIR` à n'importe quel compte connecté : l'archive d'un parcours payant revenait à un compte
  gratuit. Nouvelle clé `downloads:` de `track.yaml` : un fichier qu'un parcours déclare demande l'accès à tout ce
  parcours (403 sinon, 404 si le parcours est en préparation). Un fichier qu'aucun parcours ne déclare reste ouvert
  à tout compte connecté, comme avant. Un moteur plus ancien ignore la clé.
- **Un retour sur un exercice (« Un avis ? ») demande de pouvoir l'ouvrir**, comme les autres API d'un exercice :
  403 pour un chapitre fermé, 404 pour un parcours en préparation — la réponse ne dit plus quels exercices
  existent. Au plus 20 retours par heure et par compte.
- **L'import de la progression d'invité ne fait plus apparaître un parcours en préparation.** Il vérifiait l'accès
  à l'exercice mais pas la visibilité du parcours : importer un exercice d'un parcours caché le rendait visible
  (un parcours commencé s'affiche), et ouvert en entier s'il était gratuit. L'import fait désormais le même
  contrôle que les autres API d'un exercice, et refuse une liste de plus de 200 exercices.
- **Un remboursement ou une contestation bancaire ferment l'accès au parcours.** Le webhook Stripe ne traitait
  que les paiements : un achat remboursé depuis le tableau de bord de Stripe, ou contesté auprès de la banque,
  gardait son parcours ouvert à vie. `charge.refunded` (remboursement total ; un remboursement partiel laisse
  l'accès) note l'achat remboursé et révoque l'accès, comme le bouton de l'administration. `charge.dispute.created`
  passe l'achat en « Contesté » et révoque l'accès ; `charge.dispute.closed` le rouvre si la contestation est
  gagnée. **À faire chez Stripe** : ajouter ces trois événements au point d'entrée du webhook.
- **Politique de sécurité du contenu pour les scripts** (`script-src 'self' 'wasm-unsafe-eval'; object-src 'none';
  base-uri 'self'`) : un script injecté par une faille XSS, un attribut `onerror=` ou un script d'un autre site ne
  s'exécuteraient pas. Les pages du playground et de l'atelier y ajoutent `'unsafe-eval'`, dont le simulateur Nuxt
  a besoin pour compiler le code de l'apprenant ; le code de l'aperçu n'est pas concerné (servi par le Service
  Worker du bac à sable). Un traceur d'audience servi depuis un autre domaine est autorisé d'office. **En
  signalement seul pour commencer** (`CSP_REPORT_ONLY=1`, par défaut) : le navigateur envoie à `/csp-rapport`
  ce qu'il aurait bloqué, une ligne « CSP : … » par rapport dans les journaux ; `CSP_REPORT_ONLY=0` la rend
  bloquante. Vérifiée bloquante sur les pages du site, de l'administration et de l'atelier, et sur un exercice
  de chaque environnement (PHP, Symfony, Laravel, Docker, Nuxt) : aucune violation. Le seul script écrit dans
  une page (les boutons « Copier » de l'espace des chefs de cohorte) passe dans `public/js/copier.js`.
- **La déconnexion exige un jeton** (`logout.enable_csrf`) : un autre site ne peut plus déconnecter quelqu'un
  par un lien ou une image vers `/deconnexion`. Le lien du menu porte le jeton, et le navigateur l'annonce
  venu du site même.
- **Les exports CSV n'exécutent plus de formule** (`app:beta:feedback`, `app:beta:progress`) : un texte qui
  commence par `=`, `+`, `-`, `@`, une tabulation ou un retour chariot (un pseudo `=HYPERLINK(…)`, par exemple)
  est préfixé d'une apostrophe, et le tableur l'affiche comme du texte. Les nombres, négatifs compris, restent
  des nombres.
- **On ne peut plus savoir par le mot de passe oublié si une adresse a un compte.** La page était déjà la même
  dans les deux cas, mais le temps de réponse trahissait l'envoi de l'email. La requête ne fait plus que
  déposer la demande dans la file : le worker cherche le compte, crée le lien et l'envoie. Mesuré en local :
  22 ms avec compte, 21 ms sans (contre plusieurs centaines de millisecondes d'écart avec un envoi SMTP).
- **L'inscription ne dit plus « un compte existe déjà avec cet email »**, mais oriente vers la connexion et le
  mot de passe oublié, et le titulaire du compte reçoit un email (une fois par jour au plus) : quelqu'un a
  essayé de s'inscrire avec son adresse. Un email pris reste visible (un nouveau compte, lui, est connecté
  aussitôt), mais tester une liste d'adresses devient lent : après 10 refus en une heure depuis une adresse IP,
  plus aucune inscription n'aboutit depuis celle-ci. Les inscriptions réussies ne comptent pas, pour qu'une
  classe entière s'inscrive derrière la même adresse.
- **Les iframes de l'aperçu sont sous `sandbox`** (côté plateforme et côté bac à sable), sans
  `allow-top-navigation` : le code affiché dans l'aperçu ne peut plus rediriger la page de la plateforme.
  Scripts, formulaires, fenêtres modales, pop-ups et téléchargements restent permis, et `allow-same-origin`
  garde au relais son origine bac à sable, dont le Service Worker de l'aperçu a besoin.
- La méthode HTTP des requêtes d'exemple d'un exercice est insérée comme du texte, et non plus comme du HTML.


## 2.0.0 — 2026-09-21

Premier chantier de la marque blanche (voir [ANALYSE-MARQUE-BLANCHE.md](ANALYSE-MARQUE-BLANCHE.md),
« niveau 2 ») : **l'habillage**. Ce qui parlait de Forelse en dur dans le moteur devient de la
configuration montée à côté des packs. Une instance change de nom, de couleurs, d'images et de pages
sans fork, sans reconstruire l'image, et sans rien avoir à republier au titre de l'AGPL — parce qu'elle
ne modifie pas de code. Les instances existantes ne changent pas : sans dossier de marque, tout reste
tel quel.

### Cassant

- **Un pack doit accepter le moteur 2.** La contrainte `moteur:` d'un `pack.yaml` est vérifiée au
  chargement : un pack resté en `^1.x` n'est plus chargé du tout, et la plateforme ne sert plus son
  contenu. Élargissez la borne haute (`'^1.0'` → `'>=1.0 <3'`) **avant** de mettre le moteur à jour —
  une contrainte élargie fonctionne avec le moteur 1 comme avec le 2, l'inverse n'est pas vrai. Les
  packs de Forelse le sont déjà.
- **L'empaquetage des environnements a déménagé** : `tools/build-env.sh` et `tools/build-completion.php`
  deviennent `environments/bin/build-env.sh` et `environments/bin/build-completion.php`. Tout ce qui
  concerne les environnements vit désormais dans `environments/`, prêt à partir dans son propre dépôt.
  Une intégration continue qui appelait l'ancien chemin doit suivre.
- **Les simulateurs ont quitté `tools/`** : `tools/docker-sim` devient `packages/simulateur-docker` et
  `tools/nuxt-sim` devient `packages/simulateur-nuxt`. Le dépôt Composer `path` des environnements
  Docker et les dépendances du playground pointent sur les nouveaux chemins.

### Ajouté

- **Identité de l'instance** (`BRANDING_DIR`, `/marque` dans l'image) : un dossier monté qui contient
  `marque.yaml` et ses images. Il habille l'en-tête, le pied de page, les `<title>`, la barre de
  l'éditeur, les tableaux de bord, **les emails** (confirmation d'adresse, mot de passe oublié, achat,
  alerte d'inscription), les balises Open Graph et les données structurées. Clés : `name` (obligatoire),
  `chip`, `title`, `tagline`, `url`, `logo`, `icon`, `share`, `colors`, `fonts` et `home`. Exemple
  commenté à copier dans [examples/marque/](examples/marque/marque.yaml), guide dans le
  [README](README.md#thèmes) et dans
  [auto-hebergement/README.md](auto-hebergement/README.md#vos-thèmes).
- **Règle « tout ou rien »** : dès qu'un `marque.yaml` existe, plus rien de la marque du moteur n'est
  servi — ni le nom, ni le logo, ni la favicon, ni l'image de partage, ni les trois sections d'accueil
  qui parlent de la Taverne du Dragon Ivre et de l'auteur de Forelse. Une instance ne peut pas se
  retrouver à afficher une marque qui n'est pas la sienne parce qu'elle a oublié une clé. Elle déclare
  les siennes sous `home.showcase`, `home.author` et `home.demo` ; non déclarée, une section n'apparaît
  pas et la page reste cohérente sans elle.
- **Couleurs et polices** (`colors`, `fonts`) : les variables CSS du thème clair, posées après la feuille
  de styles. Les valeurs sont vérifiées à la lecture (hexadécimal, pile de polices) — rien de ce fichier
  ne peut refermer la balise `<style>`. Une valeur mal écrite ou une clé inconnue **arrête la page** avec
  un message qui dit quoi corriger : une instance à moitié habillée serait pire qu'une erreur franche.
  Le thème sombre de l'éditeur reste celui du moteur.
- **Images de marque** servies sur `/marque/logo`, `/marque/icon` et `/marque/share`, avec la date du
  fichier dans l'URL : une image remplacée change d'URL. Le nom du fichier vient du manifeste, jamais de
  l'URL, et un chemin y est refusé. Une instance qui ne déclare pas d'`icon` n'affiche **aucune** icône
  d'onglet, plutôt que celle du moteur que le navigateur serait allé chercher sur `/favicon.ico`.
- **Thème sombre de l'éditeur** (`editor:`) : l'éditeur d'exercice et l'atelier suivent eux aussi la
  marque. Palette déclarée à part du thème clair et jamais déduite de lui — une couleur claire assombrie
  automatiquement, c'est un contraste perdu au hasard. Absente, celle du moteur reste.
- **Gabarits de l'instance** : un fichier Twig déposé dans `<marque>/templates/` remplace celui du moteur
  qui porte le même nom (`home.html.twig`, `_footer.html.twig`, `legal/notice.html.twig`…). C'est
  l'échappatoire de l'habillage : ce que `marque.yaml` ne règle pas se réécrit sans toucher au moteur. En
  production, les gabarits sont compilés une fois : redémarrez le conteneur après en avoir déposé un.

- **Un profil par runtime** (`platform/src/Content/Framework/`) : ce que le moteur sait d'un framework —
  nom, console, dossiers du projet et du code, caches, dossiers masqués, racines de namespace, lanceur de
  tests, paquet dont la version fait foi, langages des fiches, conventions données au modèle — est
  déclaré **une fois**, dans une classe par framework. C'était la même connaissance recopiée dans une
  dizaine d'endroits : un `match` dans le vérificateur, un autre dans chaque rédacteur, une table de
  libellés dans un contrôleur, quatre tables de plus dans le playground. Le navigateur **reçoit**
  désormais le profil dans la charge utile de l'exercice au lieu de le réécrire ; il ne garde que ce qui
  est du code (le worker, les snippets, le script de la console).

  Ajouter un framework, c'est fournir un `FrameworkProfileProvider`, découvert par son étiquette de
  service — pas retoucher une énumération fermée et neuf `match`. C'est la moitié serveur du contrat
  d'un paquet de plateforme (voir [ANALYSE-MARQUE-BLANCHE.md](ANALYSE-MARQUE-BLANCHE.md), « niveau 3 ») ;
  le contrat reste jeune et bougera tant qu'un paquet tiers ne l'aura pas essayé.

- **Tout ce qui concerne les environnements est réuni dans `environments/`** : les projets de base, et
  désormais leur empaquetage (`bin/build-env.sh`, `bin/build-completion.php`, qui vivaient dans
  `tools/`). Le dossier ne dépend d'aucun code du moteur, et le moteur n'y entre que par deux portes :
  la variable `ENVIRONMENTS_DIR` et ce script. Il est prêt à partir dans son propre dépôt ; ce qu'il
  restera à faire ce jour-là est écrit dans [environments/README.md](environments/README.md).

  `build-env.sh` sans argument empaquette **tous** les environnements (un dossier en est un s'il
  contient un `environment.yaml`, comme un pack en est un s'il contient un `pack.yaml`), et sa sortie se
  choisit par argument ou par `ENVIRONMENTS_OUT` au lieu d'être clouée au `public/` du moteur.

  Les simulateurs Docker et Nuxt **restent** dans `tools/` : ce sont des runtimes, ce que le moteur
  fournit pour exécuter un projet, pas des projets. `environments/docker` dépend du premier comme d'une
  bibliothèque, ce qui deviendra une contrainte de version le jour de l'extraction.

- **Fusionner des environnements** : `extends:` dans `environment.yaml`. Un environnement en prolonge un
  autre et ne porte plus que sa différence — le projet joué est la superposition de la chaîne, du plus
  général au plus particulier. `symfony-8-app` passe de 45 fichiers à 26, `symfony-8-doctrine` de 33 à
  14, sans qu'un seul octet du projet servi à l'apprenant ne change.

  Les clés d'`environment.yaml` s'héritent (`php`, `framework`, `cache`), sauf `title`. `vendor/`, lui,
  ne se superpose pas : il vient du seul dossier de la chaîne qui déclare un `composer.json`, sinon les
  paquets qu'un enfant a retirés traîneraient dans le projet. Un environnement qui n'ajoute aucune
  dépendance n'a donc ni `composer.json` ni `composer.lock` à porter. Une chaîne qui tourne en rond ou
  une base introuvable arrêtent le chargement en nommant le coupable.

  C'est le mécanisme qui rendra un décor de pack abordable : « le Symfony complet, plus mes trois
  entités » se dira en quelques fichiers au lieu d'une copie de squelette.

- **Installer un environnement depuis un dépôt Git**, depuis `/admin` → **Environnements** ou par
  `bin/console app:environnement:installer <adresse> [--ref=<branche>]`. Un environnement d'exécution
  n'a plus à vivre dans ce dépôt : le moteur clone, vérifie, empaquette (archive et index de complétion)
  et le rend disponible aux exercices, sans reconstruire l'image. C'est, pour les runtimes, ce que
  `CONTENT_PACKS_PATHS` est au contenu et `BRANDING_DIR` à l'habillage — et c'est la porte par laquelle
  `environments/` pourra partir dans son propre dépôt.

  **Le dépôt se nomme lui-même** : l'identifiant vient de l'`id:` de son `environment.yaml`, jamais de
  l'adresse ni de l'administrateur, et un identifiant déjà porté par un environnement du moteur est
  refusé — un environnement installé n'en masque aucun autre. `extends:` traverse les dépôts : un
  environnement installé peut prolonger `symfony-8` sans emporter de `vendor/`.

  L'installation dure des minutes : la page la lance en tâche de fond et rend la main. L'état vit sur
  disque, donc un rafraîchissement suffit à voir où elle en est, même après un redémarrage du conteneur,
  et un échec reste affiché avec la sortie de `git` ou de `composer` jusqu'à ce qu'on l'efface.
  **Mettre à jour** rejoue l'installation depuis l'adresse enregistrée ; **Retirer** supprime
  l'environnement et ses archives.

  ⚠️ **Empaqueter exécute le code du dépôt sur ce serveur** (`composer install`, ses scripts et ses
  greffons) : même confiance que pour un pack passé à `content:check`. La page est réservée aux
  administrateurs ; seules les adresses `https://` sont acceptées (ni `file://`, ni `git@`, ni `git://`) ;
  `ENVIRONMENT_SOURCES_ALLOWLIST` restreint les hôtes ; le clone est superficiel, minuté et plafonné en
  taille avant toute exécution ; aucune commande ne passe par un shell. Une instance qui n'en veut pas
  laisse `INSTALLED_ENVIRONMENTS_DIR` vide : la fonctionnalité est absente et la page le dit. Guide dans
  [auto-hebergement/README.md](auto-hebergement/README.md#ajouter-un-environnement-dexécution).

- **Un pack porte son environnement** : `<pack>/environments/<id>/environment.yaml`, à côté de ses
  parcours. Rien à déclarer, rien à installer — le moteur le trouve du seul fait que le pack est monté.
  Un décor appartient au contenu qui le met en scène : il se déplace avec lui, se versionne avec lui, et
  disparaît avec lui. `extends: symfony-8` fonctionne depuis un pack, ce qui rend « le Symfony complet,
  plus mes trois entités » tenable en une poignée de fichiers.

  Il reste à l'empaqueter (`composer install`, archive, index de complétion) :
  `app:environnement:synchroniser` s'en charge, comme pour un environnement venu d'un dépôt, et les
  archives vont dans `INSTALLED_ENVIRONMENTS_DIR`, hors de l'arborescence publique. Un pack ne peut pas
  s'approprier un identifiant déjà pris : déclaré deux fois, le chargement s'arrête en nommant les deux
  dossiers.

- **Un runtime s'ajoute en installant un paquet**, sans modifier un fichier du moteur. Un paquet déclare
  `{"forelse": {"runtime": "…", "vite": "…"}}` dans son `package.json` ; le playground parcourt ses
  dépendances au build, trouve ceux qui portent ce champ et les enregistre seuls. Aucune liste à tenir
  à jour, aucun `if` à rallonger. Le navigateur restant un bundle, il faut toujours **reconstruire** le
  playground — mais plus rien à y modifier. C'est le niveau 3 de
  [ANALYSE-MARQUE-BLANCHE.md](ANALYSE-MARQUE-BLANCHE.md), côté navigateur ; côté serveur, l'étiquette de
  service `app.framework` jouait déjà ce rôle.

  Deux paquets naissent de là :

  - **`@forelse/runtime-contract`** : ce qu'un runtime doit remplir et ce que le moteur lui fournit —
    le `Runtime`, le protocole du worker, le profil du framework, le manifeste, et la plomberie
    `WorkerRuntime` que les deux côtés partagent. Ni le moteur ni un runtime n'ont plus à connaître
    l'autre.
  - **`@forelse/simulateur-nuxt`** (l'ancien `tools/nuxt-sim`, désormais `packages/simulateur-nuxt`)
    porte son runtime, son worker et ses greffons Vite. `playground/vite.config.ts` ne nomme plus Nuxt
    nulle part, et les 192 fichiers du simulateur ne sont plus une dépendance en chemin relatif du
    moteur. L'archive produite est **identique au bit près** à celle d'avant l'extraction.

  Le runtime PHP livré avec le moteur est écrit comme le serait un paquet tiers : même manifeste, même
  enregistrement. `FrameworkId` cesse d'être une énumération fermée — un framework apporté par un tiers
  n'a pas à figurer dans une liste du moteur.

  **Le lanceur de tests côté serveur** suit la même règle. `content:check` rejoue les tests d'un
  exercice avec le même runner que le navigateur ; un framework dont les tests ne sont pas du PHPUnit
  déclare désormais `testModule` dans son profil — un spécificateur de paquet
  (`@forelse/simulateur-nuxt/tests`), jamais un chemin. Le moteur le fait résoudre par Node depuis
  `playground/` : il ne sait ni où ce paquet est installé, ni qu'il existe. `ExerciseChecker` ne nomme
  plus Nuxt.

  **Les simulateurs rejoignent `packages/`** : `tools/nuxt-sim` devient `packages/simulateur-nuxt`,
  `tools/docker-sim` devient `packages/simulateur-docker`. `tools/` ne garde que `release.sh`. Le
  dossier dit maintenant ce qu'il contient : ce qui peut vivre hors du moteur. 280 fichiers de moins
  dans l'arborescence du moteur proprement dit, pour six fois la taille du playground.

  Le simulateur Docker reste une **bibliothèque du runtime php-wasm**, pas un runtime : il est chargé
  dans PHP, et `environments/docker` en dépend par un dépôt Composer `path`. Son extraction passera par
  Composer, le jour où `forelse/simulateur-docker` sera publié.

- **Un registre de runtimes** : le playground résout le runtime par une table
  (`playground/src/runtime/registry.ts`) au lieu d'un `'nuxt' === framework.id ? … : …`. Le profil du
  framework déclare `runtime` (`php-wasm`, `nuxt-sim`, ou un runtime ajouté) ; le navigateur le reçoit
  dans la charge utile et va chercher la fabrique correspondante. Un runtime s'enregistre en une ligne,
  depuis son propre module.

  Le profil déclare aussi deux choses que le navigateur devinait : `snippets` (les familles d'extraits
  que l'éditeur propose — « php », « laravel », « docker ») et `consoleAliases` (les préfixes tolérés
  au début d'une commande : `php bin/console …`, `artisan …`, `docker-compose up` devenant
  `compose up`). L'éditeur et la console ne comparent plus aucun identifiant de framework. Le worker
  PHP non plus : il refuse un environnement dont le `runtime` n'est pas le sien, au lieu de nommer Nuxt.

  Restent dans le worker PHP deux branches `docker` — le script HTTP du simulateur et le routage de ses
  requêtes. Elles y sont à leur place : le simulateur Docker **est** servi par `php-wasm`, c'est une
  affaire interne à ce runtime, pas un couplage du moteur.

### Modifié

- **Le premier chapitre demande un compte.** Il reste gratuit — rien à acheter — mais il ne se joue plus
  en visiteur : l'éditeur, l'exécution du projet et les tests s'ouvrent une fois le compte créé. La page
  de l'exercice reste publique et indexable (consigne, notions, fil d'Ariane) et propose de créer un
  compte ou de se connecter, au lieu de proposer le parcours à l'achat. Conséquences : plus de
  progression d'invité dans le navigateur (celle qui y est déjà est reprise à la première connexion),
  et le discours du site (accueil, fiche parcours, CGV, confidentialité, page écoles) dit désormais
  « gratuit avec un compte » plutôt que « gratuit, sans compte ».
- Les **tarifs de cohorte** ne sont plus des paramètres du conteneur mais des variables d'environnement
  (`COHORT_UNIT_PRICE`, `COHORT_TIERS`, au format « effectif:pourcentage ») : une instance a ses prix
  sans reconstruire l'image. Les valeurs par défaut sont inchangées (30 €, puis 70 % à partir de 10 et
  50 % à partir de 30).
- L'atelier échafaude les tests d'un nouvel exercice Symfony dans `tests/Exercice/` (`App\Tests\Exercice`)
  au lieu de `tests/Taverne/` : le squelette servait à tous les packs, il ne porte plus le nom du fil
  rouge d'un seul. Les exercices existants ne sont pas touchés.
- Le message affiché après un changement de mot de passe ne souhaite plus la bienvenue « à la taverne ».
- L'atelier refuse désormais de faire **rédiger** un exercice pour un framework dont le profil ne déclare
  pas de conventions (Nuxt aujourd'hui), et le dit. Il produisait jusqu'ici un brouillon écrit avec les
  conventions de Symfony, en annonçant au modèle une « formation Symfony ».
- L'environnement d'un exercice porte le profil de son framework et non plus son seul identifiant
  (`Environment::$framework`). Détail interne : le code du moteur n'est pas une API publique.
- `ENVIRONMENTS_DIR` accepte désormais **plusieurs** dossiers séparés par des virgules, lus dans l'ordre,
  comme `CONTENT_PACKS_PATHS` : ceux du moteur, puis ceux que l'instance installe. Un identifiant déclaré
  deux fois arrête le chargement en nommant les deux dossiers, plutôt que d'en masquer un au hasard. Une
  valeur unique continue de fonctionner telle quelle.
- Les archives d'environnement (`<id>.zip`, `<id>.completion.json`) sont servies par `/envs/<fichier>`,
  qui reste un fichier statique pour celles du moteur et passe par un contrôleur pour celles des
  environnements installés — hors de l'arborescence publique. Les URL et la mise en cache ne changent pas.
- Le halo derrière l'enseigne du fil rouge (`.lp-candle`, la bougie de la taverne) devient `.lp-sign-glow`
  et prend la seconde couleur de la marque au lieu d'un or codé en dur.

### Corrigé

- `build-env.sh` : une base introuvable (`extends:` pointant sur un environnement absent) **n'arrêtait
  pas l'empaquetage**. L'archive partait sans sa base — un Symfony sans Symfony dedans — avec un code de
  sortie 0 et une seule ligne sur la sortie d'erreur. En cause, une subtilité de bash : `set -e` est
  désactivé dans une fonction appelée depuis une liste `&&`, ce qui était le cas de la résolution
  récursive de la chaîne. Les échecs sont désormais traités explicitement. Corollaire du même défaut :
  la chaîne repartait avec un maillon vide, et `cp -a "$dossier/."` devenait `cp -a "/."` — la racine du
  serveur recopiée dans un dossier temporaire. Un garde-fou s'y ajoute.
- `build-env.sh` : un environnement qui **prolonge une base sans `composer.json`** (un projet Nuxt, ou
  un socle qui n'apporte que des fichiers) n'empaquetait que ses propres fichiers — la superposition
  était sautée avec l'installation des dépendances. La chaîne se superpose désormais dans tous les cas ;
  seuls Composer et l'index de complétion sont omis quand il n'y a pas de PHP à installer. Aucun
  environnement livré n'était concerné : c'est le cas qui attendait le premier décor de pack.
- L'état d'un environnement installé (`.forelse.json`, qui porte l'adresse du dépôt et donc le jeton
  d'un dépôt privé) n'est plus empaqueté dans l'archive téléchargée par les apprenants. Les adresses
  affichées dans l'administration sont elles aussi expurgées de leurs identifiants.
- `build-env.sh` n'utilise plus `mapfile`, une nouveauté de bash 4 : macOS ne livre que le 3.2 en
  `/bin/bash`, et l'empaquetage y échouait à la première chaîne d'environnements — donc `make install`
  ne produisait aucune archive. Invisible depuis l'intégration continue, qui tourne sous Linux.
- Le lanceur de tests d'un runtime est de nouveau trouvé quand le **chemin du projet contient une
  espace** : `import.meta.resolve` répond une URL percent-encodée, que `parse_url` ne décode pas.
- `EnvironmentAdminTest` crée le dossier `INSTALLED_ENVIRONMENTS_DIR` qu'il vérifie, au lieu de le
  supposer monté : rien ne le crée sur un dépôt fraîchement cloné.


## 1.4.0 — 2026-09-21

### Ajouté

- **Un sommaire public par chapitre**, `/parcours/<parcours>/chapitre/<chapitre>/sommaire` : ce que le
  chapitre fait apprendre, ses notions, et une entrée par exercice avec le besoin qu'il pose. C'est le
  niveau qui manquait entre un parcours et ses exercices — un parcours de 74 exercices n'avait qu'une page
  pour les annoncer tous, et chaque page d'exercice ne ramenait qu'à elle. Rien de ce qui résout un
  exercice n'y figure, pas même le texte des objectifs, que des tests vérifient. La **fiche de cours** du
  chapitre ne bouge pas : même adresse, toujours réservée à qui a réussi le chapitre.
- **Des pages de notions**, `/notions` et `/notions/<notion>` : les `concepts:` que les packs déclarent
  déjà ne servaient qu'à afficher des pastilles. Ils deviennent des pages, qui rapprochent un exercice de
  parcours d'un exercice de Pratique paru des mois plus tard — et qui répondent à ce qu'un visiteur cherche
  réellement (« Boucle Twig »), là où le titre d'un exercice ne répond à aucune requête. Une notion vue sur
  un seul exercice ne relie rien : elle reste une pastille, sans page à elle. Aucune clé de pack à ajouter,
  et un pack qui ne déclare aucun `concepts:` n'a simplement pas ces pages.
- La page publique d'un exercice mène aux **autres exercices de son chapitre**, à son sommaire et au
  parcours ; son fil d'Ariane passe désormais par le chapitre.
- **Environnement `securite-boutique`** : la boutique volontairement vulnérable de la Brasserie Lacombe
  (Symfony 8.1 — Security, Doctrine SQLite, Form, Serializer, Monolog), support du parcours « Sécuriser une
  application Symfony ».
- **`/telechargements/<fichier>`** sert les archives déposées par l'intégration continue du dépôt de
  contenu dans `DOWNLOADS_DIR` (nouvelle variable, `var/downloads` par défaut), réservé aux comptes
  connectés. Par exemple l'archive de la boutique vulnérable ci-dessus.

### Modifié

- Le **title** d'un exercice et d'un sommaire de chapitre est mené par ses notions, puis fermé par son
  libellé narratif : « Les prix en pièces d'or – exercice Symfony : Boucle Twig » devient « Boucle Twig en
  Symfony – exercice : Les prix en pièces d'or ». C'est la notion que l'on cherche dans un moteur ; le
  libellé ferme le titre parce que seul il distingue deux pages d'une même notion. Un `seo_title` saisi
  dans l'administration passe toujours avant.
- Le sitemap gagne les sommaires de chapitre et les pages de notions : sur le contenu de Forelse, il passe
  de 92 à 143 adresses.

## 1.3.0 — 2026-09-18

### Ajouté

- Mesure d'audience, facultative et éteinte par défaut : [Umami](https://umami.is) tourne à côté de
  l'instance, dans ses propres tables du PostgreSQL déjà là. Sans cookie ni adresse IP conservée : rien à
  faire accepter par un bandeau de consentement, et rien qui parte chez un tiers. Le traceur est servi par
  le site lui-même (`/mesure/traceur.js`, que Caddy relaie à Umami avec son point de collecte), donc dans
  la même origine que les pages : un bloqueur de publicités n'y voit pas un traceur tiers, et seuls ces
  deux chemins sont exposés — ni le tableau de bord, ni l'API d'administration. `ANALYTICS_SCRIPT_URL` et
  `ANALYTICS_WEBSITE_ID` vides, le cas par défaut : aucune balise n'est posée. Le bac à sable, qui n'hérite
  pas du gabarit du site, n'est jamais mesuré, et la page « Vie privée » décrit d'elle-même ce qui est
  compté dès que la mesure est active. Le tableau de bord d'Umami n'est publié que sur la boucle locale
  du serveur et se consulte par un tunnel SSH ; `ANALYTICS_SERVER_NAME` lui donne un nom d'hôte public
  si on le souhaite, mot de passe changé d'abord. Mise en route dans
  [auto-hebergement/README.md](auto-hebergement/README.md#savoir-qui-visite-le-site).

### Corrigé

- Environnement Laravel : tout test de fonctionnalité qui envoyait un `POST`, `PUT`, `PATCH` ou `DELETE` sur
  une route du groupe `web` répondait 419 (« CSRF token mismatch ») dans le navigateur, alors qu'il passait en
  PHPUnit natif. Laravel n'exempte les tests de la vérification CSRF que si `runningInConsole()` **et**
  `runningUnitTests()` sont vrais ; or le premier se déduit de `PHP_SAPI`, qui vaut `wasm` sous php-wasm, ni
  `cli` ni `phpdbg`. Le `APP_ENV=testing` déjà forcé dans `phpunit.xml` ne couvrait donc que la moitié de la
  condition. `APP_RUNNING_IN_CONSOLE=true` y est ajouté, ce qui aligne le navigateur sur PHPUnit natif — où
  cette valeur est vraie de toute façon — sans toucher à l'aperçu, qui continue de vérifier le jeton pour de
  vrai (l'exercice « Le premier garde-fou » du parcours Laravel en dépend). À refaire suivre aux instances
  auto-hébergées : l'archive de l'environnement est reconstruite (`tools/build-env.sh laravel-13`).
  `content:check` ne pouvait pas voir ce décalage, puisqu'il exécute les tests en PHP natif.

## 1.2.2 — 2026-09-18

### Corrigé

- Playground : la correction de la 1.2.1 était incomplète — le rappel d'un exercice déjà réussi appelait
  d'autres fonctions déclarées plus bas, et l'exercice restait bloqué sur « Démarrage de PHP ». Ce rappel
  est maintenant posé une fois tout déclaré, à la fin de la mise en place.
- Playground : une erreur pendant la mise en place s'affiche à la place de l'écran de démarrage, au lieu
  de le laisser tourner indéfiniment.

## 1.2.1 — 2026-09-18

### Corrigé

- Playground : un exercice déjà réussi dont la revue de code avait été enregistrée n'ouvrait plus du tout
  — l'écran restait sur « Démarrage de PHP », faute d'une fonction appelée avant sa déclaration
  (`ReferenceError`). Le rappel de réussite affiche de nouveau la revue.

## 1.2.0 — 2026-09-18

Une mineure : le simulateur Nuxt connaît les garde-fous d'une application (middlewares, cookies, page
d'erreur, `<head>`) et sait faire écrire ses tests à l'apprenant, composants compris. Les packs existants
fonctionnent sans changement ; un pack dont les exercices utilisent l'environnement de test `nuxt`
(`tests/nuxt/`, `mountSuspended`, `registerEndpoint`, `mockNuxtImport`) exige `moteur: '^1.2'`.

### Ajouté

- **Simulateur Nuxt, les garde-fous d'une application**, vérifiés contre un vrai Nuxt 4.5.2.
  - Middlewares de route de `app/middleware/` (nommés, globaux, écrits dans `definePageMeta`), `navigateTo`,
    `abortNavigation` et `addRouteMiddleware`, côté serveur (redirection 302 ou `redirectCode`) comme dans le
    navigateur.
  - Middlewares serveur de `server/middleware/`, cookies de h3 (`getCookie`, `setCookie`, `deleteCookie`,
    `parseCookies`) et `useCookie`.
  - Page d'erreur `app/error.vue` rendue comme par `nuxi dev` (requête interne `/__nuxt_error`, statut de l'erreur),
    avec `showError`, `clearError` et `useError` ; les erreurs d'une route serveur demandée par un navigateur y passent
    aussi. Sans `app/error.vue`, la page d'erreur reste une page minimale.
  - `<head>` produit par unhead (la bibliothèque de Nuxt) : `useHead`, `useSeoMeta`, `app.head` de `nuxt.config`
    (`titleTemplate`, `htmlAttrs`…), mis à jour dans le navigateur à chaque navigation.
  - Le journal de développement transmis à la page reprend aussi les sorties de la console pendant le rendu
    (avertissements de vue-router, `console.log` d'une page).
- **Environnement de test `nuxt`** (celui de `@nuxt/test-utils`) : un exercice peut demander à l'apprenant
  d'écrire des tests de composants, et les noter par mutants comme les tests de bout en bout.
  - Chaque fichier de test tourne dans l'environnement que Vitest lui donnerait : `vitest.config.ts` est lu
    (`defineVitestConfig`, `defineVitestProject`, projets et motifs `include`) et `// @vitest-environment nuxt`
    est respecté. Les fichiers de `tests/nuxt/` (ou `*.nuxt.test.ts`) montent l'application dans un DOM
    (happy-dom), dans le navigateur comme dans `content:check`.
  - `mountSuspended` (props, événements, `setProps`, clics), `registerEndpoint` (routes simulées, méthode,
    `once`, erreurs de h3), `mockNuxtImport` et `mockComponent` (macros hissées, avec `vi.hoisted`), plus
    `vi.mocked`, `vi.stubGlobal`, `vi.waitFor` et `vi.waitUntil` dans le runner. Dans cet environnement, les
    routes de `server/` ne répondent pas : une route non enregistrée donne le 404 de h3, comme en vrai.
  - Des tests de conformité lancent les mêmes fichiers avec le vrai Vitest et le vrai `@nuxt/test-utils` 4.3.2
    et comparent chaque verdict.

### Corrigé

- Simulateur Nuxt : le template d'un composant est compilé à part de son `script setup`, comme le fait
  `nuxi dev` — sans quoi l'état du composant n'était pas visible (`wrapper.vm` dans un test, outils de
  développement de Vue).
- Tests des exercices Nuxt : le `fetch` et le `$fetch` de `@nuxt/test-utils/e2e` suivent les redirections, comme le
  `fetch` de Node (`redirect: 'manual'` pour lire la réponse 3xx). Un test qui attendait une réponse 3xx sans cette
  option la reçoit maintenant suivie : relancez `content:check` sur vos packs Nuxt.

## 1.1.0 — 2026-09-18

### Ajouté

- **Filtres de la Pratique** : une recherche (titre, résumé, notions), des notions cumulables avec leur nombre
  d'exercices, et un tri par date ou par titre, en plus du framework et des nouveautés. Tout tient dans l'URL
  (`?framework=&notions[]=&nouveautes=1&recherche=&tri=`), donc la page reste partageable et fonctionne sans
  JavaScript : avec lui, le bouton « Appliquer les filtres » disparaît et chaque case envoie le formulaire.
  Le paramètre `?notion=` d'avant devient `?notions[]=`.
- **Atelier des auteurs, page d'un parcours** (`/atelier/{parcours}`) : les chapitres en accordéon, leurs
  exercices (numéro ou ★ pour un boss, identifiant, XP), la fiche de cours de chaque chapitre et le
  formulaire de création d'exercice, replié, dans le chapitre concerné.
- **Atelier des auteurs, page de la Pratique** (`/atelier/pratique`) : les exercices hors parcours, tous packs
  confondus, et leur formulaire de création. `pratique` reste réservé : ce n'est pas un identifiant de parcours.
- **Filtres de l'atelier** : publiés ou en préparation, et une recherche sur le titre et la description
  (`?etat=&recherche=`), même formulaire GET que la Pratique.

### Modifié

- **Page de la Pratique** d'après sa maquette : accroche et compteurs en tête, colonne de filtres collante,
  exercices en cartes groupées par date (à venir, cette semaine, avant) ou par titre.
- **Sous 900 px, la colonne latérale se replie** (filtres de la Pratique, sommaire d'un parcours dans
  l'atelier) : elle passait sinon avant ce qu'on est venu lire. Sans JavaScript, elle reste dépliée et son
  résumé sert d'interrupteur.
- **Atelier des auteurs** d'après sa maquette, en deux pages au lieu d'une : `/atelier` ne liste plus que les
  parcours (une fiche chacun : état, pack, chapitres, exercices, XP, fiches de cours écrites, date de dernière
  modification), et le détail d'un parcours a sa propre page. Les pages de l'atelier portent la pastille
  « atelier » dans l'en-tête et un pied de page court.

## 1.0.2 — 2026-09-17

Un correctif : les pages du site plus légères et plus lisibles, d'après un relevé PageSpeed mobile. Aucune
migration, rien à faire sur une instance (le `Caddyfile` suit l'image) ; les packs en `^1.0` fonctionnent tels quels.

### Corrigé

- **Performances et accessibilité des pages du site** (relevé PageSpeed mobile de l'accueil) :
  - logos en WebP (`img/logo-84.webp`, `img/logo-168.webp`, ~75 % plus légers), les PNG disparaissent ;
  - un mois de cache pour `/img/*` dans le `Caddyfile` (les logos repartaient sans aucune durée de cache) ;
  - l'onde du point « Aperçu à jour » n'anime plus une ombre (repeinte à chaque image) mais `transform` et
    `opacity`, pris en charge par le compositeur ;
  - encres secondaires assombries (`--lp-ink-3`, `--lp-ink-4`) et étiquettes des onglets de parcours sans opacité :
    le petit texte atteint 4,5:1 (WCAG AA) ;
  - les liens au fil d'un paragraphe sont soulignés, plus seulement colorés.

## 1.0.1 — 2026-09-17

Un correctif : une page propre à l'instance de Forelse (éteinte ailleurs), un en-tête de sécurité et le ménage des
images au déploiement. Aucune migration, rien à faire sur une instance ; les packs en `^1.0` fonctionnent tels quels.

### Ajouté

- **Page Auto-hébergement** (`/auto-hebergement`) : le moteur libre, ce qu'il contient, l'installation, les parcours
  de Forelse sur devis et la licence ; liée en pied de page et depuis l'accueil, dans le sitemap. Elle est propre à
  l'instance de Forelse : nouvelle variable `SELF_HOSTING_PAGE` (`0` par défaut, `1` dans `deploy/compose.yaml`) ;
  éteinte, la page répond 404 et l'accueil renvoie directement au dépôt.
- L'accueil ne dit plus que le code « sera publié » : il l'est.
- En-tête `Strict-Transport-Security` (un an) sur les réponses HTTPS, sauf pour une adresse locale.
- `deploy/nettoyer-images.sh` : après chaque déploiement, le serveur ne garde que les trois images les plus récentes
  du moteur (celle en service comprise) ; chaque image pèse ~1,6 Go.

## 1.0.0 — 2026-09-17

**Première version stable, et publication du code.** Le format de pack est désormais tenu pour stable : seule une
majeure pourra casser un pack ou une instance. Aucune migration de la base, aucun changement du format de pack par
rapport à la 0.9.2 : une instance passe de la 0.9.2 à la 1.0.0 sans rien faire. **Les packs doivent accepter la
1.0** (`moteur: '^1.0'`, ou ajouter `|| ^1.0` à leur contrainte), sinon le moteur refuse de les charger.

L'historique git du dépôt repart d'un commit unique : les étiquettes `v0.x` et les commits antérieurs ne sont
plus dans le dépôt. Les images Docker `:0.x.y` restent publiées sur GHCR ; celles étiquetées par empreinte de
commit (`:<sha>`) ne correspondent plus à un commit visible.

### Ajouté

- **Guide d'auto-hébergement** ([auto-hebergement/README.md](auto-hebergement/README.md)) avec son `compose.yaml`
  et un `.env.example` générique, à télécharger tels quels : installation depuis l'image publiée, premier
  administrateur, packs, reverse proxy, essai en local, mises à jour, sauvegardes, dépannage.
- Deux variables d'instance, pour servir le conteneur **derrière un reverse proxy** ou l'essayer en local :
  `SERVER_NAME` (adresses écoutées par Caddy, `APP_URL` et `SANDBOX_URL` par défaut ; `:80` pour du HTTP simple)
  et `SYMFONY_TRUSTED_PROXIES` (`private_ranges`). Sans elles, rien ne change.

### Modifié

- L'image Docker reçoit aussi l'étiquette de la majeure (`:1`), que le guide d'auto-hébergement conseille.

### Retiré

- `deploy/README.md`, `deploy/vps/` et `deploy/.env.example` : ils décrivaient l'exploitation de l'instance de
  Forelse, pas le moteur. Pour une instance, partir de `auto-hebergement/` ; `deploy/compose.yaml` reste, c'est
  celui qu'utilise l'intégration continue de Forelse.

## 0.9.2 — 2026-09-17

Nouvelle clé facultative `duration` dans `exercise.yaml` (un moteur plus ancien l'ignore), nouvelles pages
publiques (`/contact`, `/ecoles-et-entreprises`, `/.well-known/security.txt`), nouvelle variable `CONTACT_EMAIL`
(facultative). **Deux migrations de la base sont à jouer** ; l'image Docker les joue au démarrage. Les packs
existants fonctionnent sans changement ; **l'image change de nom** (voir « Modifié »).

### Ajouté

- **Durée estimée des exercices** (`duration:` en minutes dans `exercise.yaml`, facultative) : affichée par
  exercice, par chapitre et pour le parcours sur sa carte, sur l'accueil, et dans le JSON-LD du cours
  (`timeRequired`). Une somme n'est affichée que si tous les exercices concernés ont une durée.

- **Conditions générales de vente** (`/cgv`, lien dans le pied de page) : prix TTC, commande et paiement, accès à
  vie, renonciation au droit de rétractation, garantie « satisfait ou remboursé », garanties légales, médiation.
  Comme les mentions légales, le texte vient du moteur et le vendeur de la configuration. Nouvelles variables
  d'environnement : `LEGAL_MEDIATOR_NAME` et `LEGAL_MEDIATOR_URL` (médiateur de la consommation, obligatoire pour
  vendre à des particuliers) et `LEGAL_REFUND_DAYS` (durée de la garantie, vide : pas de garantie). **Tant que le
  vendeur ou le médiateur ne sont pas renseignés, rien ne se vend** : l'achat reste « bientôt disponible ».
- La page d'achat demande d'accepter les CGV (lien direct) en plus de la renonciation ; la version acceptée et son
  heure sont enregistrées avec l'achat, visibles dans l'admin et rappelées dans l'email de confirmation.
  **Une migration de la base est à jouer** ; l'image Docker la joue au démarrage.
- **Page de contact** (`/contact`, `?objet=commande` présélectionne l'objet) et **page Écoles et entreprises**
  (`/ecoles-et-entreprises`) avec sa demande de devis. Chaque message est gardé en base (admin : Messages, à marquer
  traités) puis transmis par email avec l'expéditeur en Reply-To. Piège à robots, cinq messages par heure et par
  adresse IP, aucun accusé de réception. Nouvelle variable `CONTACT_EMAIL` (vide : `LEGAL_PUBLISHER_EMAIL`) ; sans
  adresse, pas de formulaire. Les deux pages sont dans le sitemap et le pied de page. **Une migration est à jouer.**
- **Mon compte** refait et complété : chiffres en tête (XP, exercices réussis, accès actifs), le parcours en
  cours mis en avant avec « Reprendre » vers le premier exercice pas encore réussi, les autres parcours visibles
  (en cours, accès actif, gratuit, non démarré, terminé), accès, achats et Pratique en colonne, le changement de pseudo, d'adresse et de mot de passe, et la suppression du compte
  par l'apprenant lui-même (mot de passe demandé ; les achats restent, sans lien vers lui).
- **Confirmation de l'adresse email** par un lien signé, valable 48 heures : envoyé à l'inscription, renvoyable
  depuis le compte (cinq envois par heure). Une nouvelle adresse ne remplace l'ancienne qu'une fois confirmée.
  Les comptes existants apparaissent « à confirmer ».
- **Factures** : chaque paiement Stripe émet une facture (numérotation et TVA tenues par Stripe) ; un client
  professionnel peut y porter sa raison sociale et son numéro de TVA. Elle se télécharge depuis le compte.
  **La clé Stripe doit pouvoir lire les factures** (clé restreinte : droit « Invoices » en lecture) ; Stripe
  facture ce service à l'usage. **Une migration de la base est à jouer.**
- `/.well-known/security.txt` (RFC 9116) : l'adresse de l'éditeur (`LEGAL_PUBLISHER_EMAIL`) pour signaler une
  faille, avec une expiration qui avance d'elle-même. Sans adresse, pas de fichier.
- `/favicon.ico`, pour les outils qui le demandent sans lire les balises de la page.
- La politique de confidentialité et les CGV décrivent la suppression du compte en libre-service et la facture.
- La politique de confidentialité décrit les achats (données, Stripe comme destinataire, conservation dix ans des
  pièces comptables) quand le paiement est configuré.

### Modifié

- **Le dépôt et l'image changent de nom** : `Oipnet/apprendre-forelse` et `ghcr.io/oipnet/apprendre-forelse`.
  Une instance qui tire encore `ghcr.io/oipnet/formation-symfony` ne reçoit plus de mise à jour : changez
  `APP_IMAGE` dans son `.env` (et reprenez `deploy/compose.yaml`).
- Pack de démonstration : son exercice de Pratique s'appelle désormais `exemple-map-request-header` (adresse
  `/pratique/exemple-map-request-header`). Une instance qui le proposait perd la progression de ses apprenants
  sur cet exercice.
- `deploy/.env.example` : inscription libre par défaut (`REGISTRATION_INVITE_ONLY=0`) et plus de parcours de
  démonstration dans `CONTENT_PACKS_PATHS` (à ajouter soi-même). Le défaut de `deploy/compose.yaml` ne change pas.
- **Carte d'un parcours** refaite : bandeau avec « Vous en êtes là » (ou « Pour commencer ») et le prix, barre de
  progression, exercices, chapitres, XP et durée ; sommaire des chapitres à côté ; chapitres en accordéon
  (celui en cours ouvert, « Tout ouvrir » avec JavaScript), boss mis en valeur, fiche de cours en fin de chapitre.
- **Pied de page** commun à toutes les pages, accueil compris : la marque, trois colonnes (Apprendre, Forelse,
  Informations), puis la mention des marques et la version du moteur.
- Messages après une action : vert pour un succès, rouge pour une erreur, sur toutes les pages du site.
- Accueil : la carte « Équipe ou école » mène à la nouvelle page au lieu d'annoncer « une offre dédiée arrive ».
- En-tête du site : la navigation garde Parcours, Pratique et Questions ; le compte, les espaces réservés
  (Atelier, Mes cohortes, Administration) et la déconnexion passent dans un menu ouvert par le nom de
  l'utilisateur et son XP (au clavier comme sans JavaScript).

### Corrigé

- Le message qui suit l'inscription ne parle plus de taverne : il vaut pour tous les parcours.
- Un parcours déjà acheté (ou ouvert par une cohorte) n'affiche plus son prix, ses places restantes au prix
  fondateur ni « Premier chapitre gratuit » sur l'accueil et sur sa page : seulement « Continuer ».

## 0.9.1 — 2026-09-17

Un correctif. **Une migration de la base est à jouer** (nouvelle table `track_seo`) ; l'image
Docker la joue au démarrage. Les packs ne changent pas.

### Modifié

- Title d'une page de parcours : « Formation Symfony en ligne pour les devs PHP | Forelse » au lieu de
  « Formation Symfony en ligne : Symfony pour les devs PHP ». Le public vient du titre du parcours quand il
  commence par le framework suivi de « pour … » ; sinon, « Formation Symfony en ligne : Découverte | Forelse ».
  La marque reste toujours ; un title de plus de 60 caractères (sans elle) est signalé dans les journaux.
- Description d'une page de parcours : le résumé du parcours d'abord, les chiffres ensuite
  (« … 12 chapitres, 74 exercices, premier chapitre gratuit. »). Un résumé trop long garde ses phrases entières,
  ou, s'il en reste trop peu, est coupé sur un mot. Un parcours dont le tarif est fixé à 0 € est dit « gratuit ».

### Ajouté

- **Référencement des parcours** dans l'admin (`/admin/referencement`) : un title et une description saisis
  pour un parcours remplacent ceux qui sont générés (og:title et og:description compris). La liste montre le
  title généré.

## 0.9.0 — 2026-09-17

Une mineure : **le site se laisse trouver par les moteurs de recherche**. Les packs existants
fonctionnent sans changement, mais leur contrainte `moteur:` doit accepter la 0.9 (par exemple `'^0.8 || ^0.9'`).
Aucune migration. Une instance qui ne doit pas être indexée (préproduction, instance interne) passe
`SEARCH_INDEXING=0`.

### Ajouté

- **Pages d'exercice lisibles par tous** : un exercice qui ne vous est pas encore ouvert montre sa consigne, ses
  notions, ses XP et sa place dans le parcours, avec un fil d'Ariane. L'éditeur est remplacé par un encart
  (premier chapitre gratuit, créer un compte, prix du parcours) ; ni éditeur ni moteur WebAssembly ne se chargent.
  Les indices, les tests et la solution restent réservés à ceux qui ont accès. Après inscription depuis cet
  encart, on revient sur l'exercice.
- **Pratique lisible sans compte** : chaque exercice de Pratique explique la fonctionnalité (le problème, le code
  d'avant, la nouveauté, la version et la date) ; écrire le code et le valider demande toujours un compte.
- **Catalogue à jour sur l'accueil** : les parcours en préparation sont annoncés (« Bientôt »), sans lien, et la
  question « Quels parcours ? » cite les parcours réellement installés.
- `robots.txt` et `sitemap.xml` servis par l'application. Le sitemap liste l'accueil, les parcours publiés et
  leurs exercices, la Pratique publiée et les pages légales, avec leur date de modification ; rien d'un parcours
  en préparation ni d'un exercice programmé. Le bac à sable interdit tout aux robots.
- Balises de chaque page publique : title et description propres à la page, adresse canonique, Open Graph et
  carte Twitter (image par défaut `img/og-forelse.png`), données structurées schema.org (organisation, site,
  auteur et questions fréquentes sur l'accueil, formation avec son prix sur un parcours, article sur un exercice
  de Pratique, fil d'Ariane).
- `SEARCH_INDEXING` (1 par défaut) et `GOOGLE_SITE_VERIFICATION` (balise de vérification de Google Search
  Console, vide par défaut) dans `.env` et `deploy/.env.example`.

### Modifié

- Un visiteur sans compte qui ouvre un exercice fermé ou un exercice de Pratique lit sa page au lieu d'être
  redirigé vers l'inscription.
- Les pages privées (connexion, inscription, compte, administration, cohortes, atelier, achat, erreurs) sont
  marquées `noindex` ; une liste de Pratique filtrée est en `noindex, follow`, avec la liste complète pour
  adresse canonique.
- Une page publique vue sans compte porte un ETag : un visiteur ou un robot qui revient reçoit un 304 si rien
  n'a changé.
- Logos servis à leur taille d'affichage (13 et 38 Ko au lieu de 85 Ko), images sous la ligne de flottaison
  chargées à la demande.

## 0.8.0 — 2026-09-17

Une mineure : les **parcours payants**. Les packs existants fonctionnent sans changement, mais
leur contrainte `moteur:` doit accepter la 0.8 (par exemple `'^0.7 || ^0.8'`), sinon le moteur les refuse au
chargement. **Une migration de la base est à jouer** ; l'image Docker la joue au démarrage. Une instance qui ne
fixe aucun prix reste gratuite pour tout compte. **Avant de fixer un prix**, lancer une fois
`bin/console app:acces:initialiser` : sans elle, les apprenants existants perdraient l'accès aux chapitres payants.
Un exercice ne peut plus s'appeler `acheter` (l'URL `/parcours/<parcours>/acheter` est prise).

### Ajouté

- **Premier chapitre gratuit** : tout le premier chapitre d'un parcours public se joue sans compte (auparavant,
  le seul exercice marqué `access: free`), progression gardée dans le navigateur puis reprise à l'inscription.
  La suite du parcours demande un accès ; la page d'accueil et la carte du parcours l'annoncent.
- **Accès aux parcours** : une seule règle décide de ce qu'un apprenant ouvre, qu'il ait acheté le parcours,
  qu'une cohorte le lui ouvre ou qu'on le lui ait offert. Elle protège les pages d'exercice, les API de
  l'exercice, de la progression et du mentor (403), les fiches de cours et le livret. Un accès expiré ou révoqué
  ne touche jamais à la progression : un nouvel accès la retrouve intacte. Un chapitre fermé affiche le prix et
  le bouton d'achat ; dans un exercice déjà ouvert, le playground explique qu'un accès a pris fin. Un parcours sans tarif, ou à 0 €, reste ouvert à tout compte.
- **Tarifs** (`/admin` → Tarifs, ou `bin/console app:tarif <parcours> 79 --fondateur=49 --quota=100`) : prix
  normal et **prix fondateur**, limité par une date, un nombre d'achats, ou les deux. L'accueil, la carte du
  parcours et la page d'achat affichent le prix TTC en euros, le prix normal barré et la fin du prix fondateur
  (date ou places restantes).
- **Achat à vie d'un parcours** avec Stripe Checkout et Stripe Tax (TVA du pays de l'acheteur, prix TTC) :
  page de confirmation avec renonciation obligatoire au droit de rétractation (le texte coché et son heure sont
  conservés avec l'achat), page de retour qui patiente jusqu'à la confirmation, email de confirmation avec le
  reçu. L'accès n'est ouvert que par le webhook `/paiement/stripe/webhook` (signature vérifiée, événements
  journalisés, idempotent) ; `bin/console app:stripe:rejouer` retraite un événement. Un parcours déjà ouvert ne
  se rachète pas. Nouvelles variables d'environnement, facultatives : `STRIPE_SECRET_KEY` (vide : les prix
  s'affichent, l'achat est « bientôt disponible » ; clé réelle refusée hors production), `STRIPE_WEBHOOK_SECRET`, `STRIPE_TAX_CODE`.
- **Mon compte** (`/compte`) : ses accès (parcours, origine, fin) et ses achats, avec le lien vers le reçu.
- **Administration** : liste des achats filtrable (statut, parcours, prix appliqué, période) avec
  remboursement Stripe, qui révoque l'accès ; liste des accès, « Offrir un parcours » depuis la fiche d'un
  apprenant (avec ou sans date de fin) et révocation.
- **Financement des cohortes** : par l'établissement (chaque apprenant reçoit l'accès aux parcours choisis, aux
  dates de la cohorte, dès son inscription ou son rattachement ; un parcours ajouté s'ouvre aux apprenants
  présents, un parcours retiré ferme les accès de la cohorte sans toucher à un achat) ou par les apprenants
  (chacun achète, au tarif de la cohorte s'il est fixé). Dates d'accès, effectif prévu, tarif et montant du
  devis se règlent dans l'administration, qui affiche une **estimation du devis** (effectif × parcours × prix
  unitaire, barème dégressif par paliers dans `config/services.yaml`, `app.cohort_quote.*`) et sait la copier
  dans le devis. Le chef de cohorte voit le financement et modifie l'effectif prévu ; un devis qui ne correspond
  plus à l'estimation est signalé « à revoir ».

### Modifié

- Une cohorte financée par l'établissement doit choisir ses parcours : « aucun coché = tous les parcours » ne
  vaut plus que pour une cohorte financée par ses apprenants. La migration fait passer les cohortes existantes
  en financement par l'établissement, devis à 0, accès pendant un an ; `app:acces:initialiser` fige leur liste
  de parcours (les parcours publics, si elles n'en avaient choisi aucun), ouvre les accès de leurs apprenants,
  et offre à vie les parcours publics aux apprenants sans cohorte.
- Un parcours acheté hors de la sélection de sa cohorte reste visible pour l'apprenant.

### Déprécié

- La clé `access` de `exercise.yaml` n'a plus d'effet : `content:check` la signale. Elle sera refusée dans une
  version majeure. Le pack de démonstration ne l'utilise plus.

## 0.7.0 — 2026-09-17

Une mineure : un nouvel environnement, `nuxt-4`, et son simulateur. Les packs existants fonctionnent sans
changement, mais leur contrainte `moteur:` doit accepter la 0.7 (par exemple `'^0.6 || ^0.7'`), sinon le
moteur les refuse au chargement ; un pack qui utilise `nuxt-4` exige `'^0.7'`. `content:check` a besoin de
Node.js 22.19 ou 24.11 au moins, et de `npm ci` dans `tools/nuxt-sim`, pour vérifier les exercices Nuxt.

### Ajouté

- Pages d'erreur aux couleurs du site (404, 403, 429, 503 et erreurs serveur), avec un en-tête réduit
  qui ne dépend ni du compte ni de la base, la requête en cause et un retour à l'accueil. Aperçu en
  développement sur `/_error/404`, `/_error/500`…
- Début d'un simulateur Nuxt en TypeScript (`tools/nuxt-sim`), pour un futur parcours Nuxt dans le
  navigateur : il exécute les routes de `server/api` et `server/routes` (h3, routage de Nitro,
  `runtimeConfig`, erreurs de `nuxi dev`, validation avec `getValidatedQuery`,
  `getValidatedRouterParams` et `readValidatedBody`, stockage `useStorage` en mémoire avec le montage
  `data`, import de fichiers JSON, auto-imports de `server/utils`, `shared/utils` et `shared/types`), rend côté serveur les pages de `app/pages` avec leurs
  layouts (`NuxtPage`, `NuxtLayout`, `NuxtLink`, `definePageMeta`, `useRoute`) et sert les modules qui
  les hydratent dans le navigateur. Il connaît les auto-imports de Nuxt (composants de `app/components`,
  exports de `app/composables`, `app/utils`, `shared/utils` et `shared/types`), `app.config.ts` et
  `useAppConfig`, `useState` avec ses clés automatiques, l'alias `#shared`, `<ClientOnly>`, les
  globales du navigateur qui valent `undefined` côté serveur, la récupération des données
  (`useFetch`, `useLazyFetch`, `useAsyncData`, `useNuxtData`, `refreshNuxtData`, `clearNuxtData`,
  `callOnce`, `$fetch` qui appelle les routes du projet sans réseau, erreurs transmises dans la charge
  utile), les API extérieures (`$fetch` vers une URL absolue, fichier `.env`, `runtimeConfig` privé), le
  cache de Nitro (`defineCachedEventHandler`, `defineCachedFunction`, avec les mêmes ETag et en-têtes),
  et les diagnostics de développement (layout inconnu, composant introuvable, composable
  appelé hors d'un `setup`, options incompatibles pour une même clé). Le bac à sable n'ayant pas
  Internet, les appels sortants reçoivent les réponses enregistrées dans `reseau.json`, à la racine du
  projet (une réponse par URL, ou des variantes selon la méthode, la query et les en-têtes). Des tests de
  conformité envoient les mêmes requêtes à un vrai Nuxt 4.5.2 et au simulateur, et échouent au moindre
  écart (pages comprises, à l'octet près).
- Environnement `nuxt-4` (`framework: nuxt`, sans clé `php`) : le playground joue ses exercices avec le
  simulateur Nuxt, dans un Web Worker. L'aperçu affiche les pages rendues côté serveur puis hydratées
  (navigation sans rechargement), sous le préfixe de l'aperçu. Les avertissements et erreurs de la page
  de l'aperçu (erreurs d'hydratation, `[Vue warn]`, exceptions, avertissements du rendu serveur)
  s'affichent dans l'onglet Console du playground. **Encore expérimental** (pas de commande `nuxi`).
  L'identifiant `nuxt` rejoint les frameworks de la Pratique.
- Tests des exercices Nuxt : des fichiers Vitest (`tests/….test.ts`) qui importent `vitest` et
  `@nuxt/test-utils/e2e` (`setup`, `$fetch`, `fetch`, `url`). Ils tournent contre le simulateur, avec les
  assertions de Vitest (`@vitest/expect`, `vi.fn`) et le vrai `ofetch`, dans le navigateur (« Lancer les
  tests ») comme dans `content:check`, qui les lance sous Node : même runner, même verdict. Un objectif
  désigne un test par son titre (`it('affiche le nom du refuge')`) ; les tests écrits par l'apprenant
  (`editable: [tests/….test.ts]`) sont notés par `own-tests` et les mutants, comme en PHP. **Node.js est
  nécessaire à `content:check` pour ces exercices**, ainsi que `npm ci` dans `tools/nuxt-sim` ; l'image
  Docker n'a ni l'un ni l'autre, et le signale. Un module propre au simulateur, `bac-a-sable`, laisse les
  tests mettre une API extérieure en panne ou la rendre muette (`reseau.simuler`), compter ses appels
  (`reseau.appels`) et avancer l'horloge du cache (`horloge.avancer`). Pas de snapshots, de `vi.mock`, de
  `mountSuspended` ni de navigateur piloté (`createPage`) pour l'instant. Le build du playground importe
  désormais `tools/nuxt-sim` : `npm ci` y est nécessaire avant `npm run build` (fait par le Dockerfile
  et la CI).

## 0.6.0 — 2026-09-17

Une mineure : la publication programmée des exercices de Pratique et trois composants de plus dans
`symfony-8-2-dev`. Les packs existants fonctionnent sans changement, mais leur contrainte `moteur:` doit accepter
la 0.6 (par exemple `'^0.5 || ^0.6'`), sinon le moteur les refuse au chargement. Un exercice de Pratique déjà
daté d'un jour à venir disparaît de la liste publique jusqu'à cette date.

### Ajouté

- **Publication programmée** d'un exercice de Pratique : daté d'un jour à venir (`published`), il n'est visible
  que des administrateurs, avec le badge « Programmé le … », et se publie seul ce jour-là.
- Environnement `symfony-8-2-dev` : PropertyAccess, Serializer et Validator (8.2.x-dev), pour les exercices sur le
  joker `[*]` de PropertyAccess et sur la réponse 422 d'une `ValidationFailedException`.

## 0.5.4 — 2026-09-17

Des corrections du playground : l'aide aux paramètres dans l'éditeur PHP et un message clair quand la
session a expiré. Aucun pack n'est concerné.

### Corrigé

- L'éditeur PHP n'affichait pas les paramètres de l'appel en cours. Il les montre maintenant en tapant `(` ou `,`
  (ou un argument nommé `status:`) : constructeurs (`new Response(`), attributs (`#[AsCommand(`), méthodes
  (`$request->get(`, `$this->annuaire->utilisateurs(`) et appels statiques, avec le paramètre courant en gras.
- Une session expirée (déconnexion pendant qu'un exercice est ouvert) donnait « Unauthorized » dans le mentor et
  des erreurs 401 sans explication à la sauvegarde et à l'envoi d'un avis. Le playground dit maintenant que la
  session a expiré et qu'il faut se reconnecter.

## 0.5.3 — 2026-09-17

Un correctif : un déploiement ne déconnecte plus les utilisateurs. Aucun pack n'est concerné ; une instance
auto-hébergée qui n'utilise pas l'image Docker peut régler `SESSIONS_DIR` (par défaut `var/sessions/<env>`).

### Corrigé

- Chaque déploiement déconnectait tout le monde : les sessions vivaient dans le conteneur, recréé à chaque
  mise à jour. Elles sont maintenant écrites dans `SESSIONS_DIR`, que l'image Docker place dans le volume
  `/data` (`/data/app/sessions`). Le déploiement de cette version déconnecte une dernière fois.

## 0.5.2 — 2026-09-17

Un correctif : les environnements mis à jour ne restent plus masqués par le cache du navigateur. Aucun pack n'est concerné.

### Corrigé

- Après une mise à jour d'un environnement, le navigateur gardait jusqu'à un jour l'ancienne archive et l'ancien
  index de complétion (même URL, mis en cache 24 heures) : une classe ajoutée à l'index, comme `InputOption` en
  0.5.1, restait introuvable. Leurs URL portent maintenant la date de construction du fichier (`?v=…`).

## 0.5.1 — 2026-09-17

Un correctif : la complétion de l'éditeur connaît la console Symfony. Aucun pack n'est concerné.

### Corrigé

- La complétion de l'éditeur ne connaissait aucune classe de la console Symfony : `use Symfony\Component\Console\Input\InputOption;`
  et les autres ne se complétaient pas. L'index des environnements Symfony comprend maintenant les attributs
  de la console (`#[AsCommand]`, `#[Argument]`, `#[Option]`…), `Command`, `CommandChain` (8.2), `InputInterface`,
  `InputOption`, `InputArgument`, `OutputInterface`, `SymfonyStyle`, `CommandTester`, `ApplicationTester` et
  l'`Application` de FrameworkBundle.

## 0.5.0 — 2026-09-16

Une mineure : un nouvel environnement. Les packs existants fonctionnent sans changement ; ceux qui
l'utilisent doivent exiger ce moteur (`moteur: '^0.5'`), sinon un moteur plus ancien refuse tout le pack.

### Ajouté

- Environnement `symfony-8-2-dev` : Symfony 8.2 en développement (8.2.x-dev, figé par son `composer.lock`),
  avec la console, Twig et PHPUnit. Il permet d'écrire des exercices de Pratique sur les nouveautés
  annoncées avant la sortie de Symfony 8.2 (`version: '8.2'` est accepté par `content:check`). Il
  disparaîtra quand `symfony-8` passera en 8.2 : ses exercices changeront alors d'environnement.

## 0.4.0 — 2026-09-16

Une mineure : la **Pratique**, de courts exercices à part des parcours. Les packs existants
fonctionnent sans changement, mais leur contrainte `moteur:` doit accepter la 0.4 (par exemple
`'^0.3 || ^0.4'`), sinon le moteur les refuse au chargement. **Une migration de la base est à jouer** ;
l'image Docker la joue au démarrage. Un parcours ne peut plus s'appeler `pratique`.

### Ajouté

- **Pratique** : de courts exercices à part des parcours, pour se servir d'une fonctionnalité d'un
  framework (souvent une nouveauté d'une version, parfois un point précis). Ils vivent dans
  `<pack>/practice/<id>/`, au format d'un exercice, avec les clés `environment`, `published`, `summary`,
  et au besoin `version`, `pull_request` et `visibility` ; ni `access` (un compte est toujours demandé),
  ni `base`, ni `xp`. Nouvelles URL publiques : `/pratique` (liste publique, filtres par framework,
  notion et nouveautés) et `/pratique/<id>`. À la réussite, le playground propose un « Avant / après »
  (code de départ face au code de l'apprenant) et le lien vers la pull request. `content:check` et
  `content:links` acceptent les cibles `pratique` et `pratique/<id>`, et `content:check` refuse une
  `version` plus récente que le framework de l'environnement. L'atelier crée, modifie et supprime ces
  exercices. Le pack de démo en contient un (`#[MapRequestHeader]`, Symfony 8.1). **Une migration est
  à jouer** (progression et retours sans parcours). L'identifiant de parcours `pratique` est désormais
  réservé : un pack qui l'utilisait est refusé.

### Corrigé

- L'ordre des parcours dans les listes, dont l'accueil et son onglet ouvert par défaut, dépendait des
  chemins de `CONTENT_PACKS_PATHS` et du nom des dossiers de packs : il pouvait changer d'une instance
  à l'autre sans que personne l'ait choisi. Il se fixe maintenant avec `order:` dans `track.yaml` (le
  plus petit d'abord) ; les parcours sans rang gardent l'ordre de chargement, après les autres. Un moteur
  plus ancien ignore la clé : un pack peut la déclarer sans exiger cette version.
- La revue de code du mentor et la rédaction assistée de l'atelier s'arrêtaient sur « Maximum execution
  time of 30 seconds exceeded » quand le modèle mettait plus de 30 secondes à répondre (PHP limite une
  requête web à 30 secondes par défaut). L'appel au modèle dispose maintenant du même délai que le client
  HTTP, cinq minutes.

## 0.3.3 — 2026-09-16

Des corrections seules : le simulateur Docker se comporte davantage comme Docker et les images
officielles. Un exercice qui s'appuyait sur l'un de ses anciens écarts peut échouer : relancez
`content:check` sur vos packs. Deux comportements changent visiblement : un utilisateur non root ouvre
maintenant les ports sous 1024 dans un conteneur, et un volume PostgreSQL 18 monté sur
`/var/lib/postgresql/data` reste vide, comme avec la vraie image.

### Corrigé

- Simulateur Docker : un utilisateur non root ne pouvait pas ouvrir un port sous 1024. Docker Engine
  le permet dans les conteneurs depuis la version 20.10 ; seul le réseau de l'hôte garde la limite.
- Simulateur Docker : `docker compose up --wait` jugeait la santé des conteneurs sur un état ancien ;
  il rejoue les healthchecks au moment d'attendre, et affiche `Healthy` pour les services qui en ont un.
- Simulateur Docker : `kill 1` dans un conteneur ne faisait rien. Les serveurs s'arrêtent sur TERM, INT
  ou QUIT (et une politique de redémarrage les relance), un processus sans gestionnaire les ignore, et
  KILL envoyé de l'intérieur reste sans effet sur le processus n° 1, comme sous Linux ; `kill -HUP 1`
  recharge nginx.
- Simulateur Docker : PostgreSQL 18 refuse de démarrer quand des données d'une version plus ancienne
  se trouvent dans `/var/lib/postgresql` ou `/var/lib/postgresql/data`, avec le message de l'image.
- Simulateur Docker : un fichier donné à un numéro (`chown 82:82`) n'appartenait à personne pour
  l'utilisateur du même numéro ; noms et numéros se valent désormais, pour l'écriture comme pour `stat`,
  `ls -l` et `ls -n`.
- Simulateur Docker : l'image `axllent/mailpit` contient son binaire, déclare sa vigie
  (`/mailpit readyz`) et le port 1110, et répond sur `/livez` et `/readyz`. Les images nginx Debian
  contiennent `curl`. `docker inspect` donne les durées d'une vigie (`Interval`, `StartPeriod`…).
- Simulateur Docker : `php -r` voyait les extensions du PHP du simulateur (`extension_loaded`,
  `get_loaded_extensions`, `phpversion`) ; ce sont celles du conteneur. L'avertissement d'une extension
  qui ne se charge pas apparaît une fois dans le journal (`PHP Warning:`) et une fois à l'écran
  (`Warning:`), comme en ligne de commande.
- Simulateur Docker : la pile d'appels d'une exception affichait les rouages du simulateur ; elle
  s'arrête sur `{main}`, comme celle de PHP.
- Simulateur Docker : `--ignore-platform-req=ext-intl` faisait ignorer toutes les exigences de plateforme
  à Composer ; seules celles qui sont nommées le sont (`ext-*` accepté).
- Simulateur Docker : `docker compose up` prévient qu'un volume existe déjà sans avoir été créé par
  Compose ; `docker ps --format` et `docker compose ps --format` acceptent un gabarit (`{{.Names}}`,
  `table …`).
- Simulateur Docker : `id <utilisateur>`, `getent passwd` et `getent group` répondent ; les images
  contiennent `/etc/group` et `/etc/os-release` ; `ls` connaît `-a`, `-R` et `-n` ; les tailles de
  `docker images` et `docker history` ont trois chiffres significatifs (`3.14MB`) ; nginx sur Alpine se
  dit compilé par Alpine ; un binaire d'image n'est plus lancé comme un script.

## 0.3.2 — 2026-09-16

Des corrections seules, comme la 0.3.1 : le simulateur Docker se comporte davantage comme Docker, PHP
et nginx. Un exercice qui s'appuyait sur l'un de ses anciens écarts (un `docker run` qui rendait 0
quel que soit le code de sortie, par exemple) peut échouer : relancez `content:check` sur vos packs.

### Corrigé

- Simulateur Docker : `docker run … sh -c 'exit 4'` rendait 0. Le code de sortie d'un conteneur
  ponctuel est celui de sa commande, et une commande placée après `;` s'exécute même si la
  précédente a échoué (seul `&&`, ou `set -e`, l'en empêche).
- Simulateur Docker : `php -r` n'exécutait que quelques expressions reconnues et sortait toujours en 0.
  Dans un conteneur, le code tourne maintenant pour de vrai, `exit()` compris ; `PHP_VERSION`,
  `PHP_OS` et leurs voisines sont celles du conteneur.
- Simulateur Docker : un utilisateur non root ne pouvait lancer aucun `chown`. Comme sous Linux, il
  peut se redonner un fichier qui lui appartient déjà, et se voit refuser tout le reste.
- Simulateur Docker : php-fpm lancé sans root signale que les directives `user` et `group` de son
  pool sont ignorées.
- Simulateur Docker : nginx lancé sans root démarrait comme s'il l'était. Il prévient que la
  directive `user` est ignorée, puis s'arrête s'il ne peut pas créer ses dossiers temporaires ou son
  fichier de pid. L'image `nginxinc/nginx-unprivileged` est disponible : elle écoute sur 8080 et
  garde ses fichiers temporaires dans `/tmp`.
- Simulateur Docker : le dossier des extensions PHP et le numéro d'API affiché par `phpize` étaient
  ceux de PHP 8.4 dans toutes les images ; chaque version a désormais le sien (`20230831` pour 8.3).
- Simulateur Docker : le binaire de Composer pesait 18 octets et n'était pas exécutable ; il pèse ses
  3 Mo, ce qui se voit dans `docker history` et `ls -l`. Les programmes livrés par les images sont
  exécutables.
- Simulateur Docker : `env` affichait une variable interne du simulateur ; `stat` ne traitait qu'un
  fichier à la fois ; `docker history` n'indiquait `buildkit.dockerfile.v0` que pour certaines
  couches ; l'heure de `php-fpm -t` était figée.

## 0.3.1 — 2026-09-16

Des corrections seules : le format de pack, la configuration d'une instance et les URL ne changent pas,
et les packs qui demandent `^0.3` acceptent cette version. Le simulateur Docker se comporte davantage
comme Docker, nginx et les outils des images. Un exercice qui s'appuyait sur l'un de ses anciens écarts
(une configuration nginx prise en compte sans redémarrage, par exemple) peut échouer : relancez
`content:check` sur vos packs.

### Corrigé

- Simulateur Docker : nginx relisait sa configuration à chaque requête. Il sert maintenant avec celle
  lue à son démarrage, jusqu'au redémarrage du conteneur ou à `nginx -s reload`, qui la recharge ou,
  si elle est fausse, garde l'ancienne. `nginx -t` et `nginx -v` fonctionnent aussi comme commande d'un
  conteneur (`docker compose run --rm web nginx -t`).
- Simulateur Docker : le repli de `try_files` vers une adresse sans `?` (`/index.php`) gardait les
  arguments de la requête ; comme la redirection interne de nginx, il les perd désormais, et il faut
  `/index.php$is_args$args` pour les transmettre.
- Simulateur Docker : `allow` et `deny` étaient ignorés ; `deny all;` répond maintenant 403 et le
  journalise. Un `return` posé dans le bloc `server` était ignoré aussi.
- Simulateur Docker : l'image nginx ne livrait pas `fastcgi_params`, `fastcgi.conf`, `scgi_params` ni
  `uwsgi_params`. Ils y sont, `include` les charge pour de vrai (`fastcgi.conf` pose `SCRIPT_FILENAME`,
  `fastcgi_params` non), et les `fastcgi_param` du bloc `server` sont hérités par une location qui n'en
  pose aucun.
- Simulateur Docker : `host not found in upstream` cite la ligne de `fastcgi_pass` ou `proxy_pass`, et
  non celle qui suit la `location` ; le journal d'erreurs de nginx montre la requête d'origine, et non
  l'adresse du détour de `try_files`.
- Simulateur Docker : l'image `php:*-fpm` contient `docker.conf`, `www.conf.default` et un
  `php-fpm.conf` qui inclut `php-fpm.d/*.conf` ; php-fpm ne lit que les fichiers en `.conf`, par ordre
  alphabétique.
- Simulateur Docker : le healthcheck n'était joué qu'au démarrage. Il est rejoué chaque fois qu'on
  regarde l'état d'un conteneur (`docker ps`, `inspect`, `docker compose ps`) : une application qui
  tombe en panne devient `unhealthy`, réparée elle redevient `healthy`, sans redémarrage. Le temps
  reste comprimé : un échec compte pour tous les essais.
- Simulateur Docker : `curl` et `wget` se présentaient comme un navigateur venu du réseau. Ils donnent
  leur vrai agent (`curl/8.14.1`, `Wget`) et, vers leur propre conteneur, arrivent de `127.0.0.1`.
  `curl -A` est pris en compte.
- Simulateur Docker : `grep` ignorait `-n`, `-H`, `-h`, `-l`, `-L`, `-o`, `-w`, `-x`, `-s` et `-m`, ne
  comprenait pas l'alternative `\|` des expressions basiques et prenait `|` pour une alternative ;
  plusieurs fichiers n'affichaient pas leur numéro de ligne. `egrep` et `fgrep` manquaient. `ls` d'un
  motif (`*.conf`) affichait les noms sans leur chemin.
- Simulateur Docker : dans les images Debian, `rm`, `mkdir`, `touch`, `cp`, `mv`, `ls`, `chmod`,
  `chown`, `sed`, `find` et `stat` affichaient les messages d'erreur de BusyBox ; ce sont maintenant
  ceux des coreutils de GNU. Alpine garde ceux de BusyBox.
- Simulateur Docker : `docker ps` et `docker compose ps` omettaient les ports exposés mais non publiés
  (`9000/tcp`) ; `docker ps` ne listait pas toujours les conteneurs les plus récents d'abord.
- Simulateur Docker : les adresses IP venaient d'un compteur global. Chaque réseau les distribue à
  partir de `.2`, en reprenant les adresses libérées, et un réseau supprimé rend son sous-réseau.
- Simulateur Docker : `docker compose down` arrête les services dans l'ordre inverse des dépendances.
- `content:links` signalait à tort des ancres absentes quand la page est du HTML minifié, dont les
  attributs n'ont pas de guillemets (`id=env`, comme sur docs.docker.com).

## 0.3.0 — 2026-09-16

Une migration de base de données accompagne cette version : l'image Docker l'applique au démarrage,
ailleurs lancez `bin/console doctrine:migrations:migrate`. Rien ne change pour les apprenants
existants : une cohorte dont aucun parcours n'est coché les propose tous, comme avant, et un
apprenant sans cohorte n'est pas concerné. Un pack qui déclare `moteur: '^0.1 || ^0.2'` doit ajouter
`|| ^0.3` pour être chargé.

### Ajouté

- Rôle **chef de cohorte** : un enseignant suit une ou plusieurs cohortes sans être administrateur.
  Il le reçoit sur sa fiche (« Apprenants », case « Chef de cohorte »), puis un administrateur
  l'ajoute aux chefs d'une cohorte dans son formulaire. L'administrateur a tous les droits d'un chef,
  sur toutes les cohortes.
- Espace **Mes cohortes** (`/cohorte`), accessible depuis l'en-tête du site et le menu de l'admin :
  pour chaque cohorte du chef, son code, son lien d'invitation à copier, son effectif et ses parcours ;
  puis, sur la page d'une cohorte, l'avancement par parcours et par chapitre et le choix des parcours
  proposés. Un parcours commencé par des apprenants de la cohorte est signalé (« 2 apprenants en
  cours ») avant qu'on le retire. Un chef ne voit que ses cohortes (les autres répondent 403) et n'a
  accès à rien d'autre de l'admin : ni création, renommage ou suppression de cohorte, ni apprenants,
  retours ou liste d'attente.
- **Parcours disponibles par cohorte** : dans le formulaire de cohorte (admin) ou l'espace du chef,
  on coche les parcours que la cohorte propose. Un apprenant de cette cohorte ne voit plus que ceux-là,
  à l'accueil comme par lien direct (404). Un parcours retiré ne perd aucune progression : ceux qui
  l'ont commencé le voient toujours et peuvent le terminer. Un parcours en préparation
  (`visibility: admin`) peut être ouvert à une seule cohorte en le cochant ; seul un administrateur
  peut le faire.

### Modifié

- « Avancement par cohorte » (admin) n'affiche, pour chaque cohorte, que les parcours qu'elle propose.

## 0.2.0 — 2026-09-16

### Ajouté

- Simulateur Docker : les variables posées devant une commande (`APP_ENV=prod docker compose up`)
  sont lues par Compose et l'emportent sur le fichier `.env` du projet, dans la console comme dans
  un script rejoué par `sh`.
- Simulateur Docker : `docker compose ps --format json` rend du JSON, une ligne par conteneur.

### Modifié

Ces trois comportements se rapprochent de Docker, et peuvent faire échouer un exercice écrit
contre l'ancien : relancez `content:check` sur vos packs.

- Un montage en lecture seule (`:ro`) refuse l'écriture, à tout le monde, root compris, et répond
  « Read-only file system » là où le simulateur laissait passer la modification.
- Un volume garde **ses** modes et propriétaires d'un conteneur à l'autre. Un volume neuf hérite
  toujours des droits que l'image portait sur le point de montage, mais un volume déjà peuplé
  n'est plus réaligné sur ceux de l'image à chaque démarrage.
- `docker volume rm --force` ne se plaint plus d'un volume déjà absent (code 0, sans sortie) et
  refuse, comme Docker, de supprimer un volume monté par un conteneur.

### Corrigé

- Simulateur Docker : l'avertissement « the attribute `version` is obsolete » s'affiche même quand
  le fichier compose est refusé ensuite pour une autre raison, comme Compose le fait.
- Simulateur Docker : `docker compose --env-file` refuse un fichier absent (`env file … not found`)
  au lieu de continuer avec des variables vides et d'échouer plus loin, sur une autre cause.
- Simulateur Docker : `docker compose config` trie les variables d'environnement par ordre
  alphabétique et rend les tables d'une liste sur la ligne du tiret, comme Compose.

## 0.1.0 — 2026-09-16

Première version numérotée. Le moteur existait déjà ; ce qui est nouveau, c'est qu'on peut
désormais désigner une version précise, la faire tourner et savoir ce qui change d'une à l'autre.

### Ajouté

- Versionnage sémantique du moteur : fichier `VERSION` à la racine, version affichée en pied de page
  et rappelée par `bin/console content:check`.
- Clé `moteur:` dans `pack.yaml` : un pack déclare la ou les versions du moteur avec lesquelles il
  fonctionne (syntaxe de Composer, `^0.1`, `>=1.2 <2.0`). Le moteur refuse de charger un pack
  incompatible plutôt que de le casser en silence.
- Images Docker étiquetées par version : `:0.1.0`, `:0.1`, `:latest` (dernière version publiée) et
  `:edge` (dernier commit de `main`, sans garantie). `tools/release.sh` prépare une version.

### Corrigé

- `platform/composer.json` déclarait une licence « proprietary » (valeur par défaut du squelette
  Symfony) alors que le moteur est sous AGPL-3.0-or-later.

### Le moteur, à cette version

- Parcours d'exercices joués dans le navigateur : PHP 8.4 en WebAssembly, aperçu isolé sur une
  origine distincte, tests PHPUnit par objectif, console du projet (`bin/console`, `php artisan`,
  `docker`).
- Environnements `symfony-8`, `symfony-8-doctrine`, `symfony-8-app`, `laravel-13` et `docker`
  (simulateur Docker en PHP, `tools/docker-sim`).
- Packs de contenu chargés depuis le disque (`CONTENT_PACKS_PATHS`), vérifiés par `content:check`
  et `content:links`, fiches de cours de chapitre et livret PDF.
- Atelier des auteurs (`/atelier`), génération assistée et mentor de l'apprenant avec une clé d'API.
- Comptes, progression, XP, administration, mentions légales renseignées par variables `LEGAL_*`.
- Auto-hébergement par image Docker (FrankenPHP), packs montés dans `/packs`.
