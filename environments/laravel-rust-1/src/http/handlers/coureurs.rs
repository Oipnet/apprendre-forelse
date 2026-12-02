use laravel::model::create;
use laravel::prelude::*;

use crate::models::Coureur;

#[laravel::input(fills = Coureur)]
#[validate(anyone)]
pub struct NouveauCoureur {
    #[validate(required, min_length(2), max_length(50))]
    nom: String,
}

pub async fn index() -> laravel::Result<Json<Vec<Coureur>>> {
    Ok(Json(Coureur::query().order_by(Coureur::nom).get().await?))
}

pub async fn store(Valid(form): Valid<NouveauCoureur>) -> laravel::Result<(StatusCode, Json<Coureur>)> {
    let coureur = create!(Coureur { ..form }).await?;
    Ok((StatusCode::CREATED, Json(coureur)))
}

pub async fn show(coureur: Coureur) -> Json<Coureur> {
    Json(coureur)
}
