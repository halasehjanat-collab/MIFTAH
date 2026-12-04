import { useEffect, useRef } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDarna } from './darna-context';
import { buildings, neighborhoods, photos, properties } from '@/lib/darna-data';
import { checkPhotoWithAi, listSitePhotos } from '@/lib/photo-checks.functions';
import { findDuplicates, hashImage, scanFileLabels, smallJpegDataUrl, verdict, type KnownPhoto, type PhotoCheck, type PhotoReason } from '@/lib/darna-photo-checks';

export type CheckedPhoto = { id: string; file: File; preview: string; check: PhotoCheck };

const MAX_PHOTOS = 8;
const MAX_BYTES = 5 * 1024 * 1024;

let sitePhotos: Promise<KnownPhoto[]> | null = null;
/** Fingerprints of every photo already on the site: the demo catalog and published listings. Loaded once per visit. */
function loadSitePhotos(demoTitle: (id: string) => string): Promise<KnownPhoto[]> {
  sitePhotos ??= (async () => {
    const known: KnownPhoto[] = [];
    const demo = [
      ...properties.map(p => ({ src: p.image, listing: demoTitle(p.id) })),
      ...buildings.map(b => ({ src: b.image, listing: b.id })),
      ...neighborhoods.map(n => ({ src: n.image, listing: n.id })),
      { src: photos.hero, listing: 'MIFTAH' },
    ];
    for (const { src, listing } of demo) {
      if (!src || src.endsWith('.svg')) continue;
      try { known.push({ hash: await hashImage(src), listing }); } catch { /* A missing demo image is not a duplicate. */ }
    }
    try {
      for (const listing of await listSitePhotos()) {
        if (listing.imageHashes.length) { listing.imageHashes.forEach(hash => known.push({ hash, listing: listing.title })); continue; }
        // Older listings have no stored fingerprints: hash their photos directly.
        for (const src of listing.images.slice(0, 8)) {
          try { known.push({ hash: await hashImage(src), listing: listing.title }); } catch { /* Unreachable photo: skip. */ }
        }
      }
    } catch { /* Published listings unavailable: still compare with the demo catalog and the upload itself. */ }
    return known;
  })();
  return sitePhotos;
}

