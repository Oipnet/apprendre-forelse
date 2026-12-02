use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("coursiers", |table| {
            table.id();
            table.string("nom");
            table.timestamps();
        })
        .await
}
