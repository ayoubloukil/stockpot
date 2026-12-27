import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { scanPantryImage } from "@/lib/ai";
import { AiUpstreamError, parseAiHeaders } from "@/lib/aiConfig";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

type AllowedMime = "image/jpeg" | "image/png" | "image/webp";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const headerResult = parseAiHeaders(req.headers);
  if (!headerResult.ok) {
    return NextResponse.json({ error: headerResult.error }, { status: 400 });
  }

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let base64Data = "";
    let mimeType: AllowedMime | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("image");

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Please attach an image file under the 'image' field." },
          { status: 400 }
        );
      }

      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        return NextResponse.json(
          {
            error: `Unsupported image type "${file.type}". Allowed types: image/jpeg, image/png, image/webp.`,
          },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: "Image exceeds the 5MB maximum file size limit." },
          { status: 413 }
        );
      }

      mimeType = file.type as AllowedMime;
      const arrayBuffer = await file.arrayBuffer();
      base64Data = Buffer.from(arrayBuffer).toString("base64");
    } else if (contentType.includes("application/json")) {
      const body = (await req.json()) as {
        imageBase64?: unknown;
        mimeType?: unknown;
      };

      if (typeof body.imageBase64 !== "string" || body.imageBase64.trim() === "") {
        return NextResponse.json(
          { error: "imageBase64 is required when sending JSON." },
          { status: 400 }
        );
      }

      let rawBase64 = body.imageBase64.trim();
      let detectedMime = typeof body.mimeType === "string" ? body.mimeType.trim() : "";

      const dataUrlMatch = rawBase64.match(/^data:([^;]+);base64,(.+)$/);
      if (dataUrlMatch) {
        detectedMime = dataUrlMatch[1];
        rawBase64 = dataUrlMatch[2];
      }

      if (!ALLOWED_MIME_TYPES.has(detectedMime)) {
        return NextResponse.json(
          {
            error: `Unsupported image type "${detectedMime || "unknown"}". Allowed types: image/jpeg, image/png, image/webp.`,
          },
          { status: 400 }
        );
      }

      const byteLength = Buffer.from(rawBase64, "base64").length;
      if (byteLength > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: "Image exceeds the 5MB maximum file size limit." },
          { status: 413 }
        );
      }

      mimeType = detectedMime as AllowedMime;
      base64Data = rawBase64;
    } else {
      return NextResponse.json(
        { error: "Send multipart/form-data with an 'image' file or JSON with imageBase64." },
        { status: 415 }
      );
    }

    const result = await scanPantryImage(base64Data, mimeType, headerResult.config);
    // Intentionally NOT persisted to DB: human-in-the-loop review modal confirms items first.
    return NextResponse.json({
      items: result.items,
      mock: result.mock,
      usedMockMode: result.usedMockMode,
      provider: result.provider,
      source: result.source,
    });
  } catch (error) {
    if (error instanceof AiUpstreamError) {
      return NextResponse.json(
        { error: error.message, provider: error.provider },
        { status: error.status }
      );
    }
    console.error("Pantry scan error:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { error: "Failed to analyze pantry image." },
      { status: 500 }
    );
  }
}