export function PhotoChecker({ photos, onChange }: { photos: CheckedPhoto[]; onChange: (next: CheckedPhoto[]) => void }) {
  const { t, l, user } = useDarna();
  const latest = useRef(photos);
  latest.current = photos;
  const update = (id: string, check: PhotoCheck) => onChange(latest.current.map(photo => (photo.id === id ? { ...photo, check } : photo)));
  useEffect(() => () => latest.current.forEach(photo => URL.revokeObjectURL(photo.preview)), []);

  async function runChecks(photo: CheckedPhoto, earlier: { hash: string; name: string }[]) {
    const reasons: PhotoReason[] = [...scanFileLabels(new Uint8Array(await photo.file.arrayBuffer()))];
    let hash: string | undefined;
    try {
      hash = await hashImage(photo.file);
      const known = await loadSitePhotos(id => l(properties.find(p => p.id === id)!.title));
      const direct = findDuplicates(hash, known, earlier);
      // Also catch a reused photo that was flipped left to right.
      reasons.push(...(direct.length ? direct : findDuplicates(await hashImage(photo.file, true), known, earlier)));
    } catch { /* Unreadable image: the AI check below still runs. */ }
    if (user) {
      try {
        const result = await checkPhotoWithAi({ data: { image: await smallJpegDataUrl(photo.file) } });
        if (!result.available) reasons.push({ code: 'ai-unavailable' });
        else {
          if (!result.isPropertyPhoto) reasons.push({ code: 'irrelevant', detail: result.shows });
          if (result.aiGenerated !== 'no') reasons.push({ code: 'ai-suspected', detail: result.signs || result.aiGenerated });
        }
      } catch { reasons.push({ code: 'ai-unavailable' }); }
    } else reasons.push({ code: 'ai-unavailable' });
    update(photo.id, { status: verdict(reasons), reasons, ...(hash ? { hash } : {}) });
    return hash;
  }

  async function addFiles(list: FileList | null) {
    const incoming = Array.from(list ?? []).filter(file => /^image\/(jpeg|png|webp)$/.test(file.type));
    const room = MAX_PHOTOS - photos.length;
    const accepted = incoming.filter(file => file.size <= MAX_BYTES).slice(0, Math.max(0, room));
    const added = accepted.map(file => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), check: { status: 'checking' as const, reasons: [] } }));
    onChange([...photos, ...added]);
    // Check one at a time so each photo is compared with the ones before it.
    const earlier = photos.filter(photo => photo.check.hash && photo.check.status !== 'blocked').map(photo => ({ hash: photo.check.hash!, name: photo.file.name }));
    for (const photo of added) {
      const hash = await runChecks(photo, earlier);
      if (hash) earlier.push({ hash, name: photo.file.name });
    }
  }

  const remove = (id: string) => { const photo = photos.find(item => item.id === id); if (photo) URL.revokeObjectURL(photo.preview); onChange(photos.filter(item => item.id !== id)); };

  const reasonText = (reason: PhotoReason): string => {
    switch (reason.code) {
      case 'duplicate-site': return t(`هذه الصورة مستخدمة في إعلان آخر على الموقع: ${reason.listing}`, `This photo is already used in another listing: ${reason.listing}`, `התמונה כבר בשימוש במודעה אחרת: ${reason.listing}`);
      case 'duplicate-upload': return t(`نفس الصورة ${reason.other}`, `Same photo as ${reason.other}`, `זהה לתמונה ${reason.other}`);
      case 'irrelevant': return t(`لا تبدو صورة للعقار (${reason.detail})`, `Doesn't look like a photo of the property (${reason.detail})`, `לא נראית כתמונה של הנכס (${reason.detail})`);
      case 'ai-label': return t(`ملف الصورة يشير إلى أنها مُنشأة بالذكاء الاصطناعي (${reason.detail}). سيراجعها فريقنا.`, `The file says it was made with AI (${reason.detail}). Our team will review it.`, `הקובץ מציין שנוצר בבינה מלאכותית (${reason.detail}). הצוות יבדוק.`);
      case 'edited-label': return t(`عُدّلت ببرنامج ${reason.detail}. سيراجعها فريقنا.`, `Edited with ${reason.detail}. Our team will review it.`, `נערכה ב-${reason.detail}. הצוות יבדוק.`);
      case 'ai-suspected': return t(`قد تكون مُنشأة بالذكاء الاصطناعي: ${reason.detail}. سيراجعها فريقنا.`, `May be AI-generated: ${reason.detail}. Our team will review it.`, `ייתכן שנוצרה בבינה מלאכותית: ${reason.detail}. הצוות יבדוק.`);
      case 'ai-unavailable': return user ? t('فحص الذكاء الاصطناعي غير متاح الآن؛ تم إجراء باقي الفحوصات.', 'AI check unavailable right now; the other checks ran.', 'בדיקת הבינה המלאכותית אינה זמינה כעת; שאר הבדיקות בוצעו.') : t('سجّل الدخول لتشغيل فحص الذكاء الاصطناعي.', 'Sign in to run the AI check.', 'היכנסו כדי להפעיל את בדיקת הבינה המלאכותית.');
    }
  };
  const StatusIcon = ({ status }: { status: PhotoCheck['status'] }) => status === 'checking' ? <Loader2 className="spin"/> : status === 'ok' ? <CheckCircle2/> : status === 'warning' ? <AlertTriangle/> : <XCircle/>;
  const statusLabel = (status: PhotoCheck['status']) => status === 'checking' ? t('جاري الفحص...', 'Checking...', 'בבדיקה...') : status === 'ok' ? t('مقبولة', 'Looks good', 'תקינה') : status === 'warning' ? t('مقبولة، ستتم مراجعتها', 'Accepted, flagged for review', 'התקבלה, תיבדק') : t('مرفوضة، لن تُنشر', 'Rejected, won’t be published', 'נדחתה, לא תפורסם');

  return <div className="photo-checker">
    <label className="field">{t('صور العقار · حتى 8 صور، 5MB لكل صورة', 'Property photos · up to 8, 5MB each', 'תמונות נכס · עד 8, 5MB לתמונה')}
      <input className="control" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={photos.length >= MAX_PHOTOS} onChange={event => { void addFiles(event.target.files); event.target.value = ''; }}/>
    </label>
    <p className="photo-checker-note">{t('نفحص كل صورة: هل هي صورة للعقار، هل استُخدمت في إعلان آخر، وهل تبدو مُعدّلة أو مُنشأة بالذكاء الاصطناعي.', 'We check every photo: does it show the property, is it already used in another listing, and does it look edited or AI-made.', 'אנו בודקים כל תמונה: האם היא מציגה את הנכס, האם כבר בשימוש במודעה אחרת, והאם נראית ערוכה או נוצרה בבינה מלאכותית.')}</p>
    {photos.length > 0 && <ul className="photo-check-list">{photos.map(photo => <li key={photo.id} className={`photo-check ${photo.check.status}`}>
      <img src={photo.preview} alt=""/>
      <div>
        <strong><StatusIcon status={photo.check.status}/>{statusLabel(photo.check.status)}</strong>
        <small className="photo-check-name">{photo.file.name}</small>
        {photo.check.reasons.map((reason, index) => <small key={index}>{reasonText(reason)}</small>)}
      </div>
      <Button type="button" variant="ghost" size="icon" aria-label={t('إزالة الصورة', 'Remove photo', 'הסרת תמונה')} onClick={() => remove(photo.id)}><Trash2/></Button>
    </li>)}</ul>}
  </div>;
}
