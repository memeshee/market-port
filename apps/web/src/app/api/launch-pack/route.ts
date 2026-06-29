import { buildLaunchPack, launchPackRequestSchema } from "@marketport/shared";
import { NextRequest, NextResponse } from "next/server";
import { inspectPublicUrl } from "@/lib/url-inspection";

export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = launchPackRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid launch-pack request."
      },
      { status: 400 }
    );
  }

  const inspection = parsed.data.productUrl ? await inspectPublicUrl(parsed.data.productUrl) : undefined;
  const launchPack = buildLaunchPack(parsed.data, inspection ? { urlInspection: inspection } : {});

  return NextResponse.json({ launchPack });
}
