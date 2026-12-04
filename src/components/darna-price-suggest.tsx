import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Sparkles, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDarna } from './darna-context';
import { neighborhoods, properties } from '@/lib/darna-data';
import { suggestPrice, type Comparable, type PriceSuggestion } from '@/lib/darna-pricing';
import { explainPriceSuggestion, listPublishedComparables } from '@/lib/pricing.functions';

type Listing = { operation: 'rent' | 'buy'; type: string; neighborhood: string; rooms: string; bathrooms: string; area: string; amenities: string[]; description: string };

let published: Promise<Comparable[]> | null = null;
const loadPublished = () => (published ??= listPublishedComparables().catch(() => { published = null; return [] as Comparable[]; }));

export function PriceSuggest({ listing, onUse }: { listing: Listing; onUse: (price: number) => void }) {
  const { t, l, money, user, lang } = useDarna();
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'none'>('idle');
  const [suggestion, setSuggestion] = useState<PriceSuggestion | null>(null);
  const [explanation, setExplanation] = useState<{ status: 'loading' | 'ready' | 'unavailable'; text?: string }>({ status: 'unavailable' });
  const isLand = listing.type === 'land';
  const target = { neighborhood: listing.neighborhood, operation: listing.operation, type: listing.type, rooms: Number(listing.rooms) || 0, area: Number(listing.area) || 0 };
  const ready = target.area > 0 && (isLand || target.rooms > 0);
  const key = JSON.stringify(target);
  // A suggestion only fits the details it was made for: clear it when they change.
  useEffect(() => { setState('idle'); setSuggestion(null); }, [key]);

  async function run() {
    setState('loading');
    const demo: Comparable[] = properties.map(p => ({ id: p.id, title: l(p.title), neighborhood: p.neighborhood, operation: p.operation, type: p.type, rooms: p.rooms, area: p.area, price: p.price, demo: true }));
    const result = suggestPrice(target, [...demo, ...(await loadPublished())]);
    setSuggestion(result);
    setState(result ? 'done' : 'none');
    if (!result) return;
    if (!user) { setExplanation({ status: 'unavailable' }); return; }
    setExplanation({ status: 'loading' });
    try {
      const answer = await explainPriceSuggestion({ data: {
        lang,
        listing: { operation: listing.operation, type: listing.type, neighborhood: listing.neighborhood, rooms: target.rooms, bathrooms: Number(listing.bathrooms) || 0, area: target.area, amenities: listing.amenities, description: listing.description },
        suggestion: { low: result.low, mid: result.mid, high: result.high, confidence: result.confidence, demoOnly: result.demoOnly },
        comparables: result.used.map(({ comparable: c }) => ({ neighborhood: c.neighborhood, type: c.type, rooms: c.rooms, area: c.area, price: c.price })),
      } });
      setExplanation(answer.available ? { status: 'ready', text: answer.text } : { status: 'unavailable' });
    } catch { setExplanation({ status: 'unavailable' }); }
  }

  const perMonth = listing.operation === 'rent' ? t(' / شهر', ' / month', ' / חודש') : '';
  const confidenceLabel = (c: PriceSuggestion['confidence']) => c === 'high' ? t('ثقة عالية', 'High confidence', 'ביטחון גבוה') : c === 'medium' ? t('ثقة متوسطة', 'Medium confidence', 'ביטחון בינוני') : t('ثقة منخفضة', 'Low confidence', 'ביטחון נמוך');
  const area = (id: string) => { const n = neighborhoods.find(item => item.id === id); return n ? l(n.name) : id; };

  return <div className="price-suggest">
    <Button type="button" variant="outline" disabled={!ready || state === 'loading'} onClick={() => void run()}>
      {state === 'loading' ? <Loader2 className="spin"/> : <Sparkles/>}{t('اقترح سعراً', 'Suggest a price', 'הצעת מחיר')}
    </Button>
    {!ready && <small>{t('أدخل الحي وعدد الغرف والمساحة أولاً.', 'Enter the neighbourhood, rooms and area first.', 'הזינו קודם שכונה, חדרים ושטח.')}</small>}
    {state === 'none' && <p className="price-suggest-empty">{t('لا توجد إعلانات مشابهة كافية على مفتاح لاقتراح سعر لهذا العقار بعد.', 'There aren’t enough similar listings on MIFTAH yet to suggest a price for this property.', 'אין עדיין מספיק מודעות דומות במפתח כדי להציע מחיר לנכס זה.')}</p>}
    {state === 'done' && suggestion && <section className="price-suggest-card" aria-live="polite">
      <div className="price-suggest-head">
        <div>
          <span className="price-suggest-label">{t('السعر المقترح', 'Suggested price', 'מחיר מוצע')}</span>
          <strong>{money(suggestion.mid)}{perMonth}</strong>
          <small>{t('النطاق', 'Range', 'טווח')} {money(suggestion.low)} – {money(suggestion.high)}</small>
        </div>
        <span className={`tag price-confidence ${suggestion.confidence}`}>{confidenceLabel(suggestion.confidence)}</span>
      </div>
      <Button type="button" size="sm" onClick={() => onUse(suggestion.mid)}>{t('استخدم هذا السعر', 'Use this price', 'שימוש במחיר זה')}</Button>
      {explanation.status === 'loading' && <p className="price-suggest-ai"><Loader2 className="spin"/>{t('الذكاء الاصطناعي يكتب الشرح...', 'AI is writing an explanation...', 'הבינה המלאכותית כותבת הסבר...')}</p>}
      {explanation.status === 'ready' && <p className="price-suggest-ai"><Sparkles/>{explanation.text}</p>}
      <details>
        <summary>{t(`مبني على ${suggestion.used.length} إعلانات مشابهة`, `Based on ${suggestion.used.length} similar listings`, `מבוסס על ${suggestion.used.length} מודעות דומות`)}</summary>
        <ul>{suggestion.used.map(({ comparable: c }) => <li key={c.id}>
          {c.demo ? <span>{c.title}</span> : <Link to="/properties/$id" params={{ id: c.id }}>{c.title}</Link>}
          <small>{area(c.neighborhood)} · {c.rooms} {t('غرف', 'rooms', 'חדרים')} · {c.area} {t('م²', 'm²', 'מ״ר')} · {money(c.price)}{c.demo ? ` · ${t('تجريبي', 'demo', 'הדגמה')}` : ''}</small>
        </li>)}</ul>
      </details>
      <small className="price-suggest-note">{suggestion.demoOnly
        ? t('مبني على إعلانات تجريبية فقط، وليس تقييماً عقارياً. اعتمد على معرفتك بالسوق.', 'Based only on demo listings, not a property valuation. Use your own knowledge of the market.', 'מבוסס על מודעות הדגמה בלבד ואינו שמאות. הסתמכו על היכרותכם עם השוק.')
        : t('مبني على الإعلانات المنشورة على مفتاح فقط، وليس تقييماً عقارياً.', 'Based only on listings published on MIFTAH, not a property valuation.', 'מבוסס על מודעות שפורסמו במפתח בלבד ואינו שמאות.')}</small>
    </section>}
  </div>;
}
