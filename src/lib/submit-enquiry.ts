import type { EnquiryItem, EnquirySource } from "@/lib/enquiry-email";

export interface SubmitEnquiryInput {
  readonly source: EnquirySource;
  readonly locale: string;
  readonly product?: string;
  readonly products?: readonly string[];
  readonly category?: string;
  readonly format?: string;
  readonly destination: string;
  readonly destinationCountry?: string;
  readonly destinationPort?: string;
  readonly volume: string;
  readonly volumeOption?: string;
  readonly company: string;
  readonly email: string;
  readonly whatsapp?: string;
  readonly notes?: string;
  readonly items?: readonly EnquiryItem[];
  readonly honeypot?: string;
  readonly startedAt?: number;
}

export interface SubmitEnquiryResult {
  readonly ok: boolean;
  readonly error?: string;
}

export async function submitEnquiry(
  input: SubmitEnquiryInput
): Promise<SubmitEnquiryResult> {
  try {
    const response = await fetch("/api/enquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });

    const data = (await response.json().catch(() => null)) as
      | { ok?: boolean; error?: string }
      | null;

    if (!response.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.error,
      };
    }

    return { ok: true };
  } catch {
    return { ok: false };
  }
}
