use laravel::prelude::*;

pub fn routes(route: &mut Router) {
    route.get("/", async || "Bienvenue chez Les Coursiers du Rhône");
}
