//! Le composant que le navigateur charge : il appelle `handle` pour chaque requête de l'aperçu.
//! L'application et sa base SQLite en mémoire vivent d'un appel à l'autre.
use std::cell::RefCell;

use tower::ServiceExt;

wit_bindgen::generate!({ world: "app", path: "wit" });

struct Etat {
    rt: tokio::runtime::Runtime,
    router: axum::Router,
}

thread_local! {
    static ETAT: RefCell<Option<Etat>> = const { RefCell::new(None) };
}

fn demarrer() -> Etat {
    let rt = tokio::runtime::Builder::new_current_thread().enable_all().build().expect("runtime tokio");
    let router = rt.block_on(async { app::testing::configure().create().into_router() });
    Etat { rt, router }
}

struct Composant;

impl Guest for Composant {
    fn handle(method: String, uri: String, headers: Vec<(String, String)>, body: Vec<u8>) -> Reponse {
        ETAT.with(|cellule| {
            let mut etat = cellule.borrow_mut();
            let etat = etat.get_or_insert_with(demarrer);
            let mut requete = http::Request::builder().method(method.as_str()).uri(uri.as_str());
            for (nom, valeur) in &headers {
                requete = requete.header(nom.as_str(), valeur.as_str());
            }
            let requete = requete.body(axum::body::Body::from(body)).expect("requête HTTP");
            let router = etat.router.clone();
            etat.rt.block_on(async move {
                let reponse = router.oneshot(requete).await.expect("le routeur ne renvoie pas d'erreur");
                let status = reponse.status().as_u16();
                let headers = reponse
                    .headers()
                    .iter()
                    .map(|(nom, valeur)| (nom.to_string(), String::from_utf8_lossy(valeur.as_bytes()).into_owned()))
                    .collect();
                let body = axum::body::to_bytes(reponse.into_body(), 64 << 20)
                    .await
                    .map(|octets| octets.to_vec())
                    .unwrap_or_default();
                Reponse { status, headers, body }
            })
        })
    }
}

export!(Composant);
