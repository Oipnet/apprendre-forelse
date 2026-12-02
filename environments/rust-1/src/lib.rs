//! La bibliothèque du projet : le code que les tests de tests/ vérifient (`use app::…`).

/// Une phrase d'accueil pour `nom`.
pub fn saluer(nom: &str) -> String {
    format!("Bonjour, {nom} !")
}
