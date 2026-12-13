import { NextRequest, NextResponse } from "next/server";
import { addInsight } from "@/lib/data";
import { checkDurableRateLimit, trustedRequestIdentifier } from "@/lib/rate-limit";

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  try {
    const limit = await checkDurableRateLimit({
      identifier: trustedRequestIdentifier(request.headers),
      scope: "ask-share",
      limit: 8,
      windowSeconds: 600,
    });
    if (!limit.allowed) return json({ error: "Please wait before sharing another topic." }, 429);

    const body = await request.json().catch(() => null);
    if (
      !body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => key !== "topic" && key !== "scripture") ||
      typeof body.topic !== "string" || !body.topic.trim() || body.topic.length > 1500 ||
      typeof body.scripture !== "string" || body.scripture.length > 100
    ) return json({ error: "Check your topic and Scripture reference." }, 400);

    await addInsight({ topic: body.topic.trim(), scripture: body.scripture.trim() });
    return json({ success: true }, 201);
  } catch {
    return json({ error: "We couldn’t save your topic. Please try again." }, 503);
  }
}
