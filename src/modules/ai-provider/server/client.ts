export type AIProviderKind = "GEMINI" | "OPENAI" | "ANTHROPIC" | "OPENAI_COMPATIBLE";
export type AIProviderConfigInput = {
  id: string;
  name: string;
  provider: string;
  baseUrl: string | null;
  model: string;
  apiKey: string;
};

type JsonObject = Record<string, unknown>;

export class AIProviderError extends Error {
  status: number;
  retryAfterMs: number;
  constructor(message: string, status: number, retryAfterMs = 0) {
    super(message);
    this.name = "AIProviderError";
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

function asObject(value: unknown): JsonObject | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null;
}
function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
function textValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function retryDelay(response: Response, body: string) {
  const header = response.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
    if (Number.isFinite(ms) && ms > 0) return Math.min(ms, 24 * 60 * 60 * 1000);
  }
  try {
    const parsed = asObject(JSON.parse(body));
    const error = asObject(parsed?.error);
    for (const item of asArray(error?.details)) {
      const retry = asObject(item)?.retryDelay;
      const match = typeof retry === "string" ? retry.match(/^(\d+(?:\.\d+)?)s$/) : null;
      if (match) return Number(match[1]) * 1000;
    }
  } catch { /* non-JSON provider error */ }
  const match = body.match(/retry in\s+(?:(\d+(?:\.\d+)?)h)?\s*(?:(\d+(?:\.\d+)?)m)?\s*(?:(\d+(?:\.\d+)?)s)?/i);
  if (match && (match[1] || match[2] || match[3])) {
    return (Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0)) * 1000;
  }
  return response.status === 429 ? 5 * 60 * 1000 : 0;
}

function endpoint(base: string, suffix: string) {
  return base.replace(/\/+$/, "") + suffix;
}

function extractCompletion(payload: unknown, provider: string): { text: string; truncated: boolean } {
  const root = asObject(payload);
  if (provider === "GEMINI") {
    const candidate = asObject(asArray(root?.candidates)[0]);
    const content = asObject(candidate?.content);
    return {
      text: asArray(content?.parts).map((part) => textValue(asObject(part)?.text)).join(""),
      truncated: candidate?.finishReason === "MAX_TOKENS",
    };
  }
  if (provider === "ANTHROPIC") {
    return {
      text: asArray(root?.content).filter((part) => asObject(part)?.type === "text")
        .map((part) => textValue(asObject(part)?.text)).join(""),
      truncated: root?.stop_reason === "max_tokens",
    };
  }
  const choice = asObject(asArray(root?.choices)[0]);
  const message = asObject(choice?.message);
  const content = message?.content;
  return {
    text: typeof content === "string" ? content :
      Array.isArray(content) ? content.map((part) => textValue(asObject(part)?.text)).join("") : "",
    truncated: choice?.finish_reason === "length",
  };
}

function providerTimeoutMs(): number {
  const configured = Number(process.env.AI_PROVIDER_TIMEOUT_MS || 25000);
  if (!Number.isFinite(configured)) return 25000;
  return Math.max(5000, Math.min(25000, Math.floor(configured)));
}

function outputTokenLimit(): number {
  const configured = Number(process.env.AI_MAX_OUTPUT_TOKENS || 8192);
  if (!Number.isFinite(configured)) return 8192;
  return Math.max(1024, Math.min(16000, Math.floor(configured)));
}

export async function generateProviderJson(config: AIProviderConfigInput, prompt: string) {
  const provider = config.provider.toUpperCase();
  let url = "";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  let body: Record<string, unknown>;

  if (provider === "GEMINI") {
    const base = config.baseUrl || "https://generativelanguage.googleapis.com/v1beta";
    url = endpoint(base, "/models/" + encodeURIComponent(config.model) + ":generateContent");
    headers["x-goog-api-key"] = config.apiKey;
    body = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: outputTokenLimit() } };
  } else if (provider === "ANTHROPIC") {
    const base = config.baseUrl || "https://api.anthropic.com/v1";
    url = endpoint(base, "/messages");
    headers["x-api-key"] = config.apiKey;
    headers["anthropic-version"] = "2023-06-01";
    body = { model: config.model, max_tokens: outputTokenLimit(), temperature: 0.3, messages: [{ role: "user", content: prompt }] };
  } else if (provider === "OPENAI" || provider === "OPENAI_COMPATIBLE") {
    const base = config.baseUrl || "https://api.openai.com/v1";
    url = endpoint(base, "/chat/completions");
    headers.Authorization = "Bearer " + config.apiKey;
    body = { model: config.model, messages: [{ role: "user", content: prompt }], temperature: 0.3, max_tokens: outputTokenLimit(), response_format: { type: "json_object" } };
  } else {
    throw new AIProviderError("Jenis penyedia AI tidak didukung.", 400);
  }

  let response: Response;
  const send = async () => fetch(url, {
    method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(providerTimeoutMs()),
  });
  try {
    response = await send();
    // Beberapa endpoint OpenAI-compatible tidak mendukung response_format.
    // Jika parameter tersebut ditolak, ulangi sekali tanpa JSON mode; JSON tetap diwajibkan oleh prompt.
    if (!response.ok && provider === "OPENAI_COMPATIBLE" && response.status === 400) {
      const firstError = await response.text().catch(() => "");
      if (/response_format|json_object|structured output|json mode/i.test(firstError)) {
        delete body.response_format;
        response = await send();
      } else {
        throw new AIProviderError(provider + " API HTTP " + response.status + ": " + firstError.slice(0, 1000),
          response.status, retryDelay(response, firstError));
      }
    }
  } catch (error) {
    if (error instanceof AIProviderError) throw error;
    throw new AIProviderError(error instanceof Error ? error.message : "Koneksi ke penyedia AI gagal.", 503);
  }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new AIProviderError(provider + " API HTTP " + response.status + ": " + text.slice(0, 1000), response.status, retryDelay(response, text));
  }
  const payload: unknown = await response.json();
  const completion = extractCompletion(payload, provider);
  if (completion.truncated) {
    throw new AIProviderError("Respons AI terpotong karena mencapai batas output token (" + outputTokenLimit() + ").", 502);
  }
  const raw = completion.text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
  if (!raw) throw new AIProviderError("Respons AI kosong.", 502);
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new AIProviderError("Respons AI bukan JSON valid.", 502); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new AIProviderError("Struktur respons AI tidak valid.", 502);
  return parsed as Record<string, unknown>;
}
