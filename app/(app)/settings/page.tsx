"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  Zap,
} from "lucide-react";
import {
  clearAiConfig,
  formatAiErrorMessage,
  getAiHeaders,
  loadAiConfig,
  saveAiConfig,
  type ClientAiProvider,
} from "@/lib/aiClientHeaders";
import { useToast } from "@/components/ToastProvider";

export default function SettingsPage() {
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [provider, setProvider] = useState<ClientAiProvider>("gemini");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = loadAiConfig();
    if (stored) {
      setProvider(stored.provider);
      setApiKey(stored.apiKey);
      setModel(stored.model ?? "");
      setHasSavedKey(Boolean(stored.apiKey));
    }
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      toast({
        tone: "warning",
        title: "Enter an API key first",
        description: "Paste your Gemini or OpenAI key before saving.",
      });
      return;
    }

    saveAiConfig({
      provider,
      apiKey: trimmedKey,
      model: model.trim() || undefined,
    });
    setHasSavedKey(true);
    toast({
      tone: "success",
      title: "API key saved locally",
      description: `Configured ${provider === "openai" ? "OpenAI" : "Google Gemini"} in your browser storage.`,
    });
  }

  function handleClear() {
    clearAiConfig();
    setApiKey("");
    setModel("");
    setHasSavedKey(false);
    setShowKey(false);
    toast({
      tone: "info",
      title: "API key cleared",
      description: "Removed from localStorage. Stockpot will fall back to server key or Demo Mode.",
    });
  }

  async function handleTestConnection() {
    setTesting(true);
    try {
      const headers = getAiHeaders(
        apiKey.trim()
          ? {
              provider,
              apiKey: apiKey.trim(),
              model: model.trim() || undefined,
            }
          : null
      );

      const res = await fetch("/api/settings/test-ai", {
        method: "POST",
        headers,
      });

      const data = (await res.json()) as {
        ok?: boolean;
        provider?: string;
        message?: string;
      };

      if (!res.ok || !data.ok) {
        toast({
          tone: "error",
          title: "Connection test failed",
          description: formatAiErrorMessage(res.status, data.message),
        });
        return;
      }

      toast({
        tone: data.provider === "mock" ? "info" : "success",
        title:
          data.provider === "mock"
            ? "Demo Mode active"
            : "Connection successful",
        description: data.message,
      });
    } catch {
      toast({
        tone: "error",
        title: "Network error",
        description: "Unable to reach /api/settings/test-ai.",
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          AI Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Bring Your Own Key (BYOK) to power pantry scanning and meal generation with your own account.
        </p>
      </div>

      {/* Privacy Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-sage-200 bg-sage-50/70 p-4 text-sm text-sage-900">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sage-700" />
        <p className="leading-relaxed">
          Your API key is stored locally in your browser and sent directly to our
          API route per request. It is never saved to our database.
        </p>
      </div>

      <form onSubmit={handleSave} className="card space-y-5 p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-50 text-sage-700">
              <KeyRound className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">
                Provider Configuration
              </h2>
              <p className="text-xs text-slate-500">
                Stored under <code className="font-mono">localStorage.stockpot_ai_config</code>
              </p>
            </div>
          </div>
          {mounted && hasSavedKey && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sage-50 px-2.5 py-1 text-xs font-medium text-sage-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Key saved
            </span>
          )}
        </div>

        <div>
          <label
            htmlFor="ai-provider"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            AI Provider
          </label>
          <select
            id="ai-provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value as ClientAiProvider)}
            className="input"
          >
            <option value="gemini">Google Gemini (default)</option>
            <option value="openai">OpenAI</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="ai-key"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            API Key
          </label>
          <div className="relative">
            <input
              id="ai-key"
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                provider === "openai" ? "sk-..." : "AIza..."
              }
              autoComplete="off"
              spellCheck={false}
              className="input pr-11 font-mono text-xs sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? "Hide API key" : "Show API key"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              {showKey ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="ai-model"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Model override{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="ai-model"
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={
              provider === "openai" ? "gpt-4o-mini" : "gemini-2.0-flash"
            }
            className="input"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            Leave blank to use the recommended default model for{" "}
            {provider === "openai" ? "OpenAI (gpt-4o-mini)" : "Google Gemini (gemini-2.0-flash)"}.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap gap-2.5">
            <button type="submit" className="btn-primary">
              Save Key
            </button>
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="btn-secondary"
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Zap className="h-4 w-4" />
              )}
              {testing ? "Testing..." : "Test Connection"}
            </button>
          </div>
          <button
            type="button"
            onClick={handleClear}
            disabled={!mounted || (!hasSavedKey && !apiKey)}
            className="btn-ghost text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="h-4 w-4" />
            Clear Key
          </button>
        </div>
      </form>
    </div>
  );
}
