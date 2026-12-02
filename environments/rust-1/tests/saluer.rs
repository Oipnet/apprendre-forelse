use app::saluer;

#[test]
fn on_salue_par_son_nom() {
    assert_eq!(saluer("Léa"), "Bonjour, Léa !");
}
