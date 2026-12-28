export interface PhotoEntry {
  url: string;
  name?: string;
  type?: string;
}

export interface ParsedItemNotes {
  proofOfPurchase: string | null;
  receiptUrl: string | null;
  modelUnsure: boolean;
  newsletterOptIn: boolean;
  clientReference: string | null;
  remainingNotes: string | null;
}

export interface ExtractedV5Metadata {
  proofOfPurchase: string | null;
  receiptUrl: string | null;
  modelUnsure: boolean;
  newsletterOptIn: boolean;
  clientReference: string | null;
  imageUrl: string | null;
}

/** Returns a sanitized http/https URL string, or null for empty/unsafe values. */
export function safeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

/** Returns true when a URL points to a PDF (including Cloudinary /raw/upload/ assets). */
export function isPdfUrl(raw: string | null | undefined): boolean {
  const clean = safeHttpUrl(raw);
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    const pathLower = parsed.pathname.toLowerCase();
    return pathLower.endsWith('.pdf') || pathLower.includes('/raw/upload/');
  } catch {
    return false;
  }
}

function parseBooleanFlag(raw: unknown): boolean | null {
  if (typeof raw === 'boolean') return raw;
  if (raw === null || raw === undefined) return null;
  const normalized = String(raw).trim().toLowerCase();
  if (!normalized) return null;
  if (['yes', 'true', '1', 'on'].includes(normalized)) return true;
  if (['no', 'false', '0', 'off'].includes(normalized)) return false;
  return null;
}

function normalizeProofOfPurchase(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const boolVal = parseBooleanFlag(raw);
  if (boolVal === true) return 'Yes';
  if (boolVal === false) return 'No';
  const trimmed = String(raw).trim();
  return trimmed || null;
}

/** Parses V5 ` | `-delimited metadata segments packed inside `contact[Item_Notes]`. */
export function parsePackedItemNotes(rawNotes: string | null | undefined): ParsedItemNotes {
  const empty: ParsedItemNotes = {
    proofOfPurchase: null,
    receiptUrl: null,
    modelUnsure: false,
    newsletterOptIn: false,
    clientReference: null,
    remainingNotes: null,
  };

  if (!rawNotes?.trim()) return empty;

  const segments = rawNotes
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  const remaining: string[] = [];

  for (const segment of segments) {
    let match = segment.match(/^proof\s+of\s+purchase\s*:\s*(.*)$/i);
    if (match) {
      empty.proofOfPurchase = normalizeProofOfPurchase(match[1]);
      continue;
    }

    match = segment.match(/^receipt\s+url\s*:\s*(.*)$/i);
    if (match) {
      empty.receiptUrl = safeHttpUrl(match[1]);
      continue;
    }

    match = segment.match(/^model\s+unsure\s*:\s*(.*)$/i);
    if (match) {
      empty.modelUnsure = parseBooleanFlag(match[1]) === true;
      continue;
    }

    match = segment.match(/^newsletter\s+opt-?in\s*:\s*(.*)$/i);
    if (match) {
      empty.newsletterOptIn = parseBooleanFlag(match[1]) === true;
      continue;
    }

    match = segment.match(/^submission\s+ref\s*:\s*(.*)$/i);
    if (match) {
      const ref = match[1].trim();
      empty.clientReference = ref || null;
      continue;
    }

    remaining.push(segment);
  }

  empty.remainingNotes = remaining.length > 0 ? remaining.join(' | ') : null;
  return empty;
}

function readStandaloneValue(
  body: Record<string, unknown>,
  contact: Record<string, string>,
  keys: string[]
): unknown {
  for (const key of keys) {
    const bodyVal = body[key];
    if (bodyVal !== undefined && bodyVal !== null && String(bodyVal).trim() !== '') {
      return bodyVal;
    }
    const contactVal = contact[key];
    if (contactVal !== undefined && contactVal !== null && contactVal.trim() !== '') {
      return contactVal;
    }
  }
  return undefined;
}

/** Resolves primary image URL (explicit image_url -> photos[0] -> extraPhotos[0] -> image receipt -> null). */
export function resolvePrimaryImageUrl(
  explicitImageUrl: unknown,
  photos: PhotoEntry[],
  extraPhotos: PhotoEntry[],
  receiptUrl: string | null
): string | null {
  const explicit = safeHttpUrl(explicitImageUrl);
  if (explicit && !isPdfUrl(explicit)) return explicit;

  for (const photo of [...photos, ...extraPhotos]) {
    const candidate = safeHttpUrl(photo?.url);
    if (candidate && !isPdfUrl(candidate)) return candidate;
  }

  const receipt = safeHttpUrl(receiptUrl);
  if (receipt && !isPdfUrl(receipt)) return receipt;

  return null;
}

/**
 * Extracts V5 metadata from standalone request keys (top-level or `contact[...]`)
 * with automatic fallback to ` | `-delimited pairs packed inside `contact[Item_Notes]`.
 */
export function extractV5Metadata(
  body: Record<string, unknown>,
  contact: Record<string, string>,
  photos: PhotoEntry[],
  extraPhotos: PhotoEntry[]
): ExtractedV5Metadata {
  const packed = parsePackedItemNotes(contact.Item_Notes);

  const standaloneProof = readStandaloneValue(body, contact, ['proof_of_purchase', 'Proof_of_Purchase', 'Proof_Of_Purchase']);
  const standaloneReceipt = readStandaloneValue(body, contact, ['receipt_url', 'Receipt_URL']);
  const standaloneUnsure = readStandaloneValue(body, contact, ['model_unsure', 'Model_Unsure']);
  const standaloneNewsletter = readStandaloneValue(body, contact, ['newsletter_opt_in', 'Newsletter_Opt_In']);
  const standaloneRef = readStandaloneValue(body, contact, ['submission_ref', 'Submission_Ref', 'client_reference']);
  const standaloneImage = readStandaloneValue(body, contact, ['image_url', 'Image_URL']);

  const proofOfPurchase =
    standaloneProof !== undefined ? normalizeProofOfPurchase(standaloneProof) : packed.proofOfPurchase;

  const receiptUrl =
    standaloneReceipt !== undefined ? safeHttpUrl(String(standaloneReceipt)) : packed.receiptUrl;

  const modelUnsureFlag = parseBooleanFlag(standaloneUnsure);
  const modelUnsure = modelUnsureFlag !== null ? modelUnsureFlag : packed.modelUnsure;

  const newsletterFlag = parseBooleanFlag(standaloneNewsletter);
  const newsletterOptIn = newsletterFlag !== null ? newsletterFlag : packed.newsletterOptIn;

  const clientReference =
    standaloneRef !== undefined ? String(standaloneRef).trim() || null : packed.clientReference;

  const imageUrl = resolvePrimaryImageUrl(standaloneImage, photos, extraPhotos, receiptUrl);

  return {
    proofOfPurchase,
    receiptUrl,
    modelUnsure,
    newsletterOptIn,
    clientReference,
    imageUrl,
  };
}
