use serde::Deserialize;
use std::{env, net::SocketAddr, time::Duration};

#[derive(Clone, Debug)]
pub struct ProviderConfig {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub model: String,
    pub reasoning_model: String,
    /// Loaded from a server environment variable. Never accepted from the browser.
    pub api_key: Option<String>,
    pub public: bool,
    pub max_concurrency: usize,
}

#[derive(Clone, Debug)]
pub struct Config {
    pub bind: SocketAddr,
    pub providers: Vec<ProviderConfig>,
    pub allowed_origin: Option<String>,
    pub max_concurrency: usize,
    pub request_timeout: Duration,
}

#[derive(Debug, Deserialize)]
struct PrivateProviderSpec {
    id: String,
    name: Option<String>,
    base_url: String,
    model: String,
    reasoning_model: Option<String>,
    /// Name of the environment variable that contains an authorized key.
    api_key_env: Option<String>,
    max_concurrency: Option<usize>,
}

fn env_bool(name: &str, default: bool) -> bool {
    env::var(name)
        .ok()
        .and_then(|value| match value.to_ascii_lowercase().as_str() {
            "1" | "true" | "yes" | "on" => Some(true),
            "0" | "false" | "no" | "off" => Some(false),
            _ => None,
        })
        .unwrap_or(default)
}

fn env_usize(name: &str, default: usize) -> usize {
    env::var(name).ok().and_then(|value| value.parse().ok()).filter(|value| *value > 0).unwrap_or(default)
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let bind = env::var("TUTORTWIN_BIND")
            .unwrap_or_else(|_| "0.0.0.0:8787".into())
            .parse::<SocketAddr>()
            .map_err(|error| format!("Invalid TUTORTWIN_BIND: {error}"))?;

        let mut private = Vec::new();
        if let Ok(raw) = env::var("TUTORTWIN_PRIVATE_PROVIDERS_JSON") {
            let specs: Vec<PrivateProviderSpec> = serde_json::from_str(&raw)
                .map_err(|error| format!("Invalid TUTORTWIN_PRIVATE_PROVIDERS_JSON: {error}"))?;
            for spec in specs {
                let api_key = match spec.api_key_env {
                    Some(name) => Some(env::var(&name).map_err(|_| {
                        format!("Environment variable {name} is required by private provider {}", spec.id)
                    })?),
                    None => None,
                };
                private.push(ProviderConfig {
                    name: spec.name.unwrap_or_else(|| spec.id.clone()),
                    id: spec.id,
                    base_url: spec.base_url,
                    model: spec.model,
                    reasoning_model: spec.reasoning_model.unwrap_or_else(|| "gpt-4o-mini".into()),
                    api_key,
                    public: false,
                    max_concurrency: spec.max_concurrency.unwrap_or(4).max(1),
                });
            }
        }

        let prefer_private = env_bool("TUTORTWIN_PREFER_PRIVATE", !private.is_empty());
        let mut providers = Vec::new();
        if prefer_private {
            providers.extend(private.iter().cloned());
        }
        if env_bool("TUTORTWIN_ENABLE_PUBLIC", true) {
            let model = env::var("TUTORTWIN_PUBLIC_MODEL").unwrap_or_else(|_| "openai-fast".into());
            providers.push(ProviderConfig {
                id: "pollinations-free".into(),
                name: "Pollinations Classic".into(),
                base_url: env::var("TUTORTWIN_PUBLIC_BASE_URL")
                    .unwrap_or_else(|_| "https://text.pollinations.ai/openai".into()),
                reasoning_model: model.clone(),
                model,
                api_key: None,
                public: true,
                max_concurrency: env_usize("TUTORTWIN_PUBLIC_CONCURRENCY", 1),
            });
        }
        if !prefer_private {
            providers.extend(private);
        }
        if providers.is_empty() {
            return Err("No provider routes configured. Enable public access or configure a private provider.".into());
        }

        Ok(Self {
            bind,
            providers,
            allowed_origin: env::var("TUTORTWIN_ALLOWED_ORIGIN").ok().filter(|value| !value.is_empty()),
            max_concurrency: env_usize("TUTORTWIN_MAX_CONCURRENCY", 32),
            request_timeout: Duration::from_secs(env_usize("TUTORTWIN_REQUEST_TIMEOUT_SECS", 40) as u64),
        })
    }
}
