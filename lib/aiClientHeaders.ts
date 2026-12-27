export type ClientAiProvider = "gemini" | "openai";

export interface StoredAiConfig {
  provider: ClientAiProvider;
  apiKey: string;
  model?: string;
}

export const AI_CONFIG_STORAGE_KEY = "stockpot_ai_config";

export function loadAiConfig(): StoredAiConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAiConfig>;
    const provider: ClientAiProvider =
      parsed.provider === "openai" ? "openai" : "gemini";
    const apiKey = typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "";
    const model =
      typeof parsed.model === "string" && parsed.model.trim().length > 0
        ? parsed.model.trim()
        : undefined;
    if (!apiKey) {
      return { provider, apiKey: "", ...(model ? { model } : {}) };
    }
    return { provider, apiKey, ...(model ? { model } : {}) };
  } catch {
    return null;
  }
}

export function saveAiConfig(config: StoredAiConfig): void {
  if (typeof window === "undefined") return;
  const payload: StoredAiConfig = {
    provider: config.provider === "openai" ? "openai" : "gemini",
    apiKey: config.apiKey.trim(),
    ...(config.model?.trim() ? { model: config.model.trim() } : {}),
  };
  window.localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(payload));
}

export function clearAiConfig(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
}

/**
 * Returns optional BYOK headers read from localStorage (never stored server-side).
 */
export function getAiHeaders(override?: StoredAiConfig | null): Record<string, string> {
  const config = override !== undefined ? override : loadAiConfig();
  if (!config || !config.apiKey || config.apiKey.trim().length === 0) {
    return {};
  }
  const headers: Record<string, string> = {
    "x-ai-provider": config.provider,
    "x-ai-key": config.apiKey.trim(),
  };
  if (config.model && config.model.trim().length > 0) {
    headers["x-ai-model"] = config.model.trim();
  }
  return headers;
}

export function formatAiErrorMessage(status: number, fallbackMessage?: string): string {
  if (status === 401 || status === 403) {
    return fallbackMessage || "Invalid API key — check your key in Settings.";
  }
  if (status === 429) {
    return fallbackMessage || "Rate limit exceeded — please wait a moment and try again.";
  }
  return fallbackMessage || "Something went wrong with the AI request. Please try again.";
}
