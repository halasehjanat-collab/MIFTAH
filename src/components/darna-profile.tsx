import { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { CalendarDays, Heart, MessageCircle, UserRound, Eye, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDarna } from './darna-context';
import { DemoNote, PageHeading, PropertyCard } from './darna-shared';
import { changeDemoAppointment, emptyCustomerDemoState, loadCustomerDemoState, saveCustomerDemoState, type CustomerDemoState } from '@/lib/darna-customer-demo';
import { properties } from '@/lib/darna-data';

const profilePreferencesKey = 'miftah-customer-preferences-v1';
type Preferences = { neighborhood: string; propertyType: string; budget: string; rooms: string; accessibility: string };
const emptyPreferences: Preferences = { neighborhood: '', propertyType: '', budget: '', rooms: '', accessibility: '' };

export function CustomerProfilePage() {
  const { t, l, user, favorites, lang } = useDarna();
  const [activity, setActivity] = useState<CustomerDemoState>(emptyCustomerDemoState);
  const [preferences, setPreferences] = useState<Preferences>(emptyPreferences);
  const locale = lang === 'ar' ? 'ar' : lang === 'he' ? 'he-IL' : 'en';
  useEffect(() => {
    setActivity(loadCustomerDemoState());
    try { setPreferences({ ...emptyPreferences, ...JSON.parse(localStorage.getItem(profilePreferencesKey) || '{}') }); } catch { /* Local preferences are optional. */ }
  }, []);
  const viewedProperties = useMemo(() => activity.recentlyViewed.map(entry => ({ entry, property: properties.find(item => item.id === entry.propertyId) })).filter((item): item is { entry: CustomerDemoState['recentlyViewed'][number]; property: (typeof properties)[number] } => !!item.property), [activity]);
  const favoriteProperties = properties.filter(property => favorites.includes(property.id));
  const storeActivity = (next: CustomerDemoState) => { setActivity(next); saveCustomerDemoState(next); };
  const savePreferences = (next: Preferences) => { setPreferences(next); try { localStorage.setItem(profilePreferencesKey, JSON.stringify(next)); } catch { /* Keep this session usable when storage is disabled. */ } };
  const fmt = (value: string, withTime = false) => new Intl.DateTimeFormat(locale, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(new Date(value));

  return <>
    <PageHeading title={t('ملفي الشخصي','My profile','הפרופיל שלי')} subtitle={t('تفضيلاتك ونشاطك العقاري','Your housing preferences and property activity','העדפות הדיור והפעילות שלכם')}/>
    <div className="container page-body miftah-profile">
      <DemoNote/>
      {user && <Button asChild variant="outline"><Link to="/dashboard">{t('لوحة إدارة العقارات','Property dashboard','לוח ניהול נכסים')}</Link></Button>}
      <section className="detail-section profile-card">
        <UserRound className="text-primary"/>
        <div><h2>{user?.user_metadata?.['display_name'] || user?.email || t('زائر','Guest','אורח')}</h2><p>{user?.email || t('وضع تجريبي على هذا الجهاز','Local demo on this device','הדגמה מקומית במכשיר זה')}</p><small>{t('بيانات الحساب الأساسية من جلسة المصادقة. التفضيلات أدناه تحفظ محلياً.','Account identity comes from the signed-in session. Preferences below are stored locally.','פרטי החשבון מגיעים מההתחברות. ההעדפות נשמרות מקומית.')}</small></div>
      </section>

      <section className="detail-section"><h2>{t('تفضيلات السكن','Housing preferences','העדפות דיור')}</h2><div className="field-grid">
        <label className="field">{t('الحي المفضل','Preferred neighborhood','שכונה מועדפת')}<input className="control" value={preferences.neighborhood} onChange={event => savePreferences({ ...preferences, neighborhood: event.target.value })}/></label>
        <label className="field">{t('نوع العقار','Property type','סוג נכס')}<input className="control" value={preferences.propertyType} onChange={event => savePreferences({ ...preferences, propertyType: event.target.value })}/></label>
        <label className="field">{t('الميزانية التقريبية','Approximate budget','תקציב משוער')}<input className="control" type="number" min="0" value={preferences.budget} onChange={event => savePreferences({ ...preferences, budget: event.target.value })}/></label>
        <label className="field">{t('الحد الأدنى للغرف','Minimum rooms','מספר חדרים מינימלי')}<input className="control" type="number" min="0" value={preferences.rooms} onChange={event => savePreferences({ ...preferences, rooms: event.target.value })}/></label>
        <label className="field">{t('احتياجات الوصول (اختياري)','Accessibility needs (optional)','צורכי נגישות (רשות)')}<input className="control" value={preferences.accessibility} onChange={event => savePreferences({ ...preferences, accessibility: event.target.value })}/></label>
      </div><small>{t('لا تُطلب معلومات الأسرة. لا تستخدم التفضيلات لرفض المتقدمين.','Household details are optional and are not used to reject applicants.','פרטי משק בית אינם חובה ואין להשתמש בהם לדחיית מועמדים.')}</small></section>

      <section className="detail-section"><h2><Heart size={19}/> {t('العقارات المفضلة','Favorite properties','נכסים מועדפים')}</h2>{favoriteProperties.length ? <div className="property-grid">{favoriteProperties.map(property => <PropertyCard key={property.id} property={property}/>)}</div> : <p className="empty">{t('لا توجد عقارات محفوظة بعد.','No saved properties yet.','אין עדיין נכסים שמורים.')}</p>}</section>

      <section className="detail-section"><h2><Eye size={19}/> {t('شوهدت مؤخراً','Recently viewed','נצפו לאחרונה')}</h2>{viewedProperties.length ? <div className="profile-activity-list">{viewedProperties.map(({ entry, property }) => <article key={entry.propertyId}><div><strong>{l(property.title)}</strong><small>{fmt(entry.viewedAt, true)}</small></div><Button asChild variant="outline" size="sm"><Link to="/properties/$id" params={{id:property.id}}>{t('عرض العقار','View property','צפייה בנכס')}</Link></Button></article>)}</div> : <p className="empty">{t('ستظهر العقارات التي تزورها هنا على هذا الجهاز.','Properties you visit appear here on this device.','נכסים שבהם ביקרתם יופיעו כאן במכשיר זה.')}</p>}</section>

      <section className="detail-section"><h2><MessageCircle size={19}/> {t('الاستفسارات والرسائل','Inquiries and messages','פניות והודעות')}</h2>{activity.conversations.length ? <div className="profile-activity-list">{activity.conversations.map(conversation => { const property = properties.find(item => item.id === conversation.propertyId); return <article className="profile-conversation" key={conversation.id}><div><strong>{property ? l(property.title) : conversation.propertyId}</strong><small>{conversation.status === 'open' ? t('مفتوحة','Open','פתוחה') : t('مغلقة','Closed','סגורה')} · {fmt(conversation.createdAt)}</small><div className="profile-thread">{conversation.messages.map(message => <p key={message.id}><b>{message.sender === 'manager' ? t('رد تجريبي','Demo reply','מענה לדוגמה') : t('أنت','You','אתם')}</b> {message.body}<time>{fmt(message.createdAt, true)}</time></p>)}</div></div></article>; })}</div> : <p className="empty">{t('لا توجد استفسارات محفوظة على هذا الجهاز.','No inquiries are saved on this device yet.','אין עדיין פניות שמורות במכשיר זה.')}</p>}</section>

      <section className="detail-section"><h2><CalendarDays size={19}/> {t('طلبات المعاينة','Viewing requests','בקשות ביקור')}</h2>{activity.appointments.length ? <div className="profile-activity-list">{activity.appointments.map(appointment => { const property = properties.find(item => item.id === appointment.propertyId); return <article key={appointment.id}><div><strong>{property ? l(property.title) : appointment.propertyId}</strong><small>{fmt(`${appointment.date}T${appointment.slot}:00`, true)} · {t(appointment.status==='pending'?'بانتظار التأكيد':appointment.status==='confirmed'?'مؤكد':appointment.status==='rejected'?'مرفوض':'ملغي',appointment.status,'בקשת ביקור')}</small></div>{['pending','confirmed'].includes(appointment.status)&&<Button variant="outline" size="sm" onClick={()=>storeActivity(changeDemoAppointment(appointment.id,'cancelled',activity))}>{t('إلغاء الطلب التجريبي','Cancel demo request','ביטול בקשת הדגמה')}</Button>}</article>; })}</div> : <p className="empty">{t('لا توجد مواعيد طلبتها بعد.','No viewing requests yet.','אין עדיין בקשות ביקור.')}</p>}</section>

      <section className="detail-section"><h2><ClipboardList size={19}/> {t('قوائم الاهتمام','Interest lists','רשימות התעניינות')}</h2>{activity.applications.length ? <div className="profile-activity-list">{activity.applications.map(application => { const property = properties.find(item => item.id === application.propertyId); const ordered = activity.applications.filter(item => item.propertyId === application.propertyId).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)); const position = ordered.findIndex(item => item.id === application.id)+1; return <article key={application.id}><div><strong>{property ? l(property.title) : application.propertyId}</strong><small>{t('المركز','Position','מיקום')} {position} · {Math.max(0,position-1)} {t('أمامك','ahead of you','לפניכם')} · {t(application.status,'Application status','סטטוס הבקשה')}</small><small>{fmt(application.createdAt)}</small></div></article>; })}</div> : <p className="empty">{t('لا توجد طلبات في قوائم الاهتمام بعد.','No interest-list applications yet.','אין עדיין בקשות ברשימות התעניינות.')}</p>}<small>{t('الترتيب توضيحي ومحلي ولا يضمن توفر العقار أو إبرام عقد.','Positions are illustrative and local; they do not guarantee availability or a contract.','המיקומים להמחשה ונשמרים מקומית; הם אינם מבטיחים זמינות או חוזה.')}</small></section>
    </div>
  </>;
}
