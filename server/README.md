# TutorTwin Rust gateway

An async provider gateway for TutorTwin. It keeps provider credentials on the server, limits
concurrency, rotates across configured provider routes, honors rate-limit cooldowns and performs
two-layer tutor orchestration.

This gateway does **not** harvest, discover or extract credentials. Private providers are configured
only with API keys you own or are authorized to use, supplied through server environment variables.

## Requirements

- Rust 1.82+
- Network access to crates.io for the first build

## Run locally

```bash
cd server
cp .env.example .env
cargo run
```

The gateway listens on `0.0.0.0:8787` by default.

## Connect the web app

Set a public build-time URL for the gateway and rebuild the web app:

```bash
VITE_TUTORTWIN_GATEWAY_URL=http://localhost:8787 npm run build
```

When that variable is present, **Rust gateway** becomes the default tutor connection. If it is not
present, the app keeps its browser keyless/free and offline modes and shows the gateway option as
unavailable.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Gateway liveness and provider availability |
| GET | `/api/providers` | Safe provider metadata, health and latency; no secrets |
| POST | `/api/tutor` | Two-layer tutor request |

Request body for `/api/tutor`:

```json
{
  "question": "Explain percentage change",
  "context": "Retrieved curriculum passages",
  "deep_mode": false
}
```

## Private providers

Provider metadata is supplied as JSON in `TUTORTWIN_PRIVATE_PROVIDERS_JSON`. Each entry references
the **name** of an environment variable containing an authorized key:

```bash
export OPENAI_API_KEY='your-own-key'
export TUTORTWIN_PRIVATE_PROVIDERS_JSON='[
  {
    "id": "openai",
    "name": "OpenAI",
    "base_url": "https://api.openai.com/v1",
    "model": "gpt-4o-mini",
    "reasoning_model": "gpt-4o",
    "api_key_env": "OPENAI_API_KEY",
    "max_concurrency": 4
  }
]'
```

The gateway never accepts private keys from browser requests and never returns them in API
responses. Rotation means selecting healthy, configured provider routes for failover and load
distribution. A provider that returns a rate-limit response is placed in cooldown; the gateway does
not retry that same provider to evade its limit.

## Concurrency model

- Tokio async runtime with a global concurrency semaphore.
- Per-provider concurrency limits to protect accounts and upstream services.
- Reqwest connection pooling and explicit connect/request timeouts.
- Atomic round-robin provider selection with health and latency tracking.
- No blocking work on async worker threads.

## Production notes

- Set `TUTORTWIN_ALLOWED_ORIGIN` to the web app origin.
- Put the gateway behind HTTPS and your normal authentication/rate-limiting layer.
- Add per-user quotas before exposing it publicly.
- Use a process manager or container orchestrator to keep it running.
