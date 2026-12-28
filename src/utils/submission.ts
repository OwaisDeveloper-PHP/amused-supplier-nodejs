import { isPdfUrl, parsePackedItemNotes, PhotoEntry, resolvePrimaryImageUrl, safeHttpUrl } from './sellWithUsMetadata';

// type Photo = { url: string; name?: string; type?: string };
type Photo = PhotoEntry;

export function fullName(s: { firstName: string | null; lastName: string | null }): string {
  const name = `${s.firstName ?? ''} ${s.lastName ?? ''}`.trim();
  return name || 'Unknown seller';
}

export function fullPhone(s: { countryCode: string | null; phone: string | null }): string {
  return `${s.countryCode ?? ''} ${s.phone ?? ''}`.trim();
}

/** Digits-only phone number (E.164-ish, no "+" or spaces) suitable for a wa.me WhatsApp link, or null if no phone is on file. */
export function whatsappNumber(s: { countryCode: string | null; phone: string | null }): string | null {
  const digits = fullPhone(s).replace(/[^0-9]/g, '');
  return digits || null;
}

export function allPhotos(s: { photos: unknown; extraPhotos: unknown }): Photo[] {
  const photos = Array.isArray(s.photos) ? (s.photos as Photo[]) : [];
  const extra = Array.isArray(s.extraPhotos) ? (s.extraPhotos as Photo[]) : [];
  return [...photos, ...extra];
}

export function visibleWearList(s: { visibleWear: unknown }): string[] {
  return Array.isArray(s.visibleWear) ? (s.visibleWear as string[]) : [];
}

export function isNoneOnlyWear(wearList: string[]): boolean {
  return (
    wearList.length > 0 &&
    wearList.every((item) => ['none', 'none of the above'].includes(item.trim().toLowerCase()))
  );
}

/** Resolves V5 metadata from dedicated columns with read-time fallback for older packed `notes`. */
export function resolveSubmissionMetadata(s: {
  notes: string | null;
  proofOfPurchase: string | null;
  receiptUrl: string | null;
  modelUnsure: boolean;
  newsletterOptIn: boolean;
  clientReference: string | null;
  imageUrl: string | null;
  photos: unknown;
  extraPhotos: unknown;
}) {
  const packed = parsePackedItemNotes(s.notes);
  const receiptUrl = safeHttpUrl(s.receiptUrl) ?? packed.receiptUrl;
  const photos = Array.isArray(s.photos) ? (s.photos as Photo[]) : [];
  const extraPhotos = Array.isArray(s.extraPhotos) ? (s.extraPhotos as Photo[]) : [];

  return {
    proofOfPurchase: s.proofOfPurchase ?? packed.proofOfPurchase,
    receiptUrl,
    receiptIsPdf: isPdfUrl(receiptUrl),
    modelUnsure: Boolean(s.modelUnsure || packed.modelUnsure),
    newsletterOptIn: Boolean(s.newsletterOptIn || packed.newsletterOptIn),
    clientReference: s.clientReference ?? packed.clientReference,
    remainingNotes: packed.remainingNotes,
    primaryImageUrl: resolvePrimaryImageUrl(s.imageUrl, photos, extraPhotos, receiptUrl),
  };
}

export function isApproved(s: { status: string }): boolean {
  return s.status === 'approved';
}

export function statusColor(status: string): string {
  if (status === 'approved') return 'success';
  if (status === 'rejected') return 'danger';
  return 'warning';
}
