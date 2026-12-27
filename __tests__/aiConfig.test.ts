import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  mapUpstreamStatusToError,
  parseAiHeaders,
  resolveAiConfig,
} from "../lib/aiConfig.ts";

describe("parseAiHeaders", () => {
  it("accepts missing or empty BYOK headers cleanly", () => {
    const result = parseAiHeaders(new Headers());
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.config.apiKey, undefined);
      assert.equal(result.config.provider, undefined);
    }

    const empty = parseAiHeaders({ "x-ai-key": "   ", "x-ai-provider": "" });
    assert.equal(empty.ok, true);
    if (empty.ok) {
      assert.equal(empty.config.apiKey, undefined);
    }
  });

  it("rejects invalid x-ai-provider values", () => {
    const result = parseAiHeaders({ "x-ai-provider": "anthropic", "x-ai-key": "sk-123" });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.match(result.error, /Invalid x-ai-provider/i);
    }
  });

  it("rejects whitespace inside x-ai-key without echoing the key", () => {
    const badKey = "bad key secret-value";
    const result = parseAiHeaders({ "x-ai-provider": "openai", "x-ai-key": badKey });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.error.includes("secret-value"), false);
    }
  });
});

describe("resolveAiConfig priority & fallback", () => {
  it("prioritizes BYOK header key over server key and AI_MOCK_MODE=true", () => {
    const resolved = resolveAiConfig(
      { provider: "openai", apiKey: "user-openai-key" },
      { GEMINI_API_KEY: "server-key", AI_MOCK_MODE: "true" }
    );
    assert.equal(resolved.source, "byok");
    assert.equal(resolved.provider, "openai");
    assert.equal(resolved.apiKey, "user-openai-key");
    assert.equal(resolved.model, DEFAULT_OPENAI_MODEL);
    assert.equal(resolved.usedMockMode, false);
  });

  it("uses custom x-ai-model override when provided with BYOK key", () => {
    const resolved = resolveAiConfig(
      { provider: "gemini", apiKey: "user-gemini-key", model: "gemini-2.5-flash" },
      {}
    );
    assert.equal(resolved.source, "byok");
    assert.equal(resolved.provider, "gemini");
    assert.equal(resolved.model, "gemini-2.5-flash");
  });

  it("falls back to server GEMINI_API_KEY when no BYOK key and AI_MOCK_MODE is not true", () => {
    const resolved = resolveAiConfig(
      {},
      { GEMINI_API_KEY: "server-gemini-key", AI_MOCK_MODE: "false" }
    );
    assert.equal(resolved.source, "server");
    assert.equal(resolved.provider, "gemini");
    assert.equal(resolved.apiKey, "server-gemini-key");
    assert.equal(resolved.model, DEFAULT_GEMINI_MODEL);
    assert.equal(resolved.usedMockMode, false);
  });

  it("falls back to mock mode when no BYOK key and AI_MOCK_MODE=true", () => {
    const resolved = resolveAiConfig(
      {},
      { GEMINI_API_KEY: "server-gemini-key", AI_MOCK_MODE: "true" }
    );
    assert.equal(resolved.source, "mock");
    assert.equal(resolved.usedMockMode, true);
    assert.equal(resolved.apiKey, "");
  });

  it("falls back to mock mode when neither BYOK nor server key exists", () => {
    const resolved = resolveAiConfig({}, {});
    assert.equal(resolved.source, "mock");
    assert.equal(resolved.usedMockMode, true);
  });
});

describe("mapUpstreamStatusToError", () => {
  it("maps 401 and 403 to 401 with actionable message", () => {
    const err401 = mapUpstreamStatusToError("openai", 401);
    const err403 = mapUpstreamStatusToError("gemini", 403);
    assert.equal(err401.status, 401);
    assert.equal(err403.status, 401);
    assert.match(err401.message, /Settings/i);
    assert.match(err403.message, /Settings/i);
  });

  it("maps 429 to 429 rate limit error", () => {
    const err = mapUpstreamStatusToError("openai", 429);
    assert.equal(err.status, 429);
    assert.match(err.message, /rate limit/i);
  });
});
