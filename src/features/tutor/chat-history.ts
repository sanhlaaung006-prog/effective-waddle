export interface ChatReference {
  title: string;
  url?: string;
}

export interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps?: string[];
  layersUsed?: 0 | 1 | 2;
  sources?: string[];
  sourceLinks?: string[];
  references?: ChatReference[];
  label?: string;
  warning?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMsg[];
}

export interface ChatHistory {
  sessions: ChatSession[];
  activeId: string;
}

export const CHAT_HISTORY_KEY = "tt_chat_history_v1";
export const STREAM_TOKENS_PER_SECOND = 16;
const MAX_SESSIONS = 60;

export function chatId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createChatSession(now = Date.now()): ChatSession {
  return {
    id: chatId(),
    title: "New conversation",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function createInitialHistory(): ChatHistory {
  const session = createChatSession();
  return { sessions: [session], activeId: session.id };
}

export function titleFromQuestion(question: string): string {
  const clean = question.replace(/\s+/g, " ").trim();
  if (!clean) return "New conversation";
  return clean.length > 52 ? `${clean.slice(0, 49).trimEnd()}…` : clean;
}

export function sessionPreview(session: ChatSession): string {
  const last = session.messages[session.messages.length - 1];
  if (!last) return "No messages yet";
  const clean = last.content.replace(/\s+/g, " ").trim();
  return clean.length > 74 ? `${clean.slice(0, 71).trimEnd()}…` : clean;
}

function httpsUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function normalizeReferences(value: unknown): ChatReference[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const references = value.flatMap((item): ChatReference[] => {
    if (!item || typeof item !== "object") return [];
    const raw = item as { title?: unknown; url?: unknown };
    if (typeof raw.title !== "string" || !raw.title.trim()) return [];
    const url = httpsUrl(raw.url);
    return [{ title: raw.title.slice(0, 320), ...(url ? { url } : {}) }];
  });
  return references.length ? references.slice(0, 12) : undefined;
}

function normalizeMessage(value: unknown): ChatMsg | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<ChatMsg>;
  if ((raw.role !== "user" && raw.role !== "assistant") || typeof raw.content !== "string") return null;
  return {
    id: typeof raw.id === "string" ? raw.id : chatId(),
    role: raw.role,
    content: raw.content,
    ...(Array.isArray(raw.steps) ? { steps: raw.steps.filter((step): step is string => typeof step === "string") } : {}),
    ...(raw.layersUsed === 0 || raw.layersUsed === 1 || raw.layersUsed === 2 ? { layersUsed: raw.layersUsed } : {}),
    ...(Array.isArray(raw.sources) ? { sources: raw.sources.filter((source): source is string => typeof source === "string") } : {}),
    ...(Array.isArray(raw.sourceLinks)
      ? { sourceLinks: raw.sourceLinks.map(httpsUrl).filter((source): source is string => Boolean(source)).slice(0, 12) }
      : {}),
    ...(normalizeReferences(raw.references) ? { references: normalizeReferences(raw.references) } : {}),
    ...(typeof raw.label === "string" ? { label: raw.label } : {}),
    ...(typeof raw.warning === "string" ? { warning: raw.warning } : {}),
  };
}

/** Validate and migrate persisted browser state before it reaches the UI. */
export function normalizeHistory(value: unknown): ChatHistory {
  const raw = value && typeof value === "object" ? (value as Partial<ChatHistory>) : {};
  const sessions = (Array.isArray(raw.sessions) ? raw.sessions : [])
    .filter((session): session is ChatSession => Boolean(session) && typeof session === "object")
    .map((session) => ({
      id: typeof session.id === "string" ? session.id : chatId(),
      title: typeof session.title === "string" && session.title.trim() ? session.title : "New conversation",
      createdAt: typeof session.createdAt === "number" ? session.createdAt : 0,
      updatedAt:
        typeof session.updatedAt === "number"
          ? session.updatedAt
          : typeof session.createdAt === "number"
            ? session.createdAt
            : 0,
      messages: (Array.isArray(session.messages) ? session.messages : [])
        .map(normalizeMessage)
        .filter((message): message is ChatMsg => message !== null),
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_SESSIONS);

  if (!sessions.length) return createInitialHistory();
  const activeId = sessions.some((session) => session.id === raw.activeId) ? raw.activeId! : sessions[0].id;
  return { sessions, activeId };
}

export function updateSession(
  history: ChatHistory,
  sessionId: string,
  update: (session: ChatSession) => ChatSession
): ChatHistory {
  const sessions = history.sessions
    .map((session) => (session.id === sessionId ? update(session) : session))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_SESSIONS);
  return { ...history, sessions };
}

/** Keep whitespace attached to the preceding token so streamed text never collapses. */
export function tokenizeForStream(text: string): string[] {
  return text.match(/\S+\s*/g) ?? [];
}

function abortError(): DOMException {
  return new DOMException("The request was aborted.", "AbortError");
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      reject(abortError());
    };
    const timer = globalThis.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** Reveal an answer gradually instead of dumping a large response into the chat at once. */
export async function revealTokens(
  text: string,
  onToken: (partial: string) => void,
  signal: AbortSignal,
  tokensPerSecond = STREAM_TOKENS_PER_SECOND
): Promise<void> {
  const tokens = tokenizeForStream(text);
  const interval = 1000 / tokensPerSecond;
  let output = "";

  for (const token of tokens) {
    if (signal.aborted) throw abortError();
    output += token;
    onToken(output);
    await wait(interval, signal);
  }
}
