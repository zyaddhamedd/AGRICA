export type EnquirySource =
  | "produce-home"
  | "produce-quote"
  | "herbs-home"
  | "herbs-enquiry";

export interface EnquiryItem {
  readonly id: string;
  readonly name: string;
  readonly subtitle?: string;
}

export interface EnquiryPayload {
  readonly source: EnquirySource;
  readonly locale: string;
  readonly product?: string;
  readonly category?: string;
  readonly format?: string;
  readonly destination: string;
  readonly volume: string;
  readonly company: string;
  readonly email: string;
  readonly items?: readonly EnquiryItem[];
  readonly honeypot?: string;
  readonly startedAt?: number;
}

export type ValidationResult =
  | { readonly ok: true; readonly kind: "spam" }
  | { readonly ok: true; readonly kind: "valid"; readonly data: EnquiryPayload }
  | { readonly ok: false; readonly error: string; readonly status: number };

const VALID_SOURCES = new Set<EnquirySource>([
  "produce-home",
  "produce-quote",
  "herbs-home",
  "herbs-enquiry",
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_HUMAN_SUBMIT_MS = 1200;

function sanitizeLine(value: unknown, maxLength = 300): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\r\n\t\x00-\x1F\x7F]+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function validateEnquiryPayload(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Invalid request payload.", status: 400 };
  }

  const body = raw as Record<string, unknown>;
  const honeypot = sanitizeLine(body.honeypot, 200);
  if (honeypot.length > 0) {
    return { ok: true, kind: "spam" };
  }

  if (typeof body.startedAt === "number" && Number.isFinite(body.startedAt)) {
    const elapsed = Date.now() - body.startedAt;
    if (elapsed >= 0 && elapsed < MIN_HUMAN_SUBMIT_MS) {
      return { ok: true, kind: "spam" };
    }
  }

  const source = sanitizeLine(body.source, 40) as EnquirySource;
  if (!VALID_SOURCES.has(source)) {
    return { ok: false, error: "Invalid enquiry source.", status: 400 };
  }

  const locale = sanitizeLine(body.locale, 10).toLowerCase() || "en";
  const destination = sanitizeLine(body.destination, 250);
  const volume = sanitizeLine(body.volume, 250);
  const company = sanitizeLine(body.company, 250);
  const email = sanitizeLine(body.email, 254).toLowerCase();
  const product = sanitizeLine(body.product, 300);
  const category = sanitizeLine(body.category, 120);
  const format = sanitizeLine(body.format, 120);

  if (!destination || !volume || !company || !email) {
    return { ok: false, error: "Please complete all required fields.", status: 400 };
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "Please enter a valid work email address.", status: 400 };
  }

  if (source === "herbs-home" && (!category || !format)) {
    return { ok: false, error: "Please select a category and format.", status: 400 };
  }

  let items: EnquiryItem[] | undefined;
  if (source === "produce-quote" || source === "herbs-enquiry") {
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return { ok: false, error: "Please select at least one product.", status: 400 };
    }
    items = body.items
      .slice(0, 50)
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const record = item as Record<string, unknown>;
        const id = sanitizeLine(record.id, 120);
        const name = sanitizeLine(record.name, 200);
        const subtitle = sanitizeLine(record.subtitle, 200);
        if (!name) return null;
        return {
          id: id || name,
          name,
          ...(subtitle ? { subtitle } : {}),
        };
      })
      .filter((item): item is EnquiryItem => item !== null);

    if (items.length === 0) {
      return { ok: false, error: "Please select at least one valid product.", status: 400 };
    }
  }

  return {
    ok: true,
    kind: "valid",
    data: {
      source,
      locale,
      ...(product ? { product } : {}),
      ...(category ? { category } : {}),
      ...(format ? { format } : {}),
      destination,
      volume,
      company,
      email,
      ...(items ? { items } : {}),
    },
  };
}

interface SourceMeta {
  readonly division: "Produce" | "Herbs & Spices";
  readonly formLabel: string;
}

const SOURCE_META: Record<EnquirySource, SourceMeta> = {
  "produce-home": { division: "Produce", formLabel: "Produce Homepage Trade Form" },
  "produce-quote": { division: "Produce", formLabel: "Produce Quotation Drawer" },
  "herbs-home": { division: "Herbs & Spices", formLabel: "Herbs & Spices Homepage Form" },
  "herbs-enquiry": { division: "Herbs & Spices", formLabel: "Herbs & Spices Enquiry Drawer" },
};

