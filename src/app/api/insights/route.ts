import { NextRequest, NextResponse } from "next/server";
import { getInsights, deleteInsight } from "@/lib/data";
import { verifyToken } from "@/lib/auth";

function authorized(request: NextRequest) {
  const header = request.headers.get("authorization");
  return header?.startsWith("Bearer ") && verifyToken(header.slice(7));
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return json({ error: "Unauthorized" }, 401);
  try {
    return json({ insights: await getInsights() });
  } catch {
    return json({ error: "Failed to fetch insights" }, 503);
  }
}

export async function DELETE(request: NextRequest) {
  if (!authorized(request)) return json({ error: "Unauthorized" }, 401);
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return json({ error: "Insight ID is required" }, 400);
  try {
    if (!await deleteInsight(id)) return json({ error: "Insight not found" }, 404);
    return json({ success: true });
  } catch {
    return json({ error: "Failed to delete insight" }, 503);
  }
}
