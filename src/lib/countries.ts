export interface CountryOption {
  readonly code: string;
  readonly dial: string;
  readonly name: string;
}

const COUNTRY_DIAL_CODES: ReadonlyArray<readonly [string, string]> = [
  ["DE", "+49"],
  ["NL", "+31"],
  ["GB", "+44"],
  ["FR", "+33"],
  ["IT", "+39"],
  ["ES", "+34"],
  ["BE", "+32"],
  ["PL", "+48"],
  ["RO", "+40"],
  ["GR", "+30"],
  ["SE", "+46"],
  ["AT", "+43"],
  ["CH", "+41"],
  ["SA", "+966"],
  ["AE", "+971"],
  ["KW", "+965"],
  ["QA", "+974"],
  ["BH", "+973"],
  ["OM", "+968"],
  ["JO", "+962"],
  ["EG", "+20"],
  ["MA", "+212"],
  ["LB", "+961"],
  ["IQ", "+964"],
  ["RU", "+7"],
  ["KZ", "+7"],
  ["BY", "+375"],
  ["UZ", "+998"],
  ["US", "+1"],
  ["CA", "+1"],
  ["BR", "+55"],
  ["TR", "+90"],
  ["UA", "+380"],
  ["IN", "+91"],
  ["CN", "+86"],
  ["JP", "+81"],
  ["KR", "+82"],
  ["SG", "+65"],
  ["MY", "+60"],
  ["ID", "+62"],
  ["ZA", "+27"],
  ["KE", "+254"],
  ["NG", "+234"],
  ["AU", "+61"],
];

export function getCountryOptions(locale: string): readonly CountryOption[] {
  let displayNames: Intl.DisplayNames | null = null;
  try {
    displayNames = new Intl.DisplayNames([locale], { type: "region" });
  } catch {
    displayNames = null;
  }

  return COUNTRY_DIAL_CODES.map(([code, dial]) => ({
    code,
    dial,
    name: displayNames?.of(code) ?? code,
  })).sort((a, b) => a.name.localeCompare(b.name, locale));
}
