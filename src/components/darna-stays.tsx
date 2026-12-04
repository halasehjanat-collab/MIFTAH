import { useEffect, useState } from 'react';
import { CalendarDays, Users, Moon, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeading, DemoNote } from './darna-shared';
import { Photo } from './darna-image';
import { useDarna } from './darna-context';
import { countStayNights, emptyStayDemoState, loadStayDemoState, requestStayBooking, saveStayDemoState, stays, updateStayBooking, type StayDemoState } from '@/lib/darna-stays';

export function ShortStaysPage() {
  const { t, money, lang } = useDarna();
  const [state, setState] = useState<StayDemoState>(emptyStayDemoState);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1);
  const [error, setError] = useState('');
  const locale = lang === 'ar' ? 'ar' : lang === 'he' ? 'he-IL' : 'en';
  useEffect(() => setState(loadStayDemoState()), []);
  const tonight = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const nights = countStayNights(checkIn, checkOut);
  const store = (next: StayDemoState) => { setState(next); saveStayDemoState(next); };
  const submit = (stayId: string) => {
    const result = requestStayBooking(stayId, checkIn, checkOut, guests, state);
    if (!result.ok) { setError(result.reason === 'unavailable' ? 'Those dates overlap a pending or confirmed demo booking.' : 'Choose future check-in and check-out dates and a supported guest count.'); return; }
    setError(''); store(result.state);
  };
  const labelStatus = (status: string) => status === 'pending' ? t('بانتظار الرد','Request pending','ממתינה לתשובה') : status === 'confirmed' ? t('مؤكد تجريبياً','Demo confirmed','אושרה בהדגמה') : status === 'rejected' ? t('مرفوض','Rejected','נדחתה') : t('ملغي','Cancelled','בוטלה');

  return <>
    <PageHeading title={t('إقامات قصيرة','Short stays','שהיות קצרות')} subtitle={t('إقامات يومية وأسبوعية بطلب تجريبي','Daily and weekly stays with a demo booking request','שהיות יומיות ושבועיות עם בקשת הדגמה')}/>
    <div className="container page-body short-stays-page"><DemoNote/>
      <div className="short-stay-grid">{stays.map(stay => {
        const total = nights * stay.pricePerNight;
        const myBookings = state.bookings.filter(booking => booking.stayId === stay.id);
        return <article className="short-stay-card" key={stay.id}>
          <Photo src={stay.image} alt={stay.title}/>
          <div className="short-stay-content"><span className="tag">Illustrative demo stay</span><h2>{stay.title}</h2><p>{stay.neighborhood} · exact location and dates not verified</p>
            <div className="short-stay-amenities">{stay.amenities.map(amenity=><span key={amenity}>{amenity}</span>)}</div>
            <strong className="short-stay-price">{money(stay.pricePerNight)} <small>/ night · illustrative price</small></strong>
            <div className="short-stay-form">
              <label><CalendarDays size={15}/> {t('تسجيل الوصول','Check-in','צ׳ק-אין')}<input className="control" type="date" min={tonight} value={checkIn} onChange={event=>setCheckIn(event.target.value)}/></label>
              <label><CalendarDays size={15}/> {t('تسجيل المغادرة','Check-out','צ׳ק-אאוט')}<input className="control" type="date" min={checkIn||tonight} value={checkOut} onChange={event=>setCheckOut(event.target.value)}/></label>
              <label><Users size={15}/> {t('الضيوف','Guests','אורחים')}<select className="control" value={guests} onChange={event=>setGuests(Number(event.target.value))}>{Array.from({length:stay.maxGuests},(_,i)=>i+1).map(count=><option key={count} value={count}>{count}</option>)}</select></label>
            </div>
            <div className="short-stay-total"><span><Moon size={15}/>{nights} {t('ليالٍ','nights','לילות')}</span><strong>{money(total)}</strong></div>
            {error&&<p className="text-sm text-destructive" role="alert">{error}</p>}
            <Button disabled={!nights} onClick={()=>submit(stay.id)}>{t('إرسال طلب حجز توضيحي','Submit demo booking request','שליחת בקשת הזמנה לדוגמה')}</Button>
            {myBookings.length>0&&<div className="stay-booking-list"><h3>{t('طلباتك على هذا الجهاز','Your requests on this device','הבקשות שלכם במכשיר זה')}</h3>{myBookings.map(booking=><article key={booking.id}><span><CheckCircle2 size={15}/>{labelStatus(booking.status)}</span><small>{new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(`${booking.checkIn}T00:00:00`))} – {new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(`${booking.checkOut}T00:00:00`))} · {booking.guests} guests</small>{['pending','confirmed'].includes(booking.status)&&<Button size="sm" variant="outline" onClick={()=>store(updateStayBooking(booking.id,'cancelled',state))}>{t('إلغاء الطلب محلياً','Cancel local request','ביטול בקשה מקומית')}</Button>}</article>)}</div>}
          </div>
        </article>;
      })}</div>
      <p className="demo-note mt-5">Availability requests and their statuses are stored locally in this browser. No reservation, payment, or host notification is sent.</p>
    </div>
  </>;
}
