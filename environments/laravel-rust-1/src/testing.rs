use laravel::Application;
use laravel::foundation::ApplicationBuilder;

pub fn create() -> Application {
    configure().create()
}

pub fn configure() -> ApplicationBuilder {
    crate::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_envs([
            ("APP_ENV", "testing"),
            ("APP_DEBUG", "true"),
            ("DB_CONNECTION", "sqlite"),
            ("DATABASE_URL", "sqlite::memory:"),
            ("CACHE_STORE", "memory"),
            ("SESSION_DRIVER", "memory"),
            ("QUEUE_CONNECTION", "sync"),
            ("MAIL_MAILER", "log"),
            ("BROADCAST_CONNECTION", "discard"),
            ("FEATURE_STORE", "memory"),
            ("WORKFLOW_STORE", "memory"),
            ("OTEL_SDK_DISABLED", "true"),
            ("INERTIA_SSR", "false"),
        ])
        .refresh_database()
}
