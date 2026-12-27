import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { isAiMockMode } from "@/lib/ai";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const serverKeyConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const mockModeEnabled = isAiMockMode();

  return NextResponse.json({
    serverKeyConfigured,
    mockModeEnabled,
  });
}
