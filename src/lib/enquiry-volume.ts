import type { CommonDictionary } from "@/i18n/types";
import type { VolumeOptionKey } from "@/components/enquiry/EnquiryControls";

export function getVolumeOptions(enquiry: CommonDictionary["enquiry"]): ReadonlyArray<{
  readonly key: VolumeOptionKey;
  readonly label: string;
}> {
  return [
    { key: "less-than-1", label: enquiry.volumeLessThanOne },
    { key: "1-5", label: enquiry.volumeOneToFive },
    { key: "6-plus", label: enquiry.volumeSixPlus },
    { key: "discuss", label: enquiry.volumeToBeDiscussed },
    { key: "custom", label: enquiry.volumeCustom },
  ];
}

export function resolveVolumeText(
  enquiry: CommonDictionary["enquiry"],
  selectedKey: VolumeOptionKey | "",
  customValue: string
): { readonly volume: string; readonly volumeOption: string } {
  if (!selectedKey) return { volume: "", volumeOption: "" };
  const option = getVolumeOptions(enquiry).find((item) => item.key === selectedKey);
  const label = option?.label ?? selectedKey;
  if (selectedKey === "custom") {
    return { volume: customValue.trim(), volumeOption: label };
  }
  return { volume: label, volumeOption: label };
}

export function formatWhatsApp(dialCode: string, phone: string): string {
  const cleanPhone = phone.trim();
  if (!cleanPhone) return "";
  if (cleanPhone.startsWith("+")) return cleanPhone;
  return `${dialCode} ${cleanPhone}`;
}
