import { NextResponse } from "next/server";
import { buildEnquiryEmail, validateEnquiryPayload } from "@/lib/enquiry-email";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 16_384;
const DEDUP_WINDOW_MS = 15_000;
const recentSubmissions = new Map<string, number>();

function isDuplicateSubmission(key: string): boolean {
  const now = Date.now();
  for (const [entryKey, expiresAt] of recentSubmissions.entries()) {
    if (expiresAt <= now) {
      recentSubmissions.delete(entryKey);
    }
  }
  if (recentSubmissions.size > 500) {
    recentSubmissions.clear();
  }
  const existing = recentSubmissions.get(key);
  if (existing && existing > now) {
    return true;
  }
  recentSubmissions.set(key, now + DEDUP_WINDOW_MS);
  return false;
}

export async function POST(request: Request): Promise<NextResponse> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Request payload too large." },
      { status: 413 }
    );
  }

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to read request body." },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Request payload too large." },
      { status: 413 }
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const validation = validateEnquiryPayload(parsedBody);
  if (!validation.ok) {
    return NextResponse.json(
      { ok: false, error: validation.error },
      { status: validation.status }
    );
  }

  if (validation.kind === "spam") {
    return NextResponse.json({ ok: true });
  }

  const { data } = validation;
  const dedupKey = JSON.stringify([
    data.source,
    data.email,
    data.company,
    data.destination,
    data.volume,
    data.product ?? "",
    data.products?.join(",") ?? "",
    data.category ?? "",
    data.format ?? "",
    data.whatsapp ?? "",
    data.notes ?? "",
    data.items?.map((item) => item.id).join(",") ?? "",
  ]);

  if (isDuplicateSubmission(dedupKey)) {
    return NextResponse.json(
      { ok: false, error: "This enquiry was already submitted. Please wait a moment." },
      { status: 429 }
    );
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const toEmail = process.env.ENQUIRY_TO_EMAIL?.trim() || "info@agriculturecairo.com";
  const fromEmail =
    process.env.ENQUIRY_FROM_EMAIL?.trim() ||
    "AGRICA Trade Desk <noreply@mail.agriculturecairo.com>";

  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "Email delivery is not configured yet." },
      { status: 503 }
    );
  }

  const { subject, html, text } = buildEnquiryEmail(data);

  try {
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: data.email,
        subject,
        html,
        text,
      }),
    });

    if (!resendResponse.ok) {
      console.error(`Resend API error: HTTP ${resendResponse.status}`);
      return NextResponse.json(
        { ok: false, error: "Unable to send your enquiry right now. Please try again or email us directly." },
        { status: 502 }
      );
    }

    const result = (await resendResponse.json()) as { id?: string };
    return NextResponse.json({ ok: true, id: result.id ?? null });
  } catch (error) {
    console.error("Resend request failed:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { ok: false, error: "Network error while sending your enquiry. Please try again." },
      { status: 502 }
    );
  }
}
