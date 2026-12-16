# Déploiement de l'instance Forelse

Deux instances sur le même serveur, derrière un proxy commun :

| Dossier sur le serveur | Rôle | Mise à jour |
|---|---|---|
| `/srv/front` | proxy (Caddy) : seul à tenir 80/443, tous les certificats | à la main, rarement |
| `/srv/forelse-staging` | **préproduction** | chaque poussée sur `main` |
| `/srv/forelse` | **production** | chaque version publiée (`tools/release.sh`), après validation dans GitHub |

Chaque instance a son `.env`, donc son nom de projet Docker, sa base et ses volumes. Les fichiers de ce dossier y sont
copiés par la CI (`.github/workflows/ci.yml`) ; le proxy, lui, s'installe une fois.

- `compose.yaml` : les services d'une instance. Seul, l'application tient elle-même 80/443 (l'ancien fonctionnement).
  Chaque service n'est que sur les réseaux dont il a besoin (tableau en bas du fichier) : la base, Meilisearch et
  Umami ne se voient pas tous, et la base et la recherche n'ont pas accès à Internet. Au premier déploiement qui les
  apporte, tous les conteneurs sont recréés (quelques secondes de coupure) ; l'ancien réseau `<projet>_default` reste,
  vide : `docker network rm forelse_default` (production) ou `forelse-staging_default` (préproduction), noms exacts
  dans `docker network ls`.
- `derriere-front.yaml` : l'instance passe derrière le proxy (plus de port publié, réseau `front`).
- `preproduction.yaml` : ce qui distingue la préproduction (pas d'indexation, pas d'Umami).
- `deployer.sh` : copie de la base, migrations, bascule, contrôle de `/sante`, retour à l'image précédente en cas d'échec. La copie (`pg_dump -Fc`) est gardée dans `sauvegardes/` du dossier de l'instance, les 10 plus récentes (`DEPLOY_DUMPS_DIR`, `DEPLOY_DUMPS_KEEP`). Pour restaurer : `docker compose exec -T db sh -c 'pg_restore --clean --if-exists -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < sauvegardes/avant-deploiement-….dump`. Ces copies restent sur le VPS : la sauvegarde hors du serveur est `sauvegarde/` (section 5).
- `copier-base.sh` : une copie de la base (`pg_dump -Fc` dans un `.partiel`, relue par `pg_restore -l`, puis renommée ;
  en échec, aucun fichier). Partagé par `deployer.sh` et la sauvegarde quotidienne.
- `verifier-sauvegarde.sh [copie.dump]` : restaure une copie (la plus récente de `sauvegardes/` par défaut) dans une
  base temporaire, y compte les comptes et la progression, puis la supprime. La base en service n'est pas touchée.
- `sauvegarde/` : la sauvegarde quotidienne de la production sur le NAS de la Freebox Pro, par son VPN.
- `front/` : le proxy commun.

Le `.env` de chaque instance choisit ses fichiers avec `COMPOSE_FILE`. Il faut **Docker Compose 2.24 ou plus**
(`docker compose version`).

## 1. Passer la production derrière le proxy

Une coupure de quelques secondes, le temps que le proxy prenne les ports. À faire en premier, seul, et à vérifier
avant d'installer la préproduction.

Le compte `deploy` n'a pas `sudo` : les deux dossiers se créent une fois avec un compte administrateur, puis lui
sont confiés.

```sh
# Avec un compte administrateur
sudo mkdir -p /srv/front /srv/forelse-staging
sudo chown deploy:deploy /srv/front /srv/forelse-staging
```

Puis, avec `deploy` :

```sh
# Le proxy
cd /srv/front
# compose.yaml, Caddyfile et .env.example depuis deploy/front/ du dépôt
cp .env.example .env    # ACME_EMAIL, PRODUCTION_HOSTS (plateforme, bac à sable, et suivi si exposé)

# Les certificats de la production, repris tels quels : rien à redemander à Let's Encrypt pendant la coupure.
docker volume create front_data
docker run --rm -v forelse_data:/depuis:ro -v front_data:/vers alpine cp -a /depuis/caddy /vers/

# La production : derriere-front.yaml depuis le dépôt (la CI ne le copie qu'au prochain déploiement), puis dans son .env :
#   COMPOSE_FILE=compose.yaml:derriere-front.yaml
#   FRONT_ALIAS=forelse-prod
# Si ANALYTICS_SERVER_NAME est en https://, le passer en http:// : c'est le proxy qui tient le HTTPS.

# La bascule : l'application rend les ports, le proxy les prend.
cd /srv/forelse && docker compose up -d app
cd /srv/front && docker compose up -d
```

À vérifier aussitôt :

- `curl -I https://<plateforme>/sante` répond 200 (en HTTP/2) ;
- un formulaire s'envoie (la connexion avec un mauvais mot de passe dit « Identifiants invalides », pas une erreur 403) :
  une 403 veut dire que l'application ne voit pas le HTTPS, voir `SYMFONY_TRUSTED_PROXIES` dans `derriere-front.yaml` ;
- l'aperçu d'un exercice s'affiche (bac à sable) ;
- le tableau de bord d'Umami, s'il est exposé.

Revenir en arrière : `docker compose down` dans `/srv/front`, retirer `COMPOSE_FILE` du `.env` de la production,
puis `docker compose up -d app` dans `/srv/forelse`.

## 2. Installer la préproduction

Deux adresses, en sous-domaines, **chacune sous le domaine correspondant de la production** : la plateforme sous
celui de la plateforme, le bac à sable sous celui du bac à sable. Jamais le bac à sable sous le domaine de la
plateforme (même « site » pour le navigateur, voir `auto-hebergement/README.md`).

1. Enregistrements DNS des deux adresses vers le serveur.
2. `/srv/forelse-staging` : `.env` à partir de `.env.preproduction.example`.
3. `/srv/front/.env` : `PREPRODUCTION_APP_HOST`, `PREPRODUCTION_SANDBOX_HOST`, l'utilisateur et l'empreinte du mot de
   passe, puis `docker compose up -d` dans `/srv/front` (les nouveaux noms obtiennent leurs certificats ; la
   production est coupée une seconde, le temps de recréer le proxy). L'empreinte :
   `docker run --rm -it caddy:2.10-alpine caddy hash-password` (le mot de passe ne passe ni à l'écran ni dans
   l'historique), puis dans le `.env`, entre guillemets simples. Pour l'y écrire par un bloc `cat >> .env <<'EOF'`,
   gardez les guillemets autour de `EOF` : sans eux, le shell remplacerait les `$` de l'empreinte.
4. GitHub, **Settings → Environments** : créer `staging`. Si les secrets `DEPLOY_*` sont rangés dans l'environnement
   `production`, les y recopier (ou les passer en secrets du dépôt).
5. GitHub, **Settings → Secrets and variables → Actions → Variables** : variable **de dépôt** `STAGING_URL`
   (l'adresse de la plateforme de préproduction, en `https://`). Sans elle, le job de préproduction est ignoré.
6. Premier déploiement : une poussée sur `main`, ou **Actions → CI → Run workflow** sur `main`.
7. Un compte administrateur sur sa base, qui démarre vide : s'inscrire sur la préproduction (les inscriptions y
   sont ouvertes, elle est derrière son mot de passe), puis dans `/srv/forelse-staging` :
   `docker compose exec app php bin/console app:admin votre@adresse`.
8. `docker stats` : la production garde de la marge avec les deux instances en marche.

### Les emails de la préproduction

Elle n'envoie rien au monde réel : `preproduction.yaml` dirige tous ses emails (celui de `app` comme celui de
`worker`) vers **Mailpit**, qui les garde en mémoire, 500 au plus, perdus à son redémarrage. On les lit sur
`https://<plateforme de préproduction>/mails/`, derrière le même mot de passe que la plateforme.

Le service démarre avec le déploiement suivant de la préproduction. L'adresse `/mails` passe par le proxy, qui ne se
redéploie pas : après avoir copié le nouveau `front/Caddyfile` dans `/srv/front`, rechargez-le sans coupure :

```sh
docker compose exec front caddy reload --config /etc/caddy/Caddyfile
```

Un email qui n'arrive pas : `docker compose logs worker` dans `/srv/forelse-staging`.

### Les paiements de la préproduction

Stripe en mode test : `STRIPE_SECRET_KEY=sk_test_…` et `STRIPE_WEBHOOK_SECRET=whsec_…` dans son `.env`, puis
`docker compose up -d app worker`. Chez Stripe (mode test), un point d'entrée
`https://<plateforme de préproduction>/paiement/stripe/webhook` avec les événements `checkout.session.completed`,
`checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`,
`charge.dispute.created` et `charge.dispute.closed`. Ce chemin échappe au mot de passe du proxy, comme `/sante` :
Stripe ne l'a pas, et la plateforme vérifie la signature de chaque appel.

## 3. Suivi des erreurs

Un seul projet Sentry (type Symfony, région UE) pour les deux instances : la préproduction y range ses erreurs
sous `preproduction` (`preproduction.yaml`), la production sous `production`.

1. Le DSN du projet (Settings → Client Keys) dans le `.env` de chaque instance : `SENTRY_DSN=https://…`.
2. `docker compose up -d app worker` dans le dossier de l'instance : un conteneur ne relit son `.env` qu'à sa
   création.
3. `docker compose exec app php bin/console app:sentry:essai` : l'erreur volontaire doit apparaître dans Sentry,
   avec sa pile et la version du moteur.

## 4. La production ne suit plus que les versions

1. GitHub, **Settings → Environments → production → Required reviewers** : vous. Chaque mise en production attend
   votre validation dans l'onglet Actions.
2. Publier une version : `tools/release.sh X.Y.Z`, relire `git show`, puis `git push --follow-tags`. La CI reprend
   l'image déjà testée sur `main` pour ce commit, l'étiquette, puis attend la validation avant de déployer.

La fusion d'une PR sur `main`, par commit de fusion comme par squash, ne refait pas les tests quand `main` n'a pas
changé depuis la PR (même contenu, CI de la PR verte) : seule l'image est construite, et la préproduction part plus tôt.

Une poussée sur `main` ne touche plus la production. Un passage relancé sur un commit ancien ne remet pas non plus une
version dépassée en préproduction : seul le commit en tête de `main` s'y déploie.

## 5. Sauvegarde quotidienne

Chaque nuit, `sauvegarde/sauvegarder.sh` copie la base (`pg_dump -Fc`, relue avant d'être gardée) et le volume
`data` de l'application (`APP_SECRET`, certificats de Caddy), puis les dépose sur le NAS de la Freebox Pro. Un
conteneur éphémère (`sauvegarde/envoi/`) ouvre pour cela le VPN IPsec IKEv2 de la Freebox, limité à la seule adresse
du NAS, dépose, vérifie la taille de chaque fichier arrivé, retire les sauvegardes de plus de 30 jours, et s'arrête.
Rien à installer sur le serveur : l'utilisateur `deploy` lance déjà Docker. La CI copie `sauvegarde/` à chaque mise en
production ; son `sauvegarde.env` reste.

Mise en place, une fois :

1. Freebox Pro (espace client → Ma Freebox Pro → VPN) : serveur VPN activé, un utilisateur réservé au serveur
   (`vps-sauvegarde`). Sur le NAS, un partage réservé aux sauvegardes (`saveForelse`), avec un compte réservé au
   serveur plutôt que l'accès invité (`NAS_UTILISATEUR`, `NAS_MOT_DE_PASSE`).
2. Une paire de clés [age](https://age-encryption.org), **sur votre poste** : `age-keygen -o forelse-sauvegarde.key`.
   La clé privée (le fichier) se range hors du serveur (gestionnaire de mots de passe, clé USB) : sans elle, aucune
   sauvegarde ne se restaure. La clé publique affichée (`age1…`) va dans `SAUVEGARDE_AGE_DESTINATAIRE`.
3. Sur le serveur, `/srv/forelse/sauvegarde/sauvegarde.env` à partir de `sauvegarde.env.example`, puis
   `chmod 600 sauvegarde.env` : il porte les mots de passe du VPN et du NAS.
4. Un premier essai, à la main : `sh /srv/forelse/sauvegarde/sauvegarder.sh`. Le dossier `forelse-AAAA-MM-JJ` doit
   apparaître sur le NAS avec `base.dump.age` et `data.tar.gz.age`.
5. La programmation, `crontab -e` avec l'utilisateur `deploy` :
   `17 3 * * * sh /srv/forelse/sauvegarde/sauvegarder.sh >> /srv/forelse/sauvegardes/sauvegarde.log 2>&1`
6. Conseillé : une adresse de surveillance (`SAUVEGARDE_PING_URL`, healthchecks.io ou équivalent) qui prévient si la
   sauvegarde n'est pas passée. Sans elle, un échec ne se voit que dans `sauvegardes/sauvegarde.log`.

Les fichiers partent chiffrés : qui lit le partage ne lit ni la base ni `APP_SECRET`, et le serveur, qui n'a que la clé
publique, ne relit pas les anciennes sauvegardes. Les copies locales (`sauvegardes/quotidiennes/`) restent en clair,
lisibles par `deploy` seul. Le serveur détient en revanche les identifiants du VPN et du NAS : un serveur compromis
pourrait écraser les sauvegardes. La gestion des versions du NAS (30 jours) les garde récupérables. La base
d'Umami (statistiques de visite) n'est pas sauvegardée.

### Restaurer

Récupérer `base.dump` et `data.tar.gz` du jour voulu : dans `sauvegardes/quotidiennes/` pour les 7 derniers jours, ou
sur le NAS, à déchiffrer sur votre poste avec la clé privée avant de les copier sur le serveur :

```sh
age -d -i forelse-sauvegarde.key -o base.dump base.dump.age
age -d -i forelse-sauvegarde.key -o data.tar.gz data.tar.gz.age
```

Puis dans `/srv/forelse` :

```sh
docker compose stop app worker
docker compose exec -T db sh -c 'pg_restore --clean --if-exists --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < base.dump
docker run --rm --volumes-from "$(docker compose ps -aq app)" -v "$PWD:/depuis:ro" alpine:3.22 \
    sh -c 'rm -rf /data/* && tar -xzf /depuis/data.tar.gz -C /data'
docker compose up -d app worker
```

Une sauvegarde n'est bonne que si elle se restaure : de temps en temps, dans `/srv/forelse`,
`sh verifier-sauvegarde.sh` (la plus récente) ou `sh verifier-sauvegarde.sh chemin/vers/base.dump`. Elle la charge
dans une base temporaire du même PostgreSQL, affiche le nombre de comptes et d'exercices suivis, puis supprime cette
base.

## 6. Journaux

Les services des deux instances écrivent leurs journaux dans celui du serveur (pilote `journald` de Docker, voir
`compose.yaml`) : ils survivent aux déploiements, qui recréent les conteneurs. On les lit comme avant avec
`docker compose logs app` (`--since 168h` pour une semaine), ou avec `journalctl CONTAINER_NAME=forelse-app-1`.

Mise en place, une fois, avec un compte administrateur : la politique de confidentialité promet douze mois au plus.

```sh
sudo mkdir -p /etc/systemd/journald.conf.d /var/log/journal
printf '[Journal]\nStorage=persistent\nSystemMaxUse=2G\nMaxRetentionSec=12month\n' \
    | sudo tee /etc/systemd/journald.conf.d/forelse.conf
sudo systemctl restart systemd-journald
```

`Storage=persistent` garde le journal après un redémarrage du serveur ; `SystemMaxUse` borne sa taille, et
`MaxRetentionSec` efface ce qui a plus de douze mois. Le changement de pilote vaut pour les conteneurs créés ensuite,
donc au déploiement suivant. Le proxy commun (`front/`) garde ses fichiers en rotation.

## 7. Recherche du site

La page `/recherche` (et le champ de l'en-tête) s'appuie sur Meilisearch, le service `recherche` de `compose.yaml`,
démarré avec les autres par le déploiement. Il n'a aucun port publié : seuls l'application et le worker le joignent. Le
worker lui envoie le contenu publié toutes les dix minutes (exercices de Pratique parus, articles, notions, parcours,
en français et en anglais) : rien à faire après un déploiement du contenu.

Une fois, dans le `.env` de chaque instance (production et préproduction), une clé maîtresse à elle, puis
`docker compose up -d` :

```sh
echo "MEILISEARCH_KEY=$(openssl rand -hex 32)" >> .env
docker compose up -d
```

Sans elle, une clé par défaut, écrite dans `compose.yaml` : le service reste injoignable de l'extérieur, mais la clé
n'a alors rien de secret. Pour remplir l'index tout de suite plutôt qu'au prochain passage du worker :
`docker compose exec app php bin/console app:recherche:indexer`. `MEILISEARCH_URL=` (vide) dans `.env` éteint la recherche.

## 8. Utilisateur PostgreSQL d'Umami

Umami se connecte à PostgreSQL avec son propre utilisateur, `umami`, propriétaire de la base `umami` et de rien
d'autre ; la base du site n'accepte plus que son propriétaire, `formation`. Le service `umami-base` s'en charge à
chaque `docker compose up` : il crée l'utilisateur (ou remet son mot de passe), lui donne la base et les tables déjà
créées par `formation`, puis s'arrête. Rien n'est effacé.

`compose.yaml` exige `UMAMI_DB_PASSWORD` dans le `.env` de **chaque instance**, préproduction comprise (sans Umami, mais
Compose lit tout le fichier). À poser **avant** le déploiement qui l'apporte : sans elle, le déploiement s'arrête avant
de toucher à quoi que ce soit.

```sh
echo "UMAMI_DB_PASSWORD=$(openssl rand -hex 32)" >> .env
```

Le secret d'Umami (`APP_SECRET`, obligatoire depuis Umami 3.5.0) reprend son adresse de base : au changement, il faut
se reconnecter au tableau de bord, et les visiteurs du jour peuvent compter deux fois (identifiant de visite recalculé). Les mesures restent.

## 9. Tableau de bord d'Umami sans tunnel

Le tableau de bord sur son propre nom d'hôte, ouvert seulement depuis l'IP fixe de la box (on y passe par le VPN de
la box depuis le téléphone, en mode « tout le trafic ») ; tout autre visiteur reçoit une 403.

1. Enregistrement DNS `A` de `stats.forelse.fr` vers le serveur. Pas de `AAAA` si le VPN de la box ne transporte pas
   l'IPv6 : le téléphone sortirait alors en IPv6 par le réseau mobile, et serait refusé.
2. `/srv/forelse/.env` (en `http://` : c'est le proxy qui tient le HTTPS) :

   ```dotenv
   ANALYTICS_SERVER_NAME=http://stats.forelse.fr
   ANALYTICS_ALLOWED_IPS=<IPv4 de la box>/32
   ```

   puis `docker compose up -d app`.
3. `/srv/front/.env` : ajouter `stats.forelse.fr` à `PRODUCTION_HOSTS`, puis `docker compose up -d` dans `/srv/front`
   (le nouveau nom obtient son certificat).

À vérifier : `curl -I https://stats.forelse.fr` depuis le serveur répond 403 ; depuis le téléphone, VPN actif, la page
de connexion d'Umami s'affiche. Le tunnel SSH reste possible en secours.

**Un relais sur un autre serveur** (un autre site mesuré par ce même Umami, qui charge le traceur et envoie ses
événements depuis son serveur) : ouvrir à son IP le traceur et sa collecte, et seulement eux. Dans
`/srv/forelse/.env` :

```dotenv
ANALYTICS_TRACKER_IPS=<IPv4 du relais>/32
```

puis `docker compose up -d app`. Cette adresse obtient `/script.js` et `/api/send` ; le tableau de bord lui répond
toujours 403. En IPv4 seulement tant que `stats.forelse.fr` n'a pas d'enregistrement `AAAA`. Le relais doit
transmettre l'adresse de ses visiteurs (en-tête `X-Real-IP`, lu par Umami, ou champ `ip` de la charge) : sinon, ils
apparaissent tous sous l'IP du relais. À vérifier depuis le relais :

```sh
curl -sI https://stats.forelse.fr/script.js          # 200
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://stats.forelse.fr/api/send \
  -H 'Content-Type: application/json' -H 'User-Agent: Mozilla/5.0' -d '{}'   # 400 : Umami répond (charge vide), pas de 403
curl -sI https://stats.forelse.fr/                   # 403
```
