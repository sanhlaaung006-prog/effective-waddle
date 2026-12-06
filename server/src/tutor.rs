use crate::gateway::Gateway;
use axum::{http::StatusCode, response::IntoResponse, Json};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ChatMessage {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Deserialize)]
pub struct TutorRequest {
    pub question: String,
    #[serde(default)]
    pub context: String,
    #[serde(default)]
    pub deep_mode: bool,
}

#[derive(Debug, Serialize)]
pub struct TutorResponse {
    pub answer: String,
    pub steps: Vec<String>,
    pub layers_used: u8,
    pub provider: Option<String>,
    pub warning: Option<String>,
}

pub enum TutorError {
    BadRequest(String),
    Upstream(String),
}

impl IntoResponse for TutorError {
    fn into_response(self) -> axum::response::Response {
        let (status, message) = match self {
            Self::BadRequest(message) => (StatusCode::BAD_REQUEST, message),
            Self::Upstream(message) => (StatusCode::BAD_GATEWAY, message),
        };
        (status, Json(serde_json::json!({ "error": message }))).into_response()
    }
}

const SYSTEM: &str = r#"You are TutorTwin, a patient expert tutor for GED and Cambridge IGCSE students.
Rules:
- Teach step by step; show working, not just final answers.
- Use the retrieved context where relevant. If it is insufficient, say so and use sound general curriculum knowledge.
- Be encouraging, concise and age-appropriate. Never ask for private information.
- Use short paragraphs and bullet steps.
- End with one short practice question for the student when natural."#;

fn needs_reasoning(question: &str) -> bool {
    let lower = question.to_ascii_lowercase();
    [
        "solve", "derive", "prove", "compare", "why", "explain how", "step by step", "worked",
        "calculate", "essay", "analyze", "analyse", "evaluate", "difference between", "word problem",
    ]
    .iter()
    .any(|needle| lower.contains(needle))
}

fn truncate_chars(value: &str, max: usize) -> String {
    if value.chars().count() <= max {
        value.to_string()
    } else {
        value.chars().take(max).collect::<String>() + "\n[Context truncated for endpoint limits]"
    }
}

pub async fn run(gateway: &Gateway, request: TutorRequest) -> Result<TutorResponse, TutorError> {
    let question = request.question.trim();
    if question.is_empty() {
        return Err(TutorError::BadRequest("Question cannot be empty.".into()));
    }
    if question.chars().count() > 4000 {
        return Err(TutorError::BadRequest("Question is too long (4,000 character limit).".into()));
    }
    let context = if request.context.trim().is_empty() {
        "(no retrieved context)".to_string()
    } else {
        truncate_chars(request.context.trim(), 8000)
    };

    let mut steps = vec!["Gateway accepted the question and applied provider routing.".to_string()];
    let layer1_messages = vec![
        ChatMessage { role: "system".into(), content: SYSTEM.into() },
        ChatMessage {
            role: "user".into(),
            content: format!(
                "Retrieved context:\n{context}\n\nStudent question: {question}\n\nIf this needs multi-step reasoning, derivation, comparison or careful evaluation, start your reply with the exact token ROUTE:REASONING on its own first line, then give your best draft. Otherwise answer directly and teach step by step."
            ),
        },
    ];

    let layer1 = gateway
        .complete(false, &layer1_messages)
        .await
        .map_err(TutorError::Upstream)?;
    steps.push(format!("Layer 1 · {} answered in {} ms.", layer1.provider, layer1.latency_ms));

    let trimmed = layer1.text.trim_start();
    let flagged = trimmed
        .get(..15)
        .map(|prefix| prefix.eq_ignore_ascii_case("ROUTE:REASONING"))
        .unwrap_or(false);
    let draft = if flagged {
        trimmed.chars().skip(15).collect::<String>().trim().to_string()
    } else {
        trimmed.to_string()
    };
    let hard = flagged || needs_reasoning(question);
    let auto_layer2 = hard && !layer1.public;
    let use_layer2 = request.deep_mode || auto_layer2;

    if !use_layer2 {
        if hard && layer1.public {
            steps.push(
                "Layer 1 answered in one pass. Anonymous public endpoints have a cooldown; Deep Mode can request a second pass."
                    .into(),
            );
        } else {
            steps.push("Layer 1 answered directly — no second reasoning pass needed.".into());
        }
        return Ok(TutorResponse {
            answer: draft,
            steps,
            layers_used: 1,
            provider: Some(layer1.provider),
            warning: layer1.public.then(|| {
                "Free public AI is best-effort and rate-limited. Verify important answers with a textbook or teacher.".into()
            }),
        });
    }

    let draft_for_review: String = draft.chars().take(if layer1.public { 3000 } else { 12000 }).collect();
    let layer2_messages = vec![
        ChatMessage { role: "system".into(), content: SYSTEM.into() },
        ChatMessage {
            role: "user".into(),
            content: format!(
                "Retrieved context:\n{context}\n\nStudent question: {question}\n\nA fast first draft said:\n{draft_for_review}\n\nProduce the final teaching answer. Correct any errors, show clean step-by-step working, explain why each step works, and finish with one quick check question."
            ),
        },
    ];
    steps.push("Layer 2 · checking the draft and reasoning through the solution.".into());
    match gateway.complete(true, &layer2_messages).await {
        Ok(layer2) => {
            steps.push(format!("Layer 2 · {} refined the answer in {} ms.", layer2.provider, layer2.latency_ms));
            Ok(TutorResponse {
                answer: layer2.text,
                steps,
                layers_used: 2,
                provider: Some(format!("{} → {}", layer1.provider, layer2.provider)),
                warning: (layer1.public || layer2.public).then(|| {
                    "Public AI is best-effort and rate-limited. Verify important answers with a textbook or teacher.".into()
                }),
            })
        }
        Err(error) => {
            steps.push("Layer 2 could not run, so the Layer 1 answer is shown instead.".into());
            Ok(TutorResponse {
                answer: draft,
                steps,
                layers_used: 1,
                provider: Some(layer1.provider),
                warning: Some(format!("Reasoning pass unavailable: {error}")),
            })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{needs_reasoning, truncate_chars};

    #[test]
    fn routes_multistep_questions_to_reasoning() {
        assert!(needs_reasoning("Solve this step by step"));
        assert!(needs_reasoning("Compare mitosis and meiosis"));
        assert!(!needs_reasoning("What is the capital of France?"));
    }

    #[test]
    fn context_limit_preserves_short_text_and_bounds_long_text() {
        assert_eq!(truncate_chars("short", 10), "short");
        let long = "a".repeat(100);
        let truncated = truncate_chars(&long, 20);
        assert!(truncated.starts_with(&"a".repeat(20)));
        assert!(truncated.contains("truncated"));
    }
}
