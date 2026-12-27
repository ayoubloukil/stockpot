import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { testAiConnection } from "@/lib/ai";
import { AiUpstreamError, parseAiHeaders } from "@/lib/aiConfig";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { ok: false, provider: "none", message: "Unauthorized" },
      { status: 401 }
    );
  }

  const headerResult = parseAiHeaders(req.headers);
  if (!headerResult.ok) {
    return NextResponse.json(
      { ok: false, provider: "invalid", message: headerResult.error },
      { status: 400 }
    );
  }

  try {
    const result = await testAiConnection(headerResult.config);
    return NextResponse.json({
      ok: result.ok,
      provider: result.provider,
      message: result.message,
    });
  } catch (error) {
    if (error instanceof AiUpstreamError) {
      return NextResponse.json(
        { ok: false, provider: error.provider, message: error.message },
        { status: error.status }
      );
    }
    console.error("Test AI error:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      {
        ok: false,
        provider: headerResult.config.provider ?? "gemini",
        message: "Failed to reach the AI provider. Please try again.",
      },
      { status: 502 }
    );
  }
}
