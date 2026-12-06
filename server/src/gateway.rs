use crate::config::{Config, ProviderConfig};
use crate::tutor::ChatMessage;
use reqwest::{header::RETRY_AFTER, StatusCode};
use serde::Serialize;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::sync::{OwnedSemaphorePermit, Semaphore};

#[derive(Clone)]
pub struct ProviderAnswer {
    pub text: String,
    pub provider: String,
    pub public: bool,
    pub latency_ms: u64,
}

#[derive(Debug)]
struct ProviderError {
    message: String,
    rate_limited: bool,
    retry_after: Option<Duration>,
}

impl ProviderError {
    fn new(message: impl Into<String>) -> Self {
        Self { message: message.into(), rate_limited: false, retry_after: None }
    }
}

#[derive(Default)]
struct Health {
    consecutive_failures: u32,
    cooldown_until: Option<Instant>,
    latency_ms: Option<f64>,
}

pub struct Provider {
    config: ProviderConfig,
    client: reqwest::Client,
    semaphore: Arc<Semaphore>,
    health: Mutex<Health>,
}

#[derive(Serialize)]
pub struct ProviderView {
    id: String,
    name: String,
    public: bool,
    available: bool,
    latency_ms: Option<u64>,
}

impl Provider {
    fn new(config: ProviderConfig, timeout: Duration) -> Result<Self, String> {
        let client = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(8))
            .timeout(timeout)
            .pool_max_idle_per_host(4)
            .user_agent("TutorTwin-Gateway/0.1")
            .build()
            .map_err(|error| format!("Could not create HTTP client for {}: {error}", config.id))?;
        Ok(Self {
            semaphore: Arc::new(Semaphore::new(config.max_concurrency)),
            config,
            client,
            health: Mutex::new(Health::default()),
        })
    }

    fn available(&self) -> bool {
        let mut health = self.health.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if let Some(until) = health.cooldown_until {
            if Instant::now() < until {
                return false;
            }
            health.cooldown_until = None;
        }
        true
    }

    fn record_success(&self, latency_ms: u64) {
        let mut health = self.health.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        health.consecutive_failures = 0;
        health.cooldown_until = None;
        health.latency_ms = Some(match health.latency_ms {
            Some(previous) => previous * 0.8 + latency_ms as f64 * 0.2,
            None => latency_ms as f64,
        });
    }

    fn record_error(&self, error: &ProviderError) {
        let mut health = self.health.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        health.consecutive_failures = health.consecutive_failures.saturating_add(1);
        if error.rate_limited {
            health.cooldown_until = Some(Instant::now() + error.retry_after.unwrap_or(Duration::from_secs(45)));
        } else if health.consecutive_failures >= 2 {
            health.cooldown_until = Some(Instant::now() + Duration::from_secs(15));
        }
    }

    fn view(&self) -> ProviderView {
        let health = self.health.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        ProviderView {
            id: self.config.id.clone(),
            name: self.config.name.clone(),
            public: self.config.public,
            available: health.cooldown_until.map(|until| Instant::now() >= until).unwrap_or(true),
            latency_ms: health.latency_ms.map(|value| value.round() as u64),
        }
    }

    async fn complete(&self, reasoning: bool, messages: &[ChatMessage]) -> Result<ProviderAnswer, ProviderError> {
        let model = if reasoning { &self.config.reasoning_model } else { &self.config.model };
        let url = format!("{}/chat/completions", self.config.base_url.trim_end_matches('/'));
        let body = serde_json::json!({
            "model": model,
            "messages": messages,
            "temperature": 0.4,
            "stream": false
        });
        let mut request = self.client.post(url).json(&body);
        if let Some(key) = self.config.api_key.as_deref().filter(|key| !key.trim().is_empty()) {
            request = request.bearer_auth(key);
        }

        let started = Instant::now();
        let response = request.send().await.map_err(|error| ProviderError::new(error.to_string()))?;
        let status = response.status();
        if !status.is_success() {
            let retry_after = response
                .headers()
                .get(RETRY_AFTER)
                .and_then(|value| value.to_str().ok())
                .and_then(|value| value.parse::<u64>().ok())
                .map(Duration::from_secs);
            let body = response.text().await.unwrap_or_default();
            let detail: String = body.chars().take(180).collect();
            return Err(ProviderError {
                message: format!("HTTP {status}: {detail}"),
                rate_limited: status == StatusCode::TOO_MANY_REQUESTS || status == StatusCode::PAYMENT_REQUIRED,
                retry_after,
            });
        }

        let data: serde_json::Value = response
            .json()
            .await
            .map_err(|error| ProviderError::new(format!("Invalid JSON response: {error}")))?;
        let text = data
            .pointer("/choices/0/message/content")
            .and_then(|value| value.as_str())
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .ok_or_else(|| ProviderError::new("Provider returned an empty answer"))?;
        Ok(ProviderAnswer {
            text: text.to_string(),
            provider: self.config.name.clone(),
            public: self.config.public,
            latency_ms: started.elapsed().as_millis() as u64,
        })
    }
}

pub struct Gateway {
    providers: Vec<Arc<Provider>>,
    cursor: AtomicUsize,
    global_limit: Arc<Semaphore>,
}

impl Gateway {
    pub fn new(config: &Config) -> Result<Self, String> {
        let providers = config
            .providers
            .iter()
            .cloned()
            .map(|provider| Provider::new(provider, config.request_timeout).map(Arc::new))
            .collect::<Result<Vec<_>, _>>()?;
        Ok(Self {
            providers,
            cursor: AtomicUsize::new(0),
            global_limit: Arc::new(Semaphore::new(config.max_concurrency)),
        })
    }

    pub fn provider_views(&self) -> Vec<ProviderView> {
        self.providers.iter().map(|provider| provider.view()).collect()
    }

    pub fn available_count(&self) -> usize {
        self.providers.iter().filter(|provider| provider.available()).count()
    }

    fn provider_order(&self) -> Vec<Arc<Provider>> {
        if self.providers.is_empty() {
            return Vec::new();
        }
        let start = self.cursor.fetch_add(1, Ordering::Relaxed) % self.providers.len();
        (0..self.providers.len())
            .map(|offset| self.providers[(start + offset) % self.providers.len()].clone())
            .filter(|provider| provider.available())
            .collect()
    }

    pub async fn complete(&self, reasoning: bool, messages: &[ChatMessage]) -> Result<ProviderAnswer, String> {
        let _global: OwnedSemaphorePermit = self
            .global_limit
            .clone()
            .acquire_owned()
            .await
            .map_err(|_| "Gateway is shutting down".to_string())?;

        let order = self.provider_order();
        if order.is_empty() {
            return Err("All provider routes are cooling down after rate limits or errors. Try again shortly.".into());
        }

        let mut errors = Vec::new();
        for provider in order {
            let _permit = provider
                .semaphore
                .clone()
                .acquire_owned()
                .await
                .map_err(|_| "Provider limiter is closed".to_string())?;
            match provider.complete(reasoning, messages).await {
                Ok(answer) => {
                    provider.record_success(answer.latency_ms);
                    return Ok(answer);
                }
                Err(error) => {
                    provider.record_error(&error);
                    errors.push(format!("{}: {}", provider.config.name, error.message));
                }
            }
        }
        Err(errors.join(" | "))
    }
}
