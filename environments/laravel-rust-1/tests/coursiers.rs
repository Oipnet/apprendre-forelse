use laravel::testing::prelude::*;

#[laravel::test]
async fn on_enregistre_un_coursier(app: Application) {
    app.post("/api/coursiers").json(json!({"nom": "Margot"})).await.assert_created();
    app.get("/api/coursiers").await.assert_ok().assert_json_path("0.nom", "Margot");
}

#[laravel::test]
async fn un_nom_trop_court_est_refuse(app: Application) {
    app.post("/api/coursiers").json(json!({"nom": "M"})).await.assert_status(422);
}

#[laravel::test]
async fn un_coursier_inconnu_renvoie_404(app: Application) {
    app.get("/api/coursiers/42").await.assert_not_found();
}