function formatCairoTimestamp(date: Date): string {
  try {
    return `${new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date)} (Cairo / EET)`;
  } catch {
    return date.toISOString();
  }
}

export function buildEnquiryEmail(
  data: EnquiryPayload,
  now = new Date()
): { readonly subject: string; readonly html: string; readonly text: string } {
  const meta = SOURCE_META[data.source];
  const timestamp = formatCairoTimestamp(now);
  const subject = `[AGRICA ${meta.division}] Trade Enquiry — ${data.company}`;
  const replySubject = encodeURIComponent(`Re: AGRICA ${meta.division} Trade Enquiry — ${data.company}`);
  const replyHref = `mailto:${encodeURIComponent(data.email)}?subject=${replySubject}`;

  const detailRows: Array<readonly [string, string]> = [
    ["Division", meta.division],
    ["Source Form", meta.formLabel],
    ["Language", data.locale.toUpperCase()],
    ["Submitted", timestamp],
    ["Company", data.company],
    ["Work Email", data.email],
    ["Destination", data.destination],
    ["Estimated Volume", data.volume],
  ];

  if (data.product) detailRows.push(["Product", data.product]);
  if (data.category) detailRows.push(["Category", data.category]);
  if (data.format) detailRows.push(["Format", data.format]);

  const rowsHtml = detailRows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #e6e2d8;color:#5a6359;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;width:36%;vertical-align:top;">
            ${escapeHtml(label)}
          </td>
          <td style="padding:10px 14px;border-bottom:1px solid #e6e2d8;color:#1b281e;font-size:14px;line-height:1.45;vertical-align:top;">
            ${
              label === "Work Email"
                ? `<a href="mailto:${escapeHtml(value)}" style="color:#1f3d28;text-decoration:underline;">${escapeHtml(value)}</a>`
                : escapeHtml(value)
            }
          </td>
        </tr>`
    )
    .join("");

  const itemsHtml =
    data.items && data.items.length > 0
      ? `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-collapse:collapse;border:1px solid #e6e2d8;background-color:#fbfaf7;">
          <tr>
            <td colspan="2" style="padding:10px 14px;background-color:#efeae0;color:#1f3d28;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;">
              Selected Products (${data.items.length})
            </td>
          </tr>
          ${data.items
            .map(
              (item) => `
            <tr>
              <td style="padding:10px 14px;border-top:1px solid #e6e2d8;color:#1b281e;font-size:14px;font-weight:600;">
                ${escapeHtml(item.name)}
              </td>
              <td style="padding:10px 14px;border-top:1px solid #e6e2d8;color:#5a6359;font-size:13px;text-align:right;">
                ${escapeHtml(item.subtitle ?? "")}
              </td>
            </tr>`
            )
            .join("")}
        </table>`
      : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f1ea;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1b281e;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f1ea;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #dfd9cc;">
          <tr>
            <td style="background-color:#1f3526;padding:24px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="color:#f7f5f0;font-size:18px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;">
                    AGRICA
                  </td>
                  <td align="right" style="color:#c9b88c;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">
                    ${escapeHtml(meta.division)}
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding-top:10px;color:#d8dfd8;font-size:13px;line-height:1.4;">
                    New B2B Trade Enquiry · ${escapeHtml(meta.formLabel)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:1px solid #e6e2d8;">
                ${rowsHtml}
              </table>
              ${itemsHtml}
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px;">
                <tr>
                  <td style="background-color:#1f3526;">
                    <a href="${replyHref}" style="display:inline-block;padding:12px 22px;color:#f7f5f0;font-size:13px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;text-decoration:none;">
                      Reply to ${escapeHtml(data.company)}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#fbfaf7;border-top:1px solid #e6e2d8;color:#6c736b;font-size:12px;line-height:1.5;">
              AGRICA · Egyptian Agricultural Exports · www.agriculturecairo.com
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const itemsText =
    data.items && data.items.length > 0
      ? `\nSelected Products (${data.items.length}):\n${data.items
          .map((item) => `- ${item.name}${item.subtitle ? ` (${item.subtitle})` : ""}`)
          .join("\n")}\n`
      : "";

  const text = [
    `AGRICA — ${meta.division} Trade Enquiry`,
    `Source: ${meta.formLabel}`,
    `Language: ${data.locale.toUpperCase()}`,
    `Submitted: ${timestamp}`,
    "",
    ...detailRows.slice(4).map(([k, v]) => `${k}: ${v}`),
    itemsText,
    `Reply directly to: ${data.email}`,
  ].join("\n");

  return { subject, html, text };
}
