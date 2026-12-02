use laravel::prelude::*;

use crate::http::handlers::coursiers;

pub fn routes(route: &mut Router) {
    route.get("/coursiers", coursiers::index);
    route.post("/coursiers", coursiers::store);
    route.get("/coursiers/{coursier}", coursiers::show);
}
