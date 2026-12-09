const USER_AGENT =
  "OpenStartCatalog/1.0 (+https://github.com/sanhlaaung006-prog/effective-waddle; educational metadata aggregator)";

export async function fetchText(url: string, timeoutMs = 12_000, expectedHost?: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/html,application/json;q=0.9,*/*;q=0.8",
        "accept-language": "en",
      },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).hostname}`);
    if (expectedHost) {
      const finalUrl = new URL(response.url || url);
      if (finalUrl.protocol !== "https:" || finalUrl.hostname !== expectedHost) {
        throw new Error("The source redirected outside the approved host.");
      }
    }
    const text = await response.text();
    if (text.length > 4_000_000) throw new Error(`Response too large from ${new URL(url).hostname}`);
    return text;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson<T>(url: string, timeoutMs = 12_000): Promise<T> {
  return JSON.parse(await fetchText(url, timeoutMs)) as T;
}

export function absoluteUrl(value: string | undefined, base: string): string | undefined {
  if (!value) return undefined;
  try {
    return new URL(value, base).toString();
  } catch {
    return undefined;
  }
}