mod config;
mod gateway;
mod tutor;

use axum::{
    extract::{DefaultBodyLimit, State},
    http::{header::CONTENT_TYPE, HeaderValue, Method},
    routing::{get, post},
    Json, Router,
};
use config::Config;
use gateway::{Gateway, ProviderView};
use std::sync::Arc;
use tower_http::{cors::CorsLayer, trace::TraceLayer};
use tutor::{TutorRequest, TutorResponse};

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "tutortwin_gateway=info,tower_http=info".into()),
        )
        .init();

    let config = Config::from_env().unwrap_or_else(|error| {
        eprintln!("Configuration error: {error}");
        std::process::exit(2);
    });
    let gateway = Arc::new(Gateway::new(&config).unwrap_or_else(|error| {
        eprintln!("Gateway startup error: {error}");
        std::process::exit(2);
    }));

    let cors = match config.allowed_origin.as_deref() {
        Some(origin) => {
            let value = origin.parse::<HeaderValue>().unwrap_or_else(|_| {
                eprintln!("Invalid TUTORTWIN_ALLOWED_ORIGIN: {origin}");
                std::process::exit(2);
            });
            CorsLayer::new()
                .allow_origin(value)
                .allow_methods([Method::GET, Method::POST])
                .allow_headers([CONTENT_TYPE])
        }
        None => CorsLayer::permissive(),
    };

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/providers", get(providers))
        .route("/api/tutor", post(tutor))
        .layer(DefaultBodyLimit::max(64 * 1024))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(gateway);

    let listener = tokio::net::TcpListener::bind(config.bind)
        .await
        .unwrap_or_else(|error| {
            eprintln!("Could not bind {}: {error}", config.bind);
            std::process::exit(2);
        });
    tracing::info!("TutorTwin gateway listening on http://{}", config.bind);
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("Gateway server failed");
}

async fn health(State(gateway): State<Arc<Gateway>>) -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "status": "ok",
        "providers": gateway.provider_views().len(),
        "available": gateway.available_count(),
    }))
}

async fn providers(State(gateway): State<Arc<Gateway>>) -> Json<Vec<ProviderView>> {
    Json(gateway.provider_views())
}

async fn tutor(
    State(gateway): State<Arc<Gateway>>,
    Json(request): Json<TutorRequest>,
) -> Result<Json<TutorResponse>, tutor::TutorError> {
    tutor::run(&gateway, request).await.map(Json)
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
}
