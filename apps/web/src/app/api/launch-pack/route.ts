import { buildIntelLaunchPack, launchPackRequestSchema } from "@marketport/shared";
import { NextRequest, NextResponse } from "next/server";
import { scrapeProductPage } from "@marketport/shared";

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

  const scrapedPage = parsed.data.productUrl ? await scrapeProductPage(parsed.data.productUrl) : undefined;
  const launchPack = await buildIntelLaunchPack(parsed.data, scrapedPage ? { scrapedPage } : {});

  return NextResponse.json({ launchPack });
}
