use laravel::prelude::*;

use crate::http::handlers::coureurs;

pub fn routes(route: &mut Router) {
    route.get("/coureurs", coureurs::index);
    route.post("/coureurs", coureurs::store);
    route.get("/coureurs/{coureur}", coureurs::show);
}
