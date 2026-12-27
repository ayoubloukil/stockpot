import { z } from "zod";

export const AI_PROVIDERS = ["gemini", "openai"] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];
export type AiModeSource = "byok" | "server" | "mock";

export const DEFAULT_GEMINI_MODEL = "gemini-2.0-flash";
export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

export const aiProviderSchema = z.enum(AI_PROVIDERS);

export const aiHeaderConfigSchema = z.object({
  provider: aiProviderSchema.optional(),
  apiKey: z.string().trim().min(1).max(512).optional(),
  model: z.string().trim().min(1).max(120).optional(),
});

export type ParsedAiHeaderConfig = z.infer<typeof aiHeaderConfigSchema>;

export interface ResolvedAiConfig {
  source: AiModeSource;
  provider: AiProvider;
  apiKey: string;
  model: string;
  usedMockMode: boolean;
}

export interface AiEnvLike {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  AI_MOCK_MODE?: string;
  [key: string]: string | undefined;
}

export class AiUpstreamError extends Error {
  readonly status: number;
  readonly provider: AiProvider;

  constructor(provider: AiProvider, status: number, message: string) {
    super(message);
    this.name = "AiUpstreamError";
    this.provider = provider;
    this.status = status;
  }
}

export function getProviderLabel(provider: AiProvider): string {
  return provider === "openai" ? "OpenAI" : "Google Gemini";
}

export function getDefaultModelForProvider(provider: AiProvider): string {
  return provider === "openai" ? DEFAULT_OPENAI_MODEL : DEFAULT_GEMINI_MODEL;
}

function readHeaderValue(
  headers: Headers | Record<string, string | null | undefined>,
  name: string
): string | undefined {
  const raw =
    headers instanceof Headers
      ? headers.get(name)
      : headers[name] ?? headers[name.toLowerCase()];
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Parses and validates optional BYOK headers without ever echoing or logging key values.
 */
export function parseAiHeaders(
  headers: Headers | Record<string, string | null | undefined>
):
  | { ok: true; config: ParsedAiHeaderConfig }
  | { ok: false; error: string } {
  const rawProvider = readHeaderValue(headers, "x-ai-provider")?.toLowerCase();
  const rawKey = readHeaderValue(headers, "x-ai-key");
  const rawModel = readHeaderValue(headers, "x-ai-model");

  if (rawProvider && !aiProviderSchema.safeParse(rawProvider).success) {
    return {
      ok: false,
      error: 'Invalid x-ai-provider header. Expected "gemini" or "openai".',
    };
  }

  if (rawKey && /\s/.test(rawKey)) {
    return {
      ok: false,
      error: "Invalid API key format in x-ai-key header — check your key in Settings.",
    };
  }

  const parsed = aiHeaderConfigSchema.safeParse({
    provider: rawProvider,
    apiKey: rawKey,
    model: rawModel,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: "Invalid AI configuration headers.",
    };
  }

  return { ok: true, config: parsed.data };
}

/**
 * Resolves which AI credentials/mode to use for a single request.
 * Priority:
 * 1. User BYOK key (`x-ai-key`) for the requested provider (never persisted).
 * 2. Server `GEMINI_API_KEY` when `AI_MOCK_MODE !== "true"`.
 * 3. Deterministic mock mode fallback.
 */
export function resolveAiConfig(
  headerConfig: ParsedAiHeaderConfig = {},
  env: AiEnvLike = process.env
): ResolvedAiConfig {
  const requestedProvider: AiProvider = headerConfig.provider ?? "gemini";

  if (headerConfig.apiKey && headerConfig.apiKey.trim().length > 0) {
    return {
      source: "byok",
      provider: requestedProvider,
      apiKey: headerConfig.apiKey.trim(),
      model: headerConfig.model || getDefaultModelForProvider(requestedProvider),
      usedMockMode: false,
    };
  }

  const serverKey = env.GEMINI_API_KEY?.trim() ?? "";
  const mockForced = env.AI_MOCK_MODE?.toLowerCase() === "true";

  if (serverKey.length > 0 && !mockForced) {
    return {
      source: "server",
      provider: "gemini",
      apiKey: serverKey,
      model: env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
      usedMockMode: false,
    };
  }

  return {
    source: "mock",
    provider: requestedProvider,
    apiKey: "",
    model: "mock",
    usedMockMode: true,
  };
}

/**
 * Maps upstream provider HTTP statuses into safe, actionable user-facing errors.
 */
export function mapUpstreamStatusToError(
  provider: AiProvider,
  status: number
): AiUpstreamError {
  const label = getProviderLabel(provider);
  if (status === 401 || status === 403) {
    return new AiUpstreamError(
      provider,
      401,
      `Invalid or unauthorized ${label} API key — check your key in Settings.`
    );
  }
  if (status === 429) {
    return new AiUpstreamError(
      provider,
      429,
      `${label} rate limit exceeded — please wait a moment and try again.`
    );
  }
  return new AiUpstreamError(
    provider,
    502,
    `${label} API request failed (HTTP ${status}).`
  );
}
