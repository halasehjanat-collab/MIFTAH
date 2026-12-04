/**
 * Photo checks for new listings.
 * - Duplicates: a 64-bit "difference hash" fingerprint per photo, compared with every photo already
 *   on the site and with the other photos in the same upload. Blocked.
 * - Hidden labels: text some AI tools and editors write inside the image file. Warning + review flag.
 * - AI vision check (server, needs Lovable AI): not a property photo → blocked; looks AI-made → warning.
 * Detecting AI-made or edited photos is never certain, so those only warn and flag for a person to review.
 */
export type PhotoReason =
  | { code: 'duplicate-site'; listing: string }
  | { code: 'duplicate-upload'; other: string }
  | { code: 'irrelevant'; detail: string }
  | { code: 'ai-label'; detail: string }
  | { code: 'edited-label'; detail: string }
  | { code: 'ai-suspected'; detail: string }
  | { code: 'ai-unavailable' };
export type PhotoStatus = 'checking' | 'ok' | 'warning' | 'blocked';
export type PhotoCheck = { status: PhotoStatus; reasons: PhotoReason[]; hash?: string };

/** Two fingerprints this close (out of 64 bits) are treated as the same photo, even resized or recompressed. */
export const DUPLICATE_DISTANCE = 6;

const BLOCKING: PhotoReason['code'][] = ['duplicate-site', 'duplicate-upload', 'irrelevant'];
const WARNING: PhotoReason['code'][] = ['ai-label', 'edited-label', 'ai-suspected'];

export function verdict(reasons: PhotoReason[]): PhotoStatus {
  if (reasons.some(reason => BLOCKING.includes(reason.code))) return 'blocked';
  if (reasons.some(reason => WARNING.includes(reason.code))) return 'warning';
  return 'ok';
}

/** Reasons a person should review after publishing (stored with the listing). */
export function reviewFlags(reasons: PhotoReason[]): PhotoReason[] {
  return reasons.filter(reason => WARNING.includes(reason.code));
}

/** Difference hash from a 9×8 grayscale grid (row by row): each bit says whether a pixel is brighter than its right neighbour. */
export function differenceHash(gray: ArrayLike<number>): string {
  if (gray.length !== 72) throw new Error('differenceHash needs a 9×8 grid');
  let bits = '';
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) bits += gray[row * 9 + col]! > gray[row * 9 + col + 1]! ? '1' : '0';
  let hex = '';
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

export function hashDistance(a: string, b: string): number {
  let distance = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    let x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16);
    while (x) { distance += x & 1; x >>= 1; }
  }
  return distance;
}

export type KnownPhoto = { hash: string; listing: string };

/** Duplicate reasons for one photo, against the site's photos and the earlier photos in the same upload. */
export function findDuplicates(hash: string, known: KnownPhoto[], earlierInUpload: { hash: string; name: string }[]): PhotoReason[] {
  const reasons: PhotoReason[] = [];
  const site = known.find(photo => hashDistance(hash, photo.hash) <= DUPLICATE_DISTANCE);
  if (site) reasons.push({ code: 'duplicate-site', listing: site.listing });
  const twin = earlierInUpload.find(photo => hashDistance(hash, photo.hash) <= DUPLICATE_DISTANCE);
  if (twin) reasons.push({ code: 'duplicate-upload', other: twin.name });
  return reasons;
}

const AI_MARKERS: [RegExp, string][] = [
  [/trainedAlgorithmicMedia/i, 'AI provenance tag (IPTC/C2PA)'],
  [/Midjourney/i, 'Midjourney'],
  [/DALL[-·]?E/i, 'DALL·E'],
  [/Stable[ _-]?Diffusion|sd_xl|ComfyUI/i, 'Stable Diffusion'],
  [/Adobe Firefly/i, 'Adobe Firefly'],
  [/Steps: \d+, Sampler:/, 'AI generator settings'],
  [/Imagen|Gemini Image|ChatGPT|OpenAI/i, 'AI image tool'],
];
const EDITOR_MARKERS: [RegExp, string][] = [
  [/Adobe Photoshop|Photoshop/i, 'Photoshop'],
  [/Lightroom/i, 'Lightroom'],
  [/GIMP/, 'GIMP'],
  [/Snapseed/i, 'Snapseed'],
  [/Pixelmator/i, 'Pixelmator'],
  [/Affinity Photo/i, 'Affinity Photo'],
  [/Canva/, 'Canva'],
  [/PicsArt/i, 'PicsArt'],
  [/Facetune/i, 'Facetune'],
];

/** Looks for AI-tool and editing-app labels in the file's metadata (EXIF Software, XMP, C2PA, PNG text). */
export function scanFileLabels(bytes: Uint8Array): PhotoReason[] {
  // Metadata sits at the start of JPEG/PNG/WebP files; C2PA can also be appended near the end.
  const head = bytes.subarray(0, 256 * 1024);
  const tail = bytes.length > head.length ? bytes.subarray(Math.max(head.length, bytes.length - 64 * 1024)) : new Uint8Array();
  let text = '';
  for (const part of [head, tail]) for (let i = 0; i < part.length; i++) text += String.fromCharCode(part[i]!);
  const reasons: PhotoReason[] = [];
  const ai = AI_MARKERS.find(([pattern]) => pattern.test(text));
  if (ai) reasons.push({ code: 'ai-label', detail: ai[1] });
  const editor = EDITOR_MARKERS.find(([pattern]) => pattern.test(text));
  if (editor) reasons.push({ code: 'edited-label', detail: editor[1] });
  return reasons;
}

/* ---------- Browser helpers (canvas) ---------- */

async function bitmapFrom(source: Blob | string): Promise<ImageBitmap> {
  const blob = typeof source === 'string' ? await (await fetch(source)).blob() : source;
  return createImageBitmap(blob);
}

/** Fingerprint of a photo; with `mirror`, of its left-right flipped copy (a common way to disguise a reused photo). */
export async function hashImage(source: Blob | string, mirror = false): Promise<string> {
  const bitmap = await bitmapFrom(source);
  const canvas = document.createElement('canvas');
  canvas.width = 9; canvas.height = 8;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  if (mirror) { context.translate(9, 0); context.scale(-1, 1); }
  context.drawImage(bitmap, 0, 0, 9, 8);
  bitmap.close();
  const { data } = context.getImageData(0, 0, 9, 8);
  const gray: number[] = [];
  for (let i = 0; i < data.length; i += 4) gray.push(0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!);
  return differenceHash(gray);
}

/** A small JPEG copy for the AI check (keeps the request fast and cheap). */
export async function smallJpegDataUrl(file: Blob, maxSide = 768): Promise<string> {
  const bitmap = await bitmapFrom(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.8);
}
