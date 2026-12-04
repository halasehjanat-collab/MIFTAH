import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Flag, Pencil, Star, ThumbsDown, ThumbsUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDarna } from './darna-context';
import { Modal } from './darna-shared';
import {
  buildingReviewCategories, emptyReviewRatings, getDemoReviewerId, illustrativeBuildingReviews,
  loadBuildingReviews, loadPropertyFeedback, REVIEW_REPORTS_STORAGE, saveBuildingReviews,
  savePropertyFeedback, sortReviews, summarizeReviews, type BuildingReview, type PropertyFeedback,
  type ReviewRatings, type ReviewSort, type ReviewVote,
} from '@/lib/darna-reviews';

function StarInput({ value, onChange, label, t }: { value: number; onChange: (value: number) => void; label: string; t: (ar: string, en: string, he: string) => string }) {
  return <div className="review-star-picker" role="group" aria-label={label}>{[1, 2, 3, 4, 5].map(star => <button key={star} type="button" className={star <= value ? 'selected' : ''} aria-label={`${star} ${t('نجوم','stars','כוכבים')}`} aria-pressed={value === star} onClick={() => onChange(star)}><Star size={19} fill={star <= value ? 'currentColor' : 'none'}/></button>)}</div>;
}

export function BuildingReviewPanel({ buildingId }: { buildingId: string }) {
  const { t, lang } = useDarna();
  const [allReviews, setAllReviews] = useState<BuildingReview[]>(illustrativeBuildingReviews);
  const [reviewerId, setReviewerId] = useState('session-reviewer');
  const [sort, setSort] = useState<ReviewSort>('newest');
  const [editingId, setEditingId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratings, setRatings] = useState<ReviewRatings>(emptyReviewRatings);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  const [reportingId, setReportingId] = useState('');
  const [reportReason, setReportReason] = useState('');

  useEffect(() => { setAllReviews(loadBuildingReviews()); setReviewerId(getDemoReviewerId()); }, []);
  const reviews = useMemo(() => sortReviews(allReviews.filter(review => review.buildingId === buildingId), sort), [allReviews, buildingId, sort]);
  const summary = useMemo(() => summarizeReviews(reviews), [reviews]);
  const locale = lang === 'ar' ? 'ar' : lang === 'he' ? 'he' : 'en-GB';
  const date = (value: string) => new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value));

  function resetForm() { setEditingId(''); setDisplayName(''); setAnonymous(false); setRating(0); setRatings(emptyReviewRatings()); setComment(''); }
  function editReview(review: BuildingReview) { setEditingId(review.id); setDisplayName(review.authorName); setAnonymous(!review.authorName); setRating(review.rating); setRatings(review.ratings); setComment(review.comment); setMessage(''); }
  function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating < 1 || buildingReviewCategories.some(category => ratings[category.id] < 1) || comment.trim().length < 20 || comment.trim().length > 1000 || displayName.trim().length > 50) return;
    const existing = allReviews.find(review => review.id === editingId);
    const nextReview: BuildingReview = {
      id: existing?.id ?? `review-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      buildingId, authorId: reviewerId, authorName: anonymous ? '' : displayName.trim() || t('مراجع تجريبي محلي','Local demo reviewer','מבקר הדגמה מקומי'),
      rating, ratings, comment: comment.trim(), createdAt: existing?.createdAt ?? new Date().toISOString(),
      source: 'local-demo', votes: existing?.votes ?? {},
    };
    const next = existing ? allReviews.map(review => review.id === existing.id ? nextReview : review) : [...allReviews, nextReview];
    setAllReviews(next); saveBuildingReviews(next); resetForm();
    setMessage(t('تم حفظ تقييمك التجريبي على هذا الجهاز.','Your demo review was saved on this device.','ביקורת ההדגמה נשמרה במכשיר הזה.'));
  }
  function removeReview(id: string) { const next = allReviews.filter(review => review.id !== id); setAllReviews(next); saveBuildingReviews(next); if (editingId === id) resetForm(); }
  function vote(review: BuildingReview, value: ReviewVote) {
    const votes = { ...review.votes };
    if (votes[reviewerId] === value) delete votes[reviewerId]; else votes[reviewerId] = value;
    const next = allReviews.map(item => item.id === review.id ? { ...item, votes } : item);
    setAllReviews(next); saveBuildingReviews(next);
  }
  function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!reportReason.trim()) return;
    try { const existing = JSON.parse(localStorage.getItem(REVIEW_REPORTS_STORAGE) || '[]') as unknown[]; localStorage.setItem(REVIEW_REPORTS_STORAGE, JSON.stringify([...existing, { reviewId: reportingId, reason: reportReason.trim(), createdAt: new Date().toISOString() }])); } catch { /* Keep report confirmation local when storage is unavailable. */ }
    setReportingId(''); setReportReason(''); setMessage(t('تم تسجيل البلاغ التجريبي محلياً، ولم يُرسل إلى جهة خارجية.','Demo report recorded locally; nothing was sent to an external service.','דיווח ההדגמה נשמר מקומית ולא נשלח לשירות חיצוני.'));
  }

  return <section className="detail-section building-reviews" aria-labelledby="building-reviews-title">
    <div className="section-head"><div><h2 id="building-reviews-title">{t('تقييمات العمارة وتجارب السكان','Building ratings and resident experiences','דירוגי הבניין וחוויות הדיירים')}</h2><p>{t('أمثلة توضيحية وتقييمات محلية غير متحققة؛ ولا تمثل ادعاءات من سكان حقيقيين.','Illustrative examples and unverified local reviews; not real resident claims.','דוגמאות וביקורות מקומיות להמחשה ולא מאומתות; הן אינן טענות של דיירים אמיתיים.')}</p></div><Button variant="outline" onClick={() => { resetForm(); setMessage(''); document.getElementById('building-review-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>{t('اكتب مراجعة','Write a review','כתבו ביקורת')}</Button></div>
    <div className="review-summary"><div className="review-average"><strong>{summary.count ? summary.average.toFixed(1) : '—'}</strong><div><div className="stars" aria-label={`${summary.average.toFixed(1)} / 5`}>{[1,2,3,4,5].map(n => <Star key={n} size={15} fill={n <= Math.round(summary.average) ? 'currentColor' : 'none'}/>)}</div><span>{summary.count} {t('تقييمات · كلها توضيحية','reviews · demo or unverified','ביקורות · הדגמה או לא מאומתות')}</span><small>{summary.latestDate ? `${t('أحدث تقييم','Latest review','הביקורת האחרונה')}: ${date(summary.latestDate)}` : t('لا توجد تقييمات بعد','No reviews yet','אין עדיין ביקורות')}</small></div></div>
      <div className="rating-distribution" aria-label={t('توزيع التقييمات','Rating distribution','התפלגות הדירוגים')}>{[5,4,3,2,1].map(star => <div className="rating-distribution-row" key={star}><span>{star} <Star size={12} fill="currentColor"/></span><span className="rating-track"><span style={{ width: `${summary.count ? (summary.distribution[star]! / summary.count) * 100 : 0}%` }}/></span><span>{summary.distribution[star]}</span></div>)}</div>
    </div>
    <div className="review-category-summary"><h3>{t('متوسط التقييم حسب الفئة','Category averages','ממוצעים לפי קטגוריה')}</h3><div className="review-category-grid">{buildingReviewCategories.map(category => { const average = summary.count ? reviews.reduce((total, review) => total + review.ratings[category.id], 0) / summary.count : 0; return <div key={category.id}><span>{t(category.label[0], category.label[1], category.label[2])}</span><strong>{summary.count ? average.toFixed(1) : '—'} / 5</strong></div>; })}</div></div>
    <form id="building-review-form" className="review-form" onSubmit={submitReview}>
      <h3>{editingId ? t('تعديل تقييمك التجريبي','Edit your demo review','עריכת ביקורת ההדגמה שלך') : t('شارك تجربتك السكنية','Add a living experience','שתפו חוויית מגורים')}</h3>
      <p className="demo-note">{t('سيُحفظ التقييم محلياً على هذا الجهاز. لم يتم التحقق من الإقامة، ولن يظهر كتقييم موثّق.','This review is stored locally on this device. Residency is not verified, and it will not be marked as verified.','הביקורת נשמרת במכשיר הזה בלבד. המגורים אינם מאומתים, והביקורת לא תסומן כמאומתת.')}</p>
      <label className="field">{t('اسم العرض (اختياري)','Display name (optional)','שם לתצוגה (אופציונלי)')}<input className="control" maxLength={50} value={displayName} onChange={event => setDisplayName(event.target.value)} disabled={anonymous}/></label>
      <label className="check-label"><input type="checkbox" checked={anonymous} onChange={event => setAnonymous(event.target.checked)}/>{t('نشر دون اسم','Post anonymously','פרסום בעילום שם')}</label>
      <div className="review-overall-picker"><span>{t('التقييم العام','Overall rating','דירוג כללי')} *</span><StarInput value={rating} onChange={setRating} label={t('التقييم العام','Overall rating','דירוג כללי')} t={t}/></div>
      <div className="review-form-categories">{buildingReviewCategories.map(category => <div className="review-form-category" key={category.id}><span>{t(category.label[0], category.label[1], category.label[2])} *</span><StarInput value={ratings[category.id]} onChange={value => setRatings(previous => ({ ...previous, [category.id]: value }))} label={t(category.label[0], category.label[1], category.label[2])} t={t}/></div>)}</div>
      <label className="field">{t('اكتب عن تجربتك','Describe your experience','תארו את החוויה שלכם')} *<textarea className="control" rows={4} minLength={20} maxLength={1000} value={comment} onChange={event => setComment(event.target.value)} placeholder={t('شارك ما يفيد من يفكر في السكن هنا.','Share useful context for someone considering this building.','שתפו מידע מועיל למי ששוקל לגור בבניין.')} /></label>
      <div className="flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">{comment.length}/1000 · {t('20 حرفاً على الأقل','at least 20 characters','20 תווים לפחות')}</span><div className="flex gap-2">{editingId&&<Button type="button" variant="outline" onClick={resetForm}>{t('إلغاء','Cancel','ביטול')}</Button>}<Button type="submit" disabled={rating<1||buildingReviewCategories.some(category=>ratings[category.id]<1)||comment.trim().length<20||comment.trim().length>1000||displayName.trim().length>50}>{editingId?t('حفظ التعديل','Save edit','שמירת העריכה'):t('إرسال التقييم التجريبي','Submit demo review','שליחת ביקורת הדגמה')}</Button></div></div>
      {message&&<p className="review-feedback" role="status">{message}</p>}
    </form>
    <div className="review-list-header"><h3>{t('آراء وتجارب','Reviews and experiences','ביקורות וחוויות')} ({reviews.length})</h3><label className="field"><span>{t('ترتيب','Sort','מיון')}</span><select className="control" value={sort} onChange={event => setSort(event.target.value as ReviewSort)}><option value="newest">{t('الأحدث','Newest','החדשות ביותר')}</option><option value="oldest">{t('الأقدم','Oldest','הוותיקות ביותר')}</option><option value="highest">{t('الأعلى تقييماً','Highest rated','דירוג גבוה')}</option><option value="lowest">{t('الأقل تقييماً','Lowest rated','הדירוג הנמוך ביותר')}</option></select></label></div>
    {reviews.length===0 ? <div className="empty review-empty"><Star/><h3>{t('لا توجد تقييمات بعد','No reviews yet','אין עדיין ביקורות')}</h3><p>{t('كن أول من يشارك تجربة تجريبية.','Be the first to add a demo experience.','היו הראשונים לשתף חוויית הדגמה.')}</p></div> : <div className="review-list">{reviews.map(review => <article className="review" key={review.id}><header className="review-header"><div><strong>{review.authorName || t('مراجع مجهول','Anonymous reviewer','מבקר אנונימי')}</strong><div className="stars review-stars">{[1,2,3,4,5].map(star => <Star key={star} size={14} fill={star<=review.rating?'currentColor':'none'}/>)}</div></div><div className="review-meta"><span className="tag">{review.source==='illustrative'?t('تقييم توضيحي','Illustrative demo review','ביקורת הדגמה להמחשה'):t('تقييم تجريبي غير متحقق','Unverified demo review','ביקורת הדגמה לא מאומתת')}</span><time dateTime={review.createdAt}>{date(review.createdAt)}</time></div></header><p>{review.comment}</p><div className="review-category-tags">{buildingReviewCategories.map(category => <span key={category.id}>{t(category.label[0], category.label[1], category.label[2])}: {review.ratings[category.id]}/5</span>)}</div><footer className="review-actions"><Button variant="ghost" size="sm" aria-pressed={review.votes[reviewerId]==='helpful'} onClick={() => vote(review,'helpful')}><ThumbsUp size={14}/>{t('مفيد','Helpful','מועיל')} ({Object.values(review.votes).filter(value=>value==='helpful').length})</Button><Button variant="ghost" size="sm" aria-pressed={review.votes[reviewerId]==='not-helpful'} onClick={() => vote(review,'not-helpful')}><ThumbsDown size={14}/>{t('غير مفيد','Not helpful','לא מועיל')} ({Object.values(review.votes).filter(value=>value==='not-helpful').length})</Button>{review.authorId===reviewerId&&<><Button variant="ghost" size="sm" onClick={()=>editReview(review)}><Pencil size={14}/>{t('تعديل','Edit','עריכה')}</Button><Button variant="ghost" size="sm" onClick={()=>removeReview(review.id)}><Trash2 size={14}/>{t('حذف','Delete','מחיקה')}</Button></>}<Button variant="ghost" size="sm" onClick={()=>{setReportingId(review.id);setReportReason('');}}><Flag size={14}/>{t('إبلاغ','Report','דיווח')}</Button></footer></article>)}</div>}
    {reportingId&&<Modal title={t('الإبلاغ عن تقييم','Report a review','דיווח על ביקורת')} onClose={()=>setReportingId('')}><form onSubmit={submitReport}><label className="field">{t('سبب البلاغ','Reason','סיבת הדיווח')}<textarea className="control" required minLength={5} maxLength={300} value={reportReason} onChange={event=>setReportReason(event.target.value)}/></label><Button type="submit" className="mt-4">{t('تسجيل البلاغ محلياً','Record report locally','שמירת דיווח ההדגמה במכשיר הזה')}</Button></form></Modal>}
  </section>;
}

const feedbackLabels = [
  { id: 'condition', label: ['حالة العقار','Property condition','מצב הנכס'] },
  { id: 'listingAccuracy', label: ['دقة معلومات الإعلان','Listing information accuracy','דיוק פרטי המודעה'] },
  { id: 'photoAccuracy', label: ['دقة الصور','Photo accuracy','דיוק התמונות'] },
  { id: 'locationAccuracy', label: ['دقة الموقع','Location accuracy','דיוק המיקום'] },
] as const;

export function PropertyFeedbackPanel({ propertyId }: { propertyId: string }) {
  const { t, lang } = useDarna();
  const [feedback, setFeedback] = useState<PropertyFeedback[]>([]);
  const [reviewerId, setReviewerId] = useState('session-reviewer');
  const [name, setName] = useState('');
  const [ratings, setRatings] = useState({ condition: 0, listingAccuracy: 0, photoAccuracy: 0, locationAccuracy: 0 });
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => { setFeedback(loadPropertyFeedback()); setReviewerId(getDemoReviewerId()); }, []);
  const items = feedback.filter(item=>item.propertyId===propertyId);
  const locale=lang==='ar'?'ar':lang==='he'?'he':'en-GB';
  return <section className="detail-section property-feedback" aria-labelledby="property-feedback-title"><div className="section-head"><div><h2 id="property-feedback-title">{t('ملاحظات عن هذا العقار','Feedback about this property','משוב על הנכס הזה')}</h2><p>{t('يتعلق هذا التقييم بالعقار والإعلان نفسه، لا بسكان العمارة. جميع الملاحظات تجريبية وغير متحققة.','This feedback concerns the property and listing, not building residents. All feedback is demo and unverified.','המשוב מתייחס לנכס ולמודעה עצמה, ולא לדיירי הבניין. כל המשובים להדגמה בלבד ולא אומתו.')}</p></div></div>
    <form className="review-form" onSubmit={event=>{event.preventDefault();if(feedbackLabels.some(item=>ratings[item.id]<1)||comment.trim().length<20)return;const entry:PropertyFeedback={id:`feedback-${Date.now()}`,propertyId,authorId:reviewerId,displayName:name.trim(),ratings,comment:comment.trim(),createdAt:new Date().toISOString()};const next=[...feedback,entry];setFeedback(next);savePropertyFeedback(next);setName('');setRatings({condition:0,listingAccuracy:0,photoAccuracy:0,locationAccuracy:0});setComment('');setMessage(t('حُفظت ملاحظتك التجريبية على هذا الجهاز.','Your demo feedback was saved on this device.','משוב ההדגמה נשמר במכשיר הזה.'));}}>
      {feedbackLabels.map(item=><div className="review-form-category" key={item.id}><span>{t(item.label[0], item.label[1], item.label[2])} *</span><StarInput value={ratings[item.id]} onChange={value=>setRatings(previous=>({...previous,[item.id]:value}))} label={t(item.label[0], item.label[1], item.label[2])} t={t}/></div>)}
      <label className="field">{t('اسم العرض (اختياري)','Display name (optional)','שם לתצוגה (אופציונלי)')}<input className="control" maxLength={50} value={name} onChange={event=>setName(event.target.value)}/></label>
      <label className="field">{t('ملاحظتك العامة','General comment','הערה כללית')} *<textarea className="control" rows={3} minLength={20} maxLength={1000} value={comment} onChange={event=>setComment(event.target.value)}/></label>
      <div className="flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">{comment.length}/1000</span><Button type="submit" disabled={feedbackLabels.some(item=>ratings[item.id]<1)||comment.trim().length<20||comment.length>1000}>{t('حفظ الملاحظة التجريبية','Save demo feedback','שמירת משוב להדגמה')}</Button></div>{message&&<p role="status" className="review-feedback">{message}</p>}
    </form>
    {items.length>0&&<div className="review-list">{items.map(item=><article className="review" key={item.id}><header className="review-header"><strong>{item.displayName||t('مراجع مجهول','Anonymous reviewer','מבקר אנונימי')}</strong><span className="tag">{t('ملاحظة تجريبية غير متحققة','Unverified demo feedback','משוב הדגמה לא מאומת')}</span></header><div className="review-category-tags">{feedbackLabels.map(category=><span key={category.id}>{t(category.label[0], category.label[1], category.label[2])}: {item.ratings[category.id]}/5</span>)}</div><p>{item.comment}</p><time dateTime={item.createdAt}>{new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(item.createdAt))}</time></article>)}</div>}
  </section>;
}

