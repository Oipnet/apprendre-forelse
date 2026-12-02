use laravel::model::model;
use laravel::time::Timestamp;

#[model]
pub struct Coursier {
    pub id: i64,
    pub nom: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}
