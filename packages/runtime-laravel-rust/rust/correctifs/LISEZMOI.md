# Correctifs pour wasm32-wasip2

Laravel Rust vise un serveur : Tokio multi-thread, processus, signaux, sockets. Dans le navigateur, il n'y a rien de
tout cela. Ces fichiers remplacent ceux des crates du même nom (version comprise) ; `../preparer.sh` copie chaque crate
du cache de Cargo dans `projet/correctifs/` puis pose ces fichiers par-dessus. Chaque changement est encadré par
`#[cfg(target_os = "wasi")]` : la compilation native n'est pas touchée.

| Crate | Pourquoi |
| --- | --- |
| tokio | `process` factice sur wasi (toute commande échoue avec `Unsupported`) ; les opérations de fichiers s'exécutent sur place au lieu d'un thread (`fs::asyncify`). |
| sqlx-sqlite | La connexion SQLite tourne dans une tâche async au lieu d'un thread dédié ; `sqlite3_load_extension` de remplacement (SQLite pour wasi ne charge pas d'extensions). |
| sqlx-core | Pas de TCP sur wasi (seule la base SQLite en mémoire sert). |
| laravel-rust-console | Pas de Ctrl+C à attendre. |
| laravel-rust-database | Pas de `pg_dump`/`mysqldump` pour les vidages de schéma. |
| tracing-appender | Pas de lien symbolique vers le dernier journal. |
| crossterm | Pas de terminal : taille fixe, pas de mode brut. |
| cap-std, cap-primitives, io-extras, io-lifetimes (2 et 3) | Les API `std::os::wasi` de wasip1 que wasip2 n'a pas (ou pas en stable) : `std::os::fd` à la place, ou `Unsupported`. |

Monter Laravel Rust de version : changer la version dans `projet/Cargo.toml`, `cargo update` (dans projet/, avec le
réseau), puis reporter chaque correctif sur la nouvelle version du crate (nom du dossier compris) et relancer
`npm test`.
