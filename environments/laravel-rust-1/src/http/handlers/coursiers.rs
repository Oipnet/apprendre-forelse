use laravel::model::create;
use laravel::prelude::*;

use crate::models::Coursier;

#[laravel::input(fills = Coursier)]
#[validate(anyone)]
pub struct NouveauCoursier {
    #[validate(required, min_length(2), max_length(50))]
    nom: String,
}

pub async fn index() -> laravel::Result<Json<Vec<Coursier>>> {
    Ok(Json(Coursier::query().order_by(Coursier::nom).get().await?))
}

pub async fn store(Valid(form): Valid<NouveauCoursier>) -> laravel::Result<(StatusCode, Json<Coursier>)> {
    let coursier = create!(Coursier { ..form }).await?;
    Ok((StatusCode::CREATED, Json(coursier)))
}

pub async fn show(coursier: Coursier) -> Json<Coursier> {
    Json(coursier)
}
