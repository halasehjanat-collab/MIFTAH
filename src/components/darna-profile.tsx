import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { CalendarDays, Heart, MessageCircle, UserRound, Eye, ClipboardList, KeyRound, Building2, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useDarna } from './darna-context';
import { DemoNote, PageHeading, PropertyCard } from './darna-shared';
import { changeDemoAppointment, emptyCustomerDemoState, loadCustomerDemoState, saveCustomerDemoState, type CustomerDemoState } from '@/lib/darna-customer-demo';
import type { AccountType } from '@/lib/darna-account';
import { properties } from '@/lib/darna-data';

const profilePreferencesKey = 'miftah-customer-preferences-v1';
type Preferences = { neighborhood: string; propertyType: string; budget: string; rooms: string; accessibility: string };
const emptyPreferences: Preferences = { neighborhood: '', propertyType: '', budget: '', rooms: '', accessibility: '' };
const metaText = (metadata: unknown, key: string) => {
  const value = metadata && typeof metadata === 'object' ? (metadata as Record<string, unknown>)[key] : undefined;
  return typeof value === 'string' ? value : '';
};

export function CustomerProfilePage() {
  const { t, l, user, authReady, accountType, favorites, lang } = useDarna();
  const navigate = useNavigate();
  // The personal page is for signed-in users only; guests go to sign in.
  useEffect(() => { if (authReady && !user) void navigate({ to: '/auth', replace: true }); }, [authReady, user]);
  const [activity, setActivity] = useState<CustomerDemoState>(emptyCustomerDemoState);
  const [preferences, setPreferences] = useState<Preferences>(emptyPreferences);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const locale = lang === 'ar' ? 'ar' : lang === 'he' ? 'he-IL' : 'en';
  useEffect(() => {
    setActivity(loadCustomerDemoState());
    try { setPreferences({ ...emptyPreferences, ...JSON.parse(localStorage.getItem(profilePreferencesKey) || '{}') }); } catch { /* Local preferences are optional. */ }
  }, []);
  useEffect(() => {
    setName(metaText(user?.user_metadata, 'display_name') || metaText(user?.user_metadata, 'full_name'));
    setPhone(metaText(user?.user_metadata, 'phone_number'));
  }, [user]);
  const viewedProperties = useMemo(() => activity.recentlyViewed.map(entry => ({ entry, property: properties.find(item => item.id === entry.propertyId) })).filter((item): item is { entry: CustomerDemoState['recentlyViewed'][number]; property: (typeof properties)[number] } => !!item.property), [activity]);
  const favoriteProperties = properties.filter(property => favorites.includes(property.id));
  const storeActivity = (next: CustomerDemoState) => { setActivity(next); saveCustomerDemoState(next); };
  const savePreferences = (next: Preferences) => { setPreferences(next); try { localStorage.setItem(profilePreferencesKey, JSON.stringify(next)); } catch { /* Keep this session usable when storage is disabled. */ } };
  const fmt = (value: string, withTime = false) => new Intl.DateTimeFormat(locale, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(new Date(value));

  async function savePersonalInfo(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ data: { display_name: name.trim(), phone_number: phone.trim() } });
    setSaving(false);
    if (error) toast.error(t('تعذّر حفظ معلوماتك','Could not save your details','שמירת הפרטים נכשלה'));
    else toast.success(t('تم حفظ معلوماتك','Your details were saved','הפרטים נשמרו'));
  }

  async function chooseAccountType(type: AccountType) {
    const { error } = await supabase.auth.updateUser({ data: { account_type: type } });
    if (error) { toast.error(t('تعذّر حفظ نوع الحساب','Could not save the account type','שמירת סוג החשבון נכשלה')); return; }
    if (type === 'landlord') void navigate({ to: '/dashboard' });
  }

  if (!user) return null;

  const typeLabel =accountType === 'landlord' ? t('مؤجر','Landlord','משכיר') : accountType === 'tenant' ? t('مستأجر','Tenant','שוכר') : t('غير محدد','Not set','לא נקבע');

  return <>
    <PageHeading title={t('صفحتي الشخصية','My personal page','הדף האישי שלי')} subtitle={t('مفضلتك، ما شاهدته مؤخراً، ومعلوماتك الشخصية','Your favourites, recently viewed homes and personal details','המועדפים, הנכסים שנצפו לאחרונה והפרטים האישיים שלכם')}/>
    <div className="container page-body miftah-profile">
      <nav className="profile-jump" aria-label={t('أقسام الصفحة','Page sections','חלקי הדף')}>
        <a href="#personal"><UserRound size={16}/>{t('معلوماتي','My details','הפרטים שלי')}</a>
        <a href="#favorites"><Heart size={16}/>{t('المفضلة','Favourites','מועדפים')} <span>{favoriteProperties.length}</span></a>
        <a href="#recent"><Eye size={16}/>{t('شوهدت مؤخراً','Recently viewed','נצפו לאחרונה')} <span>{viewedProperties.length}</span></a>
      </nav>

      {!accountType && <section className="detail-section account-type-prompt">
        <h2>{t('اختر نوع حسابك','Choose your account type','בחרו את סוג החשבון')}</h2>
        <p>{t('هل تبحث عن بيت أم تعرض عقاراتك؟','Are you looking for a home, or listing your properties?','אתם מחפשים בית או מפרסמים נכסים?')}</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => void chooseAccountType('tenant')}><KeyRound/>{t('أنا مستأجر','I’m a tenant','אני שוכר/ת')}</Button>
          <Button variant="outline" onClick={() => void chooseAccountType('landlord')}><Building2/>{t('أنا مؤجر','I’m a landlord','אני משכיר/ה')}</Button>
        </div>
      </section>}

      <section id="personal" className="detail-section">
        <h2><UserRound size={19}/> {t('المعلومات الشخصية','Personal information','פרטים אישיים')}</h2>
        {<form onSubmit={event => void savePersonalInfo(event)}>
          <div className="field-grid">
            <label className="field">{t('الاسم','Name','שם')}<input className="control" required maxLength={80} value={name} onChange={event => setName(event.target.value)} autoComplete="name"/></label>
            <label className="field">{t('رقم الهاتف (اختياري)','Phone number (optional)','מספר טלפון (רשות)')}<input className="control" type="tel" dir="ltr" maxLength={30} value={phone} onChange={event => setPhone(event.target.value)} autoComplete="tel"/></label>
            <label className="field">{t('البريد الإلكتروني','Email address','כתובת דוא״ל')}<input className="control" dir="ltr" value={user.email ?? ''} readOnly/></label>
            <label className="field">{t('نوع الحساب','Account type','סוג חשבון')}<input className="control" value={typeLabel} readOnly/></label>
          </div>
          <div className="flex flex-wrap gap-3 mt-4">
            <Button type="submit" disabled={saving}>{saving ? t('جاري الحفظ...','Saving...','שומר...') : t('حفظ المعلومات','Save details','שמירת פרטים')}</Button>
            {accountType === 'landlord' && <Button asChild variant="outline"><Link to="/dashboard">{t('لوحة إدارة العقارات','Property dashboard','לוח ניהול נכסים')}</Link></Button>}
            <Button type="button" variant="outline" onClick={() => void supabase.auth.signOut()}><LogOut/>{t('تسجيل الخروج','Sign out','יציאה')}</Button>
          </div>
        </form>}
      </section>

      <section id="favorites" className="detail-section">
        <h2><Heart size={19}/> {t('العقارات المفضلة','Favourite properties','נכסים מועדפים')}</h2>
        {favoriteProperties.length ? <div className="property-grid">{favoriteProperties.map(property => <PropertyCard key={property.id} property={property}/>)}</div>
          : <div className="empty"><p>{t('لا توجد عقارات محفوظة بعد. اضغط على القلب في أي عقار لحفظه هنا.','No saved properties yet. Tap the heart on any property to keep it here.','אין עדיין נכסים שמורים. לחצו על הלב בכל נכס כדי לשמור אותו כאן.')}</p><Button asChild variant="outline" className="mt-3"><Link to="/search" search={{ operation: 'rent' }}>{t('ابحث عن بيت','Find a home','חיפוש בית')}</Link></Button></div>}
      </section>

      <section id="recent" className="detail-section">
        <div className="section-head"><h2><Eye size={19}/> {t('شوهدت مؤخراً','Recently viewed','נצפו לאחרונה')}</h2>{viewedProperties.length > 0 && <Button variant="ghost" size="sm" onClick={() => storeActivity({ ...activity, recentlyViewed: [] })}>{t('مسح السجل','Clear history','ניקוי היסטוריה')}</Button>}</div>
        {viewedProperties.length ? <div className="property-grid">{viewedProperties.map(({ entry, property }) => <div key={entry.propertyId} className="profile-viewed"><PropertyCard property={property}/><small>{t('آخر مشاهدة','Last viewed','נצפה לאחרונה')} · {fmt(entry.viewedAt, true)}</small></div>)}</div>
          : <p className="empty">{t('ستظهر العقارات التي تزورها هنا على هذا الجهاز.','Properties you visit appear here on this device.','נכסים שבהם ביקרתם יופיעו כאן במכשיר זה.')}</p>}
      </section>

      <DemoNote/>

      <section className="detail-section"><h2>{t('تفضيلات السكن','Housing preferences','העדפות דיור')}</h2><div className="field-grid">
        <label className="field">{t('الحي المفضل','Preferred neighborhood','שכונה מועדפת')}<input className="control" value={preferences.neighborhood} onChange={event => savePreferences({ ...preferences, neighborhood: event.target.value })}/></label>
        <label className="field">{t('نوع العقار','Property type','סוג נכס')}<input className="control" value={preferences.propertyType} onChange={event => savePreferences({ ...preferences, propertyType: event.target.value })}/></label>
        <label className="field">{t('الميزانية التقريبية','Approximate budget','תקציב משוער')}<input className="control" type="number" min="0" value={preferences.budget} onChange={event => savePreferences({ ...preferences, budget: event.target.value })}/></label>
        <label className="field">{t('الحد الأدنى للغرف','Minimum rooms','מספר חדרים מינימלי')}<input className="control" type="number" min="0" value={preferences.rooms} onChange={event => savePreferences({ ...preferences, rooms: event.target.value })}/></label>
        <label className="field">{t('احتياجات الوصول (اختياري)','Accessibility needs (optional)','צורכי נגישות (רשות)')}<input className="control" value={preferences.accessibility} onChange={event => savePreferences({ ...preferences, accessibility: event.target.value })}/></label>
      </div><small>{t('لا تُطلب معلومات الأسرة. لا تستخدم التفضيلات لرفض المتقدمين.','Household details are optional and are not used to reject applicants.','פרטי משק בית אינם חובה ואין להשתמש בהם לדחיית מועמדים.')}</small></section>

      <section className="detail-section"><h2><MessageCircle size={19}/> {t('الاستفسارات والرسائل','Inquiries and messages','פניות והודעות')}</h2>{activity.conversations.length ? <div className="profile-activity-list">{activity.conversations.map(conversation => { const property = properties.find(item => item.id === conversation.propertyId); return <article className="profile-conversation" key={conversation.id}><div><strong>{property ? l(property.title) : conversation.propertyId}</strong><small>{conversation.status === 'open' ? t('مفتوحة','Open','פתוחה') : t('مغلقة','Closed','סגורה')} · {fmt(conversation.createdAt)}</small><div className="profile-thread">{conversation.messages.map(message => <p key={message.id}><b>{message.sender === 'manager' ? t('رد تجريبي','Demo reply','מענה לדוגמה') : t('أنت','You','אתם')}</b> {message.body}<time>{fmt(message.createdAt, true)}</time></p>)}</div></div></article>; })}</div> : <p className="empty">{t('لا توجد استفسارات محفوظة على هذا الجهاز.','No inquiries are saved on this device yet.','אין עדיין פניות שמורות במכשיר זה.')}</p>}</section>

      <section className="detail-section"><h2><CalendarDays size={19}/> {t('طلبات المعاينة','Viewing requests','בקשות ביקור')}</h2>{activity.appointments.length ? <div className="profile-activity-list">{activity.appointments.map(appointment => { const property = properties.find(item => item.id === appointment.propertyId); return <article key={appointment.id}><div><strong>{property ? l(property.title) : appointment.propertyId}</strong><small>{fmt(`${appointment.date}T${appointment.slot}:00`, true)} · {t(appointment.status==='pending'?'بانتظار التأكيد':appointment.status==='confirmed'?'مؤكد':appointment.status==='rejected'?'مرفوض':'ملغي',appointment.status,'בקשת ביקור')}</small></div>{['pending','confirmed'].includes(appointment.status)&&<Button variant="outline" size="sm" onClick={()=>storeActivity(changeDemoAppointment(appointment.id,'cancelled',activity))}>{t('إلغاء الطلب التجريبي','Cancel demo request','ביטול בקשת הדגמה')}</Button>}</article>; })}</div> : <p className="empty">{t('لا توجد مواعيد طلبتها بعد.','No viewing requests yet.','אין עדיין בקשות ביקור.')}</p>}</section>

      <section className="detail-section"><h2><ClipboardList size={19}/> {t('قوائم الاهتمام','Interest lists','רשימות התעניינות')}</h2>{activity.applications.length ? <div className="profile-activity-list">{activity.applications.map(application => { const property = properties.find(item => item.id === application.propertyId); const ordered = activity.applications.filter(item => item.propertyId === application.propertyId).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)); const position = ordered.findIndex(item => item.id === application.id)+1; return <article key={application.id}><div><strong>{property ? l(property.title) : application.propertyId}</strong><small>{t('المركز','Position','מיקום')} {position} · {Math.max(0,position-1)} {t('أمامك','ahead of you','לפניכם')} · {t(application.status,'Application status','סטטוס הבקשה')}</small><small>{fmt(application.createdAt)}</small></div></article>; })}</div> : <p className="empty">{t('لا توجد طلبات في قوائم الاهتمام بعد.','No interest-list applications yet.','אין עדיין בקשות ברשימות התעניינות.')}</p>}<small>{t('الترتيب توضيحي ومحلي ولا يضمن توفر العقار أو إبرام عقد.','Positions are illustrative and local; they do not guarantee availability or a contract.','המיקומים להמחשה ונשמרים מקומית; הם אינם מבטיחים זמינות או חוזה.')}</small></section>
    </div>
  </>;
}
