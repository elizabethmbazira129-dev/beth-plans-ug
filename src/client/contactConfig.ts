export const CONCIERGE_EMAIL = 'bethplansug@gmail.com';

export interface ContactNumberConfig {
  id: string;
  display: string;
  telHref: string;
  waHref: string;
}

const WHATSAPP_QUERY =
  'text=Hello%20Beth%20Plans%20UG%2C%20I%20would%20like%20to%20plan%20an%20event.';

export const CONTACT_NUMBERS: readonly ContactNumberConfig[] = [
  {
    id: 'primary',
    display: '0786 850 893',
    telHref: 'tel:+256786850893',
    waHref: `https://wa.me/256786850893?${WHATSAPP_QUERY}`,
  },
  {
    id: 'secondary',
    display: '0704 577 319',
    telHref: 'tel:+256704577319',
    waHref: `https://wa.me/256704577319?${WHATSAPP_QUERY}`,
  },
] as const;

export function buildConciergeMailto(options?: {
  senderName?: string;
  eventDistrict?: string;
  inquiryMessage?: string;
}): string {
  const name = options?.senderName?.trim() || '';
  const district = options?.eventDistrict?.trim() || 'Kampala';
  const message =
    options?.inquiryMessage?.trim() ||
    'I would like to inquire about planning an upcoming celebration.';

  return `mailto:${CONCIERGE_EMAIL}?subject=${encodeURIComponent(
    `BETH PLANS UG Concierge Inquiry${name ? ` — ${name}` : ''}`
  )}&body=${encodeURIComponent(
    `Hello BETH PLANS UG Concierge,\n\nName: ${name || 'Guest'}\nDistrict: ${district}\n\nInquiry:\n${message}`
  )}`;
}
