"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, Server, Sparkles } from "lucide-react";
import { loadAiConfig, type StoredAiConfig } from "@/lib/aiClientHeaders";
import { cn } from "@/lib/utils";

interface AiStatusPillProps {
  className?: string;
}

export function AiStatusPill({ className }: AiStatusPillProps) {
  const [mounted, setMounted] = useState(false);
  const [config, setConfig] = useState<StoredAiConfig | null>(null);
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [mockModeEnabled, setMockModeEnabled] = useState(true);

  useEffect(() => {
    setMounted(true);
    setConfig(loadAiConfig());

    fetch("/api/settings/ai-status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setServerKeyConfigured(Boolean(data.serverKeyConfigured));
          setMockModeEnabled(Boolean(data.mockModeEnabled));
        }
      })
      .catch(() => {
        // Keep conservative fallback state if status check fails.
      });
  }, []);

  if (!mounted) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-400",
          className
        )}
      >
        <Sparkles className="h-3.5 w-3.5" />
        Checking AI...
      </span>
    );
  }

  const hasUserKey = Boolean(config?.apiKey && config.apiKey.trim().length > 0);

  if (hasUserKey && config) {
    const label = config.provider === "openai" ? "OpenAI" : "Gemini";
    return (
      <Link
        href="/settings"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-sage-50 px-3 py-1 text-xs font-medium text-sage-700 transition hover:bg-sage-100",
          className
        )}
        title="Using your browser-stored API key"
      >
        <KeyRound className="h-3.5 w-3.5" />
        Your Key ({label})
      </Link>
    );
  }

  if (serverKeyConfigured && !mockModeEnabled) {
    return (
      <Link
        href="/settings"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50",
          className
        )}
        title="Using the server-configured Gemini API key"
      >
        <Server className="h-3.5 w-3.5 text-sage-600" />
        Server Key
      </Link>
    );
  }

  return (
    <Link
      href="/settings"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 transition hover:bg-amber-100",
        className
      )}
      title="Add your own API key in Settings for live AI"
    >
      <Sparkles className="h-3.5 w-3.5" />
      Demo Mode (Mock)
    </Link>
  );
}
