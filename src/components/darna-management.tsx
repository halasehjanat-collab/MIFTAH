import { useMemo, useState, type FormEvent } from 'react';
import { Building2, Check, ChevronDown, CircleAlert, CircleHelp, ClipboardList, Cog, CreditCard, DoorOpen, Layers3, MapPin, Minus, Plus, RotateCcw, Users, Wrench } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Photo } from '@/components/darna-image';
import { useDarna } from './darna-context';
import { PageHeading } from './darna-shared';
import { buildings, properties, type Localized } from '@/lib/darna-data';
import { loadManagerDemoState, saveManagerDemoState, unitsForBuilding, type ManagerMaintenance, type ManagerUnit, type MaintenancePriority, type MaintenanceStatus, type UnitCondition } from '@/lib/darna-manager-demo';
import { loadCustomerDemoState, replyToDemoConversation, saveCustomerDemoState, type CustomerDemoState } from '@/lib/darna-customer-demo';

type ManagerSection = 'overview' | 'visualization' | 'apartments' | 'maintenance' | 'tenants' | 'employees' | 'messages' | 'appointments' | 'applications' | 'payments' | 'reports' | 'settings';

const conditionLabels: Record<UnitCondition, Localized> = {
  available: ['متاح', 'Available', 'זמין'], good: ['جيد', 'Good', 'תקין'],
  attention: ['يحتاج متابعة', 'Attention needed', 'נדרשת תשומת לב'], critical: ['عطل حرج', 'Critical issue', 'תקלה קריטית'],
  inactive: ['غير مسجل', 'Not recorded', 'לא מתועד'],
};
const occupancyLabels: Record<ManagerUnit['occupancy'], Localized> = {
  unknown: ['غير مسجل', 'Not recorded', 'Not recorded'], available: ['متاح ضمن إعلان توضيحي', 'Demo listing available', 'זמין במודעת דוגמה'],
};
const maintenanceLabels: Record<MaintenanceStatus, Localized> = {
  new: ['جديد', 'New', 'חדש'], 'in-progress': ['قيد التنفيذ', 'In progress', 'בטיפול'],
  waiting: ['بانتظار إجراء', 'Waiting for action', 'ממתין לפעולה'], resolved: ['تم الحل', 'Resolved', 'נפתר'],
};
const priorityLabels: Record<MaintenancePriority, Localized> = {
  low: ['منخفضة', 'Low', 'נמוכה'], medium: ['متوسطة', 'Medium', 'בינונית'],
  high: ['عالية', 'High', 'גבוהה'], urgent: ['عاجلة', 'Urgent', 'דחופה'],
};
const sidebar: { id: ManagerSection; icon: typeof Building2; label: Localized }[] = [
  { id: 'overview', icon: Layers3, label: ['نظرة عامة', 'Overview', 'סקירה כללית'] },
  { id: 'visualization', icon: Building2, label: ['تصور العمارة', 'Building view', 'תצוגת הבניין'] },
  { id: 'apartments', icon: DoorOpen, label: ['الشقق', 'Apartments', 'דירות'] },
  { id: 'maintenance', icon: Wrench, label: ['الصيانة', 'Maintenance', 'תחזוקה'] },
  { id: 'tenants', icon: Users, label: ['السكان', 'Tenants', 'דיירים'] },
  { id: 'employees', icon: Users, label: ['الموظفون', 'Employees', 'עובדים'] },
  { id: 'messages', icon: ClipboardList, label: ['الرسائل', 'Messages', 'הודעות'] },
  { id: 'appointments', icon: Check, label: ['المعاينات', 'Viewings', 'ביקורים'] },
  { id: 'applications', icon: Users, label: ['قوائم الانتظار', 'Applications', 'בקשות והמתנה'] },
  { id: 'payments', icon: CreditCard, label: ['الدفعات', 'Payments', 'תשלומים'] },
  { id: 'reports', icon: ClipboardList, label: ['التقارير', 'Reports', 'דוחות'] },
  { id: 'settings', icon: Cog, label: ['الإعدادات', 'Settings', 'הגדרות'] },
];

export function DarnaManagementDashboard() {
  const { t, l, lang } = useDarna();
  const locale = lang === 'ar' ? 'ar' : lang === 'he' ? 'he-IL' : 'en';
  const [buildingId, setBuildingId] = useState(buildings[0]!.id);
  const [section, setSection] = useState<ManagerSection>('overview');
  const [state, setState] = useState(loadManagerDemoState);
  const [customerState, setCustomerState] = useState(loadCustomerDemoState);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const building = buildings.find(item => item.id === buildingId) ?? buildings[0]!;
  const units = useMemo(() => unitsForBuilding(building, state), [building, state]);
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [selectedFloor, setSelectedFloor] = useState(0);
  const [selectedFacility, setSelectedFacility] = useState('');
  const [rotation, setRotation] = useState(-23);
  const [zoom, setZoom] = useState(1);
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [issueReference, setIssueReference] = useState('');
  const [issuePriority, setIssuePriority] = useState<MaintenancePriority>('medium');

  const buildingUnits = units.filter(unit => unit.buildingId === building.id);
  const availableUnits = buildingUnits.filter(unit => unit.status === 'available').length;
  const maintainedUnits = buildingUnits.filter(unit => unit.status === 'attention').length;
  const criticalUnits = buildingUnits.filter(unit => unit.status === 'critical').length;
  const openIssues = state.maintenance.filter(issue => issue.buildingId === building.id && issue.status !== 'resolved');
  const buildingPropertyIds = new Set(properties.filter(property => property.building === building.id).map(property => property.id));
  const buildingConversations = customerState.conversations.filter(conversation => buildingPropertyIds.has(conversation.propertyId));
  const buildingAppointments = customerState.appointments.filter(appointment => buildingPropertyIds.has(appointment.propertyId));
  const buildingApplications = customerState.applications.filter(application => buildingPropertyIds.has(application.propertyId));
  const selectedUnit = buildingUnits.find(unit => unit.id === selectedUnitId);
  const facilities = building.facilities.map((names, index) => ({ id: `${building.id}-facility-${index}`, names }));
  const activeFacility = facilities.find(facility => facility.id === selectedFacility);
  const localized = (labels: Localized) => l(labels);
  const hasParking = building.facilities.some(facility => facility[1].toLowerCase().includes('parking'));
  const setUnitStatus = (unitId: string, status: UnitCondition) => {
    const next = { ...state, unitStatuses: { ...state.unitStatuses, [unitId]: status } };
    setState(next); saveManagerDemoState(next);
  };
  const updateIssue = (issueId: string, patch: Partial<ManagerMaintenance>) => {
    const next = { ...state, maintenance: state.maintenance.map(issue => issue.id === issueId ? { ...issue, ...patch } : issue) };
    setState(next); saveManagerDemoState(next);
  };
  const updateCustomerDemo = (next: CustomerDemoState) => { setCustomerState(next); saveCustomerDemoState(next); };
  const updateAppointmentStatus = (appointmentId: string, status: 'pending' | 'confirmed' | 'rejected' | 'cancelled') => {
    updateCustomerDemo({ ...customerState, appointments: customerState.appointments.map(appointment => appointment.id === appointmentId ? { ...appointment, status } : appointment) });
  };
  const updateApplicationStatus = (applicationId: string, status: 'submitted' | 'viewing-requested' | 'waiting' | 'confirmed' | 'declined') => {
    updateCustomerDemo({ ...customerState, applications: customerState.applications.map(application => application.id === applicationId ? { ...application, status } : application) });
  };
  function addIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!issueTitle.trim() || !issueDescription.trim() || !issueReference) return;
    const nextIssue: ManagerMaintenance = {
      id: `demo-maintenance-${Date.now()}`, buildingId, reference: issueReference, title: issueTitle.trim(),
      description: issueDescription.trim(), priority: issuePriority, status: 'new', reportedAt: new Date().toISOString(),
      technician: '', resolution: '', demo: true,
    };
    const next = { ...state, maintenance: [nextIssue, ...state.maintenance] };
    setState(next); saveManagerDemoState(next); setIssueTitle(''); setIssueDescription(''); setSection('maintenance');
  }

  const stats = [
    { label: t('إجمالي الشقق','Total apartments','סה״כ דירות'), value: building.units, icon: Building2, kind: 'green', note: t('وفق سجل العمارة التوضيحي','From illustrative building record','לפי רשומת בניין להמחשה') },
    { label: t('مشغولة','Occupied','תפוסות'), value: '—', icon: Users, kind: 'gray', note: t('لا توجد سجلات سكان','No tenant records','אין רשומות דיירים') },
    { label: t('متاحة في الإعلانات','Listed available','זמינות במודעות'), value: availableUnits, icon: DoorOpen, kind: 'green', note: t('إعلانات توضيحية مرتبطة','Linked demo listings','מודעות דוגמה מקושרות') },
    { label: t('تحتاج صيانة','Maintenance','דורשות תחזוקה'), value: maintainedUnits + openIssues.length, icon: Wrench, kind: 'yellow', note: t('سجلات هذا الجهاز فقط','Records on this device','רשומות במכשיר הזה') },
    { label: t('أعطال حرجة','Critical issues','תקלות קריטיות'), value: criticalUnits + openIssues.filter(issue => issue.priority === 'urgent').length, icon: CircleAlert, kind: 'red', note: t('سجلات توضيحية محلية','Local demo records','רשומות דוגמה מקומיות') },
    { label: t('السكان النشطون','Active tenants','דיירים פעילים'), value: '—', icon: Users, kind: 'gray', note: t('لا تُعرض بيانات شخصية','No personal records shown','לא מוצגים פרטים אישיים') },
    { label: t('طلبات معاينة','Viewing requests','בקשות ביקור'), value: buildingAppointments.filter(appointment => appointment.status === 'pending').length, icon: Check, kind: 'yellow', note: t('طلبات محلية توضيحية','Local demo requests','בקשות דוגמה מקומיות') },
    { label: t('استفسارات مفتوحة','Open inquiries','פניות פתוחות'), value: buildingConversations.filter(conversation => conversation.status === 'open').length, icon: ClipboardList, kind: 'green', note: t('محفوظة على هذا الجهاز','Saved on this device','נשמרו במכשיר הזה') },
    { label: t('طلبات انتظار','Waiting applications','בקשות בהמתנה'), value: buildingApplications.filter(application => !['confirmed','declined'].includes(application.status)).length, icon: Users, kind: 'gray', note: t('لا تضمن إبرام عقد','Do not guarantee an agreement','אינן מבטיחות הסכם') },
  ];

  const model = <BuildingModel
    units={buildingUnits}
    floorCount={building.floors}
    rotation={rotation}
    zoom={zoom}
    selectedFloor={selectedFloor}
    selectedUnitId={selectedUnitId}
    facilities={facilities}
    selectedFacility={selectedFacility}
    parkingAvailable={hasParking}
    t={t}
    l={l}
    onRotation={setRotation}
    onZoom={setZoom}
    onFloor={floor => { setSelectedFloor(floor); setSelectedFacility(''); const first = buildingUnits.find(unit => unit.floor === floor); if (first) setSelectedUnitId(first.id); }}
    onUnit={unit => { setSelectedUnitId(unit.id); setSelectedFloor(unit.floor); setSelectedFacility(''); }}
    onFacility={id => { setSelectedFacility(id); setSelectedUnitId(''); }}
  />;

  return <>
    <PageHeading title={t('إدارة العمارة والعقارات','Property & building management','ניהול נכסים ובניינים')} subtitle={t('مساحة مدير توضيحية مرتبطة بسجلات العقارات الحالية','Illustrative manager workspace linked to current property records','סביבת מנהל להמחשה המקושרת לרשומות הנכסים הקיימות')} />
    <div className="container page-body manager-page">
      <div className="manager-banner"><CircleHelp size={17}/><span>{t('وضع توضيحي: لا توجد بيانات سكان أو دفعات حقيقية. التعديلات تُحفظ محلياً على هذا الجهاز.','Demo mode: no real tenant or payment data. Changes are saved locally on this device.','מצב הדגמה: אין נתוני דיירים או תשלומים אמיתיים. השינויים נשמרים במכשיר הזה.')}</span></div>
      <header className="manager-header"><div><span className="manager-kicker">MIFTAH · {t('إدارة المباني','BUILDING MANAGEMENT','ניהול בניינים')}</span><h1>{l(building.name)}</h1><p><MapPin size={15}/>{l(building.address)} · {building.floors} {t('طوابق · مثال','floors · demo','קומות · דוגמה')} · {building.units} {t('وحدة · مثال','units · demo','יחידות · דוגמה')}</p></div><label className="manager-building-select"><span>{t('اختر عمارة','Select building','בחירת בניין')}</span><select value={buildingId} onChange={event => { setBuildingId(event.target.value); setSelectedUnitId(''); setSelectedFloor(0); setSelectedFacility(''); }} aria-label={t('اختر عمارة للإدارة','Select building to manage','בחירת בניין לניהול')}>{buildings.map(item => <option key={item.id} value={item.id}>{l(item.name)}</option>)}</select><ChevronDown size={15}/></label></header>
      <div className="manager-layout">
        <aside className="manager-sidebar" aria-label={t('قائمة الإدارة','Management navigation','ניווט ניהול')}>
          <div className="manager-sidebar-title"><Building2 size={18}/><span>{t('مساحة المدير','Manager workspace','סביבת מנהל')}</span></div>
          <nav>{sidebar.map(item => { const Icon = item.icon; return <button key={item.id} type="button" className={section === item.id ? 'active' : ''} aria-current={section === item.id ? 'page' : undefined} onClick={() => setSection(item.id)}><Icon size={17}/><span>{localized(item.label)}</span>{item.id === 'maintenance' && openIssues.length > 0 && <b>{openIssues.length}</b>}</button>; })}</nav>
          <div className="manager-sidebar-foot"><span className="manager-avatar">M</span><span><strong>{t('مدير توضيحي','Demo manager','מנהל לדוגמה')}</strong><small>{t('لا يوجد حساب مدير متصل','No manager account linked','אין חשבון מנהל מקושר')}</small></span></div>
        </aside>
        <main className="manager-main">
          {section === 'overview' && <>
            <div className="manager-section-heading"><div><span className="manager-kicker">{t('لوحة العمارة','BUILDING OVERVIEW','סקירת בניין')}</span><h2>{t('حالة العمارة','Building status','מצב הבניין')}</h2></div><span className="manager-demo-chip"><span/> {t('بيانات توضيحية','Demo data','נתוני הדגמה')}</span></div>
            <div className="manager-stats">{stats.map(stat => { const Icon = stat.icon; return <article key={stat.label} className={`manager-stat ${stat.kind}`}><div><span>{stat.label}</span><Icon size={17}/></div><strong>{stat.value}</strong><small>{stat.note}</small></article>; })}</div>
            <div className="manager-overview-grid"><section className="manager-panel manager-visual-panel"><div className="manager-panel-heading"><div><span className="manager-kicker">3D · {t('نموذج توضيحي','INTERACTIVE MODEL','מודל אינטראקטיבי')}</span><h3>{t('استكشف العمارة','Explore the building','סיור בבניין')}</h3></div><span className="manager-drag-hint">{t('اختر طابقاً أو وحدة','Select a floor or unit','בחירת קומה או דירה')}</span></div>{model}</section><div className="manager-inspector-column"><UnitInspector unit={selectedUnit} issues={state.maintenance.filter(issue => issue.buildingId === building.id)} t={t} l={l} onStatus={setUnitStatus}/><FacilityInspector facilities={facilities} selectedId={selectedFacility} issues={state.maintenance.filter(issue => issue.buildingId === building.id)} t={t} l={l} onSelect={id => { setSelectedFacility(id); setSelectedUnitId(''); }}/><section className="manager-panel manager-issue-summary"><div className="manager-panel-heading"><h3>{t('طلبات الصيانة المفتوحة','Open maintenance requests','קריאות תחזוקה פתוחות')}</h3><button type="button" onClick={() => setSection('maintenance')}>{t('عرض الكل','View all','הצגת הכל')}</button></div>{openIssues.length ? openIssues.slice(0, 3).map(issue => <IssueRow key={issue.id} issue={issue} t={t} l={l}/>) : <p className="manager-empty-inline"><Check size={15}/>{t('لا توجد بلاغات مسجلة. يمكنك إضافة بلاغ توضيحي.','No issues recorded. You can add an illustrative report.','אין דיווחים. אפשר להוסיף דיווח להמחשה.')}</p>}</section></div></div>
          </>}
          {section === 'visualization' && <section className="manager-panel manager-visual-panel manager-visual-full"><div className="manager-panel-heading"><div><span className="manager-kicker">3D · {t('تحكم تفاعلي','INTERACTIVE CONTROLS','בקרות אינטראקטיביות')}</span><h2>{t('تصور العمارة','Building visualization','תצוגת הבניין')}</h2></div></div>{model}<div className="manager-facility-picker"><h3>{t('المرافق المسجلة في المثال','Facilities included in this demo','מתקנים הכלולים בדוגמה')}</h3>{facilities.map(facility => <button key={facility.id} type="button" className={selectedFacility === facility.id ? 'selected' : ''} onClick={() => { setSelectedFacility(facility.id); setSelectedUnitId(''); }}>{l(facility.names)}</button>)}</div><FacilityInspector facilities={facilities} selectedId={selectedFacility} issues={state.maintenance.filter(issue => issue.buildingId === building.id)} t={t} l={l} onSelect={id => { setSelectedFacility(id); setSelectedUnitId(''); }}/></section>}
          {section === 'apartments' && <><div className="manager-section-heading"><div><span className="manager-kicker">{t('سجل الوحدات','UNIT REGISTER','רשימת יחידות')}</span><h2>{t('الشقق والوحدات','Apartments & units','דירות ויחידות')}</h2></div><span className="manager-count">{building.units} {t('وحدة · مثال','demo units','יחידות · דוגמה')}</span></div><div className="manager-apartment-layout"><div className="manager-panel manager-unit-list">{buildingUnits.map(unit => <button type="button" key={unit.id} className={selectedUnitId === unit.id ? 'selected' : ''} onClick={() => { setSelectedUnitId(unit.id); setSelectedFacility(''); setSelectedFloor(unit.floor); }}><span className={`manager-status-dot status-${unit.status}`}/><strong>{unit.number}</strong><span>{t('طابق','Floor','קומה')} {unit.floor}</span><em>{localized(conditionLabels[unit.status])}</em></button>)}</div><div><UnitInspector unit={selectedUnit} issues={state.maintenance.filter(issue => issue.buildingId === building.id)} t={t} l={l} onStatus={setUnitStatus}/>{model}</div></div></>}
          {section === 'maintenance' && <><div className="manager-section-heading"><div><span className="manager-kicker">{t('المشكلات والمتابعة','ISSUES & FOLLOW-UP','תקלות ומעקב')}</span><h2>{t('إدارة الصيانة','Maintenance management','ניהול תחזוקה')}</h2></div><span className="manager-count">{openIssues.length} {t('مفتوح','open','פתוחות')}</span></div><section className="manager-panel manager-maintenance-form"><h3>{t('تسجيل بلاغ توضيحي','Add a demo maintenance report','הוספת דיווח תחזוקה להדגמה')}</h3><form onSubmit={addIssue}><label>{t('الوحدة أو المرفق','Apartment or facility','דירה או מתקן')}<select required value={issueReference} onChange={event => setIssueReference(event.target.value)}><option value="">{t('اختر مرجعاً','Choose a reference','בחירת הפניה')}</option>{buildingUnits.map(unit => <option key={unit.id} value={unit.id}>{t('شقة','Unit','דירה')} {unit.number}</option>)}{facilities.map(facility => <option key={facility.id} value={facility.id}>{l(facility.names)}</option>)}</select></label><label>{t('عنوان المشكلة','Issue title','כותרת התקלה')}<input required maxLength={80} value={issueTitle} onChange={event => setIssueTitle(event.target.value)}/></label><label>{t('الوصف','Description','תיאור')}<textarea required rows={2} maxLength={500} value={issueDescription} onChange={event => setIssueDescription(event.target.value)}/></label><label>{t('الأولوية','Priority','עדיפות')}<select value={issuePriority} onChange={event => setIssuePriority(event.target.value as MaintenancePriority)}>{(['low','medium','high','urgent'] as const).map(priority => <option key={priority} value={priority}>{localized(priorityLabels[priority])}</option>)}</select></label><Button type="submit"><Plus size={16}/>{t('حفظ البلاغ على الجهاز','Save local demo report','שמירת דיווח מקומי')}</Button></form><small>{t('لن يُرسل البلاغ إلى فني أو إلى خدمة خارجية.','This report is not sent to a technician or external service.','הדיווח לא נשלח לטכנאי או לשירות חיצוני.')}</small></section><div className="manager-issue-list">{state.maintenance.filter(issue => issue.buildingId === building.id).map(issue => <MaintenanceCard key={issue.id} issue={issue} t={t} l={l} onUpdate={patch => updateIssue(issue.id, patch)}/>)}</div>{!state.maintenance.some(issue => issue.buildingId === building.id) && <EmptyPanel icon={Wrench} title={t('لا توجد بلاغات بعد','No maintenance reports yet','אין עדיין דיווחי תחזוקה')} body={t('أضف بلاغاً توضيحياً لمتابعة حالته هنا.','Create an illustrative report to track its status here.','הוסיפו דיווח להמחשה כדי לעקוב אחר מצבו כאן.')}/>}</>}
          {section === 'tenants' && <EmptyPanel icon={Users} title={t('إدارة السكان','Tenant overview','סקירת דיירים')} body={t('لا توجد سجلات سكان في هذا المثال. لا يتم اختلاق أسماء أو معلومات شخصية.','This demo has no tenant records. No names or personal details are fabricated.','בדוגמה אין רשומות דיירים. לא הומצאו שמות או פרטים אישיים.')}/>}
          {section === 'employees' && <EmptyPanel icon={Users} title={t('الموظفون والفنيون','Employees & technicians','עובדים וטכנאים')} body={t('لا توجد بيانات موظفين أو فنيين متصلة.','No employee or technician records are connected.','אין רשומות עובדים או טכנאים מחוברות.')}/>}
          {section === 'messages' && <><div className="manager-section-heading"><div><span className="manager-kicker">{t('تواصل محلي توضيحي','LOCAL DEMO MESSAGING','הודעות הדגמה מקומיות')}</span><h2>{t('استفسارات العقارات','Property inquiries','פניות על נכסים')}</h2></div><span className="manager-count">{buildingConversations.length}</span></div>{buildingConversations.length ? <div className="manager-issue-list">{buildingConversations.map(conversation => { const property = properties.find(item => item.id === conversation.propertyId); const latest = conversation.messages.at(-1); return <article className="manager-panel manager-message-card" key={conversation.id}><header><div><span className="manager-demo-tag">{conversation.status === 'open' ? t('مفتوحة','OPEN','פתוחה') : t('مغلقة','CLOSED','סגורה')}</span><h3>{property ? l(property.title) : conversation.propertyId}</h3></div><Button variant="outline" size="sm" onClick={() => updateCustomerDemo({ ...customerState, conversations: customerState.conversations.map(item => item.id === conversation.id ? { ...item, status: item.status === 'open' ? 'closed' : 'open' } : item) })}>{conversation.status === 'open' ? t('إغلاق المحادثة','Close conversation','סגירת שיחה') : t('إعادة الفتح','Reopen','פתיחה מחדש')}</Button></header><div className="manager-message-thread">{conversation.messages.map(message => <p className={`manager-message-bubble ${message.sender}`} key={message.id}><strong>{message.sender === 'customer' ? t('العميل','Customer','לקוח') : t('المدير التجريبي','Demo manager','מנהל הדגמה')}</strong><span>{message.body}</span><time>{new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'}).format(new Date(message.createdAt))}</time></p>)}</div>{latest && conversation.status === 'open' && <form className="manager-message-reply" onSubmit={event => { event.preventDefault(); const body = replyDrafts[conversation.id] ?? ''; if (body.trim()) { updateCustomerDemo(replyToDemoConversation(conversation.id, body, customerState)); setReplyDrafts(current => ({ ...current, [conversation.id]: '' })); } }}><textarea aria-label={t('الرد على الاستفسار','Reply to inquiry','מענה לפנייה')} rows={2} maxLength={1000} value={replyDrafts[conversation.id] ?? ''} onChange={event => setReplyDrafts(current => ({ ...current, [conversation.id]: event.target.value }))}/><Button type="submit" disabled={!(replyDrafts[conversation.id] ?? '').trim()}>{t('إضافة رد محلي','Add local reply','הוספת מענה מקומי')}</Button></form>}<small>{t('سجل تجريبي محلي، لا تُرسل الرسائل إلى شخص حقيقي.','Local demo thread. Messages are not sent to a real person.','שיחת הדגמה מקומית. ההודעות אינן נשלחות לאדם אמיתי.')}</small></article>; })}</div> : <EmptyPanel icon={ClipboardList} title={t('لا توجد استفسارات بعد','No inquiries yet','אין פניות עדיין')} body={t('ستظهر الاستفسارات التي يرسلها المستخدمون من صفحة العقار هنا على هذا الجهاز.','Inquiries sent from property pages on this device appear here.','פניות שנשלחו מדפי הנכסים במכשיר הזה יופיעו כאן.')}/>}</>}
          {section === 'appointments' && <><div className="manager-section-heading"><div><span className="manager-kicker">{t('مواعيد توضيحية محلية','LOCAL DEMO VIEWINGS','ביקורי הדגמה מקומיים')}</span><h2>{t('طلبات المعاينة','Viewing requests','בקשות לביקור')}</h2></div><span className="manager-count">{buildingAppointments.length}</span></div>{buildingAppointments.length ? <div className="manager-issue-list">{buildingAppointments.map(appointment => { const property = properties.find(item => item.id === appointment.propertyId); return <article className="manager-panel manager-appointment-card" key={appointment.id}><span className="manager-demo-tag">{t('طلب توضيحي','DEMO REQUEST','בקשת הדגמה')}</span><h3>{property ? l(property.title) : appointment.propertyId}</h3><p>{appointment.displayName || t('زائر توضيحي','Demo visitor','מבקר הדגמה')} · {appointment.date} · {appointment.slot}</p><label>{t('الحالة','Status','מצב')}<select value={appointment.status} onChange={event => updateAppointmentStatus(appointment.id, event.target.value as typeof appointment.status)}>{(['pending','confirmed','rejected','cancelled'] as const).map(status => <option key={status} value={status}>{t(status==='pending'?'بانتظار الرد':status==='confirmed'?'مؤكد':status==='rejected'?'مرفوض':'ملغى',status[0]!.toUpperCase()+status.slice(1),status==='pending'?'ממתין':status==='confirmed'?'אושר':status==='rejected'?'נדחה':'בוטל')}</option>)}</select></label><small>{t('لا يُرسل تأكيد خارج التطبيق.','No confirmation is sent outside this demo.','לא נשלח אישור מחוץ להדגמה.')}</small></article>; })}</div> : <EmptyPanel icon={Check} title={t('لا توجد طلبات معاينة','No viewing requests','אין בקשות לביקור')} body={t('يمكن للعملاء طلب موعد من صفحة العقار. يُمنع حجز الموعد نفسه مرتين.','Customers can request a slot from the property page. The same slot cannot be booked twice.','לקוחות יכולים לבקש מועד מדף הנכס. לא ניתן להזמין אותו מועד פעמיים.')}/>}</>}
          {section === 'applications' && <><div className="manager-section-heading"><div><span className="manager-kicker">{t('قوائم محلية مع حماية الخصوصية','LOCAL PRIVACY-SAFE LIST','רשימה מקומית ושומרת פרטיות')}</span><h2>{t('طلبات الانتظار','Waiting-list applications','בקשות ברשימת המתנה')}</h2></div><span className="manager-count">{buildingApplications.length}</span></div><div className="manager-banner"><CircleHelp size={16}/>{t('المراكز توضيحية ولا تضمن التوفر أو إبرام اتفاق. لا تُعرض بيانات الاتصال.','Positions are illustrative and do not guarantee availability or an agreement. Contact details are not shown.','המיקומים להמחשה ואינם מבטיחים זמינות או הסכם. פרטי קשר אינם מוצגים.')}</div>{buildingApplications.length ? <div className="manager-panel manager-application-list">{buildingApplications.map(application => { const property = properties.find(item => item.id === application.propertyId); const position = buildingApplications.filter(item => item.propertyId === application.propertyId).findIndex(item => item.id === application.id)+1; return <article key={application.id}><span className="application-position">{position}</span><div><strong>{property ? l(property.title) : application.propertyId}</strong><small>{application.displayName || t('مقدم طلب توضيحي','Demo applicant','מבקש הדגמה')} · {new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(application.createdAt))}</small><small>{t('المركز','Position','מיקום')} {position} · {t('توضيحي','demo','להמחשה')}</small></div><select aria-label={t('حالة الطلب','Application status','מצב הבקשה')} value={application.status} onChange={event => updateApplicationStatus(application.id, event.target.value as typeof application.status)}>{(['submitted','viewing-requested','waiting','confirmed','declined'] as const).map(status => <option key={status} value={status}>{t(status==='submitted'?'مُرسل':status==='viewing-requested'?'طلب معاينة':status==='waiting'?'بانتظار الرد':status==='confirmed'?'مقبول':'غير مقبول',status.replaceAll('-',' '),status==='submitted'?'נשלחה':status==='viewing-requested'?'בקשת ביקור':status==='waiting'?'ממתינה':status==='confirmed'?'אושרה':'נדחתה')}</option>)}</select></article>; })}</div> : <EmptyPanel icon={Users} title={t('قائمة الانتظار فارغة','Waiting list is empty','רשימת ההמתנה ריקה')} body={t('طلبات الاهتمام من صفحة العقار ستظهر هنا دون معلومات اتصال عامة.','Applications from property pages appear here without public contact details.','בקשות מדפי הנכס יופיעו כאן ללא פרטי קשר ציבוריים.')}/>}</>}
          {section === 'payments' && <EmptyPanel icon={CreditCard} title={t('دفعات الإيجار','Rental payments','תשלומי שכירות')} body={t('لا توجد سجلات دفع. هذه المساحة لا تنفذ معاملات مالية.','No payment records are available. This workspace does not process financial transactions.','אין רשומות תשלום. סביבת העבודה אינה מבצעת עסקאות כספיות.')}/>}
          {section === 'reports' && <><div className="manager-section-heading"><div><span className="manager-kicker">{t('بيانات محلية فقط','LOCAL DATA ONLY','נתונים מקומיים בלבד')}</span><h2>{t('تقارير العمارة','Building reports','דוחות בניין')}</h2></div></div><div className="manager-report-grid"><section className="manager-panel"><h3>{t('حالة الوحدات','Unit condition','מצב יחידות')}</h3>{(['available','good','attention','critical','inactive'] as UnitCondition[]).map(status => { const count = buildingUnits.filter(unit => unit.status === status).length; return <div className="manager-bar-row" key={status}><span><i className={`manager-status-dot status-${status}`}/>{localized(conditionLabels[status])}</span><div><i style={{ width: `${buildingUnits.length ? count / buildingUnits.length * 100 : 0}%` }}/></div><b>{count}</b></div>; })}<small>{t('الأعداد ناتجة عن سجل الوحدات التوضيحي.','Counts come from the illustrative unit register.','הספירות מבוססות על רשימת יחידות להמחשה.')}</small></section><section className="manager-panel"><h3>{t('ملخص المتابعة','Follow-up summary','סיכום מעקב')}</h3><div className="manager-report-total"><span>{t('بلاغات مفتوحة','Open reports','דיווחים פתוחים')}</span><strong>{openIssues.length}</strong></div><div className="manager-report-total"><span>{t('بلاغات محلولة','Resolved reports','דיווחים שנפתרו')}</span><strong>{state.maintenance.filter(issue => issue.buildingId === building.id && issue.status === 'resolved').length}</strong></div><p>{t('لا توجد بيانات دخل أو تحصيل موثقة لهذا المثال.','No verified income or collection data exists for this demo.','אין נתוני הכנסה או גבייה מאומתים בדוגמה.')}</p></section></div></>}
          {section === 'settings' && <section className="manager-panel manager-settings"><span className="manager-kicker">{t('إعداد مساحة العمل','WORKSPACE SETTINGS','הגדרות סביבת העבודה')}</span><h2>{t('تفضيلات المدير','Manager preferences','העדפות מנהל')}</h2><label>{t('العمارة الافتراضية','Default building','בניין ברירת מחדל')}<select value={buildingId} onChange={event => setBuildingId(event.target.value)}>{buildings.map(item => <option key={item.id} value={item.id}>{l(item.name)}</option>)}</select></label><div className="manager-settings-note"><Check size={16}/>{t('تغييرات الحالة والبلاغات محفوظة محلياً في المتصفح. لا تصل إلى قاعدة البيانات.','Status changes and reports are stored locally in this browser. They do not reach the database.','שינויי מצב ודיווחים נשמרים מקומית בדפדפן. הם אינם נשלחים למסד הנתונים.')}</div></section>}
        </main>
      </div>
    </div>
  </>;
}

export function BuildingModel({ units, floorCount, rotation, zoom, selectedFloor, selectedUnitId, facilities, selectedFacility, parkingAvailable, t, l, onRotation, onZoom, onFloor, onUnit, onFacility }: {
  units: ReturnType<typeof unitsForBuilding>; floorCount: number; rotation: number; zoom: number; selectedFloor: number; selectedUnitId: string;
  facilities: { id: string; names: Localized }[]; selectedFacility: string; parkingAvailable: boolean;
  t: (ar: string, en: string, he: string) => string; l: (value: Localized) => string; onRotation: (value: number) => void; onZoom: (value: number) => void; onFloor: (floor: number) => void; onUnit: (unit: ReturnType<typeof unitsForBuilding>[number]) => void;
  onFacility: (id: string) => void;
}) {
  const floors = Array.from({ length: floorCount }, (_, index) => floorCount - index);
  const floorsUnits = (floor: number) => units.filter(unit => unit.floor === floor);
  return <div className="manager-model-area">
    <div className="manager-model-legend"><span><i className="status-available"/>{t('متاح','Available','זמין')}</span><span><i className="status-good"/>{t('جيد','Good','תקין')}</span><span><i className="status-attention"/>{t('متابعة','Attention','תשומת לב')}</span><span><i className="status-critical"/>{t('حرج','Critical','קריטי')}</span><span><i className="status-inactive"/>{t('غير مسجل','Not recorded','לא מתועד')}</span></div>
    <div className="manager-model-stage" aria-label={t('نموذج ثلاثي الأبعاد تفاعلي للعمارة','Interactive three-dimensional building model','מודל תלת־ממדי אינטראקטיבי של הבניין')}>
      <div className="manager-ground"><span className="manager-ground-road"/><span className="manager-ground-garden garden-one"/><span className="manager-ground-garden garden-two"/><span className="manager-ground-scenery">{t('تنسيق توضيحي للموقع','Illustrative site landscaping','פיתוח שטח להמחשה')}</span>{parkingAvailable && <span className="manager-ground-parking">{t('مواقف · حسب المثال','Parking · per demo','חניה · לפי דוגמה')}</span>}<span className="manager-ground-entry">{t('المدخل','Entrance','כניסה')}</span></div>
      <div className="manager-facility-hotspots">{facilities.map((facility, index) => <button key={facility.id} type="button" className={`manager-facility-hotspot hotspot-${index % 4} ${selectedFacility === facility.id ? 'selected' : ''}`} onClick={() => onFacility(facility.id)} aria-pressed={selectedFacility === facility.id}>{l(facility.names)}</button>)}</div>
      <div className="manager-building-3d" style={{ transform: `rotateX(7deg) rotateY(${rotation}deg) scale(${zoom})` }}>
        <div className="manager-building-front"><div className="manager-roof"><span/>{t('السطح · عنصر نموذج','ROOF · MODEL ELEMENT','גג · רכיב במודל')}</div>{floors.map(floor => <div key={floor} className={`manager-floor ${selectedFloor === floor ? 'floor-selected' : ''}`}><button type="button" className="manager-floor-label" onClick={() => onFloor(floor)} aria-label={`${t('اختر الطابق','Select floor','בחירת קומה')} ${floor}`} aria-pressed={selectedFloor === floor}>{floor}</button><div className="manager-apartment-windows">{floorsUnits(floor).map(unit => <button key={unit.id} type="button" className={`manager-window status-${unit.status} ${selectedUnitId === unit.id ? 'window-selected' : ''}`} onClick={() => onUnit(unit)} title={`${t('شقة','Apartment','דירה')} ${unit.number} · ${l(conditionLabels[unit.status])}`} aria-label={`${t('شقة','Apartment','דירה')} ${unit.number}, ${t('الطابق','floor','קומה')} ${floor}, ${l(conditionLabels[unit.status])}`} aria-pressed={selectedUnitId === unit.id}><span>{unit.number}</span></button>)}</div></div>)}<div className="manager-entrance-floor"><DoorOpen size={13}/>{t('مدخل العمارة','Building entrance','כניסת הבניין')}</div></div>
        <div className="manager-building-side" aria-hidden="true"><div className="side-roof"/><div className="side-windows">{floors.map(floor => <span key={floor}>{floorsUnits(floor).map(unit => <i key={unit.id} className={`status-${unit.status}`}/>)}</span>)}</div></div>
      </div>
    </div>
    <div className="manager-model-controls"><label><RotateCcw size={14}/>{t('الدوران','Rotation','סיבוב')}<input type="range" min="-55" max="35" value={rotation} onChange={event => onRotation(Number(event.target.value))} aria-label={t('تدوير النموذج','Rotate model','סיבוב המודל')}/></label><div className="manager-zoom-controls"><Button variant="ghost" size="icon" aria-label={t('تصغير','Zoom out','הקטנה')} onClick={() => onZoom(Math.max(.78, Number((zoom - .08).toFixed(2))))}><Minus size={15}/></Button><span>{Math.round(zoom * 100)}%</span><Button variant="ghost" size="icon" aria-label={t('تكبير','Zoom in','הגדלה')} onClick={() => onZoom(Math.min(1.24, Number((zoom + .08).toFixed(2))))}><Plus size={15}/></Button><Button variant="outline" size="sm" onClick={() => { onRotation(-23); onZoom(1); }}><RotateCcw size={13}/>{t('إعادة العرض','Reset view','איפוס תצוגה')}</Button></div></div>
    <div className="manager-floor-selector" aria-label={t('اختيار طابق','Floor selection','בחירת קומה')}>{Array.from({ length: floorCount }, (_, index) => floorCount - index).map(floor => <button key={floor} type="button" aria-pressed={selectedFloor === floor} className={selectedFloor === floor ? 'selected' : ''} onClick={() => onFloor(floor)}>{t('طابق','Floor','קומה')} {floor}</button>)}</div>
    <div className="manager-building-legend-note">{t('النموذج تفاعلي ومبسط. الألوان تمثل حالة الوحدة في بيانات العرض التوضيحية فقط.','Interactive simplified model. Colors show demo record status only.','מודל אינטראקטיבי מפושט. הצבעים מציגים מצב ברשומות הדגמה בלבד.')}</div>
  </div>;
}

function UnitInspector({ unit, issues, t, l, onStatus }: { unit: ManagerUnit | undefined; issues: ManagerMaintenance[]; t: (ar: string, en: string, he: string) => string; l: (value: Localized) => string; onStatus: (id: string, status: UnitCondition) => void }) {
  if (!unit) return <section className="manager-panel manager-inspector"><h3>{t('تفاصيل الوحدة','Unit details','פרטי יחידה')}</h3><p>{t('اختر طابقاً أو شقة من النموذج.','Select a floor or apartment in the model.','בחרו קומה או דירה במודל.')}</p></section>;
  const unitIssues = issues.filter(issue => issue.reference === unit.id);
  return <section className="manager-panel manager-inspector"><div className="manager-panel-heading"><div><span className="manager-kicker">{t('الوحدة','UNIT','יחידה')} {unit.number}</span><h3>{t('الطابق','Floor','קומה')} {unit.floor}</h3></div><span className={`manager-status-pill status-${unit.status}`}><i/>{l(conditionLabels[unit.status])}</span></div>
    {unit.property ? <><Photo className="manager-unit-photo" src={unit.property.image} alt={l(unit.property.title)}/><Link to="/properties/$id" params={{ id: unit.property.id }} className="manager-property-link">{l(unit.property.title)}</Link></> : <div className="manager-no-photo"><Building2 size={22}/>{t('لا توجد صورة أو مواصفات مرتبطة بهذه الوحدة.','No photo or specifications are linked to this unit.','אין תמונה או מפרט המקושרים ליחידה זו.')}</div>}
    <dl className="manager-unit-facts"><div><dt>{t('المساحة','Area','שטח')}</dt><dd>{unit.property ? `${unit.property.area} m²` : '—'}</dd></div><div><dt>{t('الغرف','Rooms','חדרים')}</dt><dd>{unit.property?.rooms ?? '—'}</dd></div><div><dt>{t('الإشغال','Occupancy','תפוסה')}</dt><dd>{l(occupancyLabels[unit.occupancy])}</dd></div><div><dt>{t('الإيجار الشهري','Monthly rent','שכר דירה חודשי')}</dt><dd>{unit.property?.operation === 'rent' ? `${new Intl.NumberFormat('en-US').format(unit.property.price)} ₪` : '—'}</dd></div><div><dt>{t('الدفعات','Payments','תשלומים')}</dt><dd>{t('لا توجد سجلات','No records','אין רשומות')}</dd></div><div><dt>{t('بلاغات الصيانة','Maintenance reports','דיווחי תחזוקה')}</dt><dd>{unitIssues.length || t('لا توجد سجلات','No records','אין רשומות')}</dd></div></dl>
    {unitIssues.map(issue => <div className="manager-unit-issue" key={issue.id}><strong>{issue.title}</strong><span>{l(maintenanceLabels[issue.status])} · {l(priorityLabels[issue.priority])}</span><p>{issue.resolution || issue.description}</p></div>)}
    <label className="manager-status-editor">{t('تحديث حالة الوحدة محلياً','Update local unit status','עדכון מצב יחידה מקומי')}<select value={unit.status} onChange={event => onStatus(unit.id, event.target.value as UnitCondition)}>{(['available','good','attention','critical','inactive'] as UnitCondition[]).map(status => <option key={status} value={status}>{l(conditionLabels[status])}</option>)}</select></label>
    <p className="manager-inspector-note">{t('لا توجد أسماء سكان أو سجل دفعات في بيانات العرض.','No tenant names or payment history are included in the demo data.','נתוני ההדגמה אינם כוללים שמות דיירים או היסטוריית תשלומים.')}</p>
  </section>;
}

function FacilityInspector({ facilities, selectedId, issues, t, l, onSelect }: { facilities: { id: string; names: Localized }[]; selectedId: string; issues: ManagerMaintenance[]; t: (ar: string, en: string, he: string) => string; l: (value: Localized) => string; onSelect: (id: string) => void }) {
  const facility = facilities.find(item => item.id === selectedId);
  const related = issues.filter(issue => issue.reference === selectedId);
  return <section className="manager-panel manager-facility-panel"><div className="manager-panel-heading"><h3>{t('المرافق المشتركة','Shared facilities','מתקנים משותפים')}</h3></div><div className="manager-facility-chips">{facilities.map(item => <button key={item.id} type="button" className={selectedId === item.id ? 'selected' : ''} onClick={() => onSelect(item.id)}>{l(item.names)}</button>)}</div>{facility ? <div className="manager-facility-detail"><strong>{l(facility.names)}</strong><span>{t('الحالة: غير مسجلة في هذا المثال','Condition: not recorded in this demo','מצב: לא מתועד בדוגמה')}</span><span>{t('سجل الصيانة:','Maintenance history:','היסטוריית תחזוקה:')} {related.length || t('لا توجد سجلات','No records','אין רשומות')}</span>{related.length > 0 && related.map(issue => <small key={issue.id}>{issue.title} · {l(maintenanceLabels[issue.status])}</small>)}</div> : <p className="manager-muted">{t('اختر مرفقاً لعرض سجله.','Select a facility to inspect its record.','בחרו מתקן להצגת הרשומה שלו.')}</p>}</section>;
}

function IssueRow({ issue, t, l }: { issue: ManagerMaintenance; t: (ar: string, en: string, he: string) => string; l: (value: Localized) => string }) {
  return <article className={`manager-issue-row priority-${issue.priority}`}><span className="manager-status-dot status-attention"/><div><strong>{issue.title}</strong><small>{issue.reference} · {localizedIssueStatus(issue.status, l)} · {new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(issue.reportedAt))}</small></div><span className="manager-demo-tag">{t('محلي','LOCAL','מקומי')}</span></article>;
}

function MaintenanceCard({ issue, t, l, onUpdate }: { issue: ManagerMaintenance; t: (ar: string, en: string, he: string) => string; l: (value: Localized) => string; onUpdate: (patch: Partial<ManagerMaintenance>) => void }) {
  const formatDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(issue.reportedAt));
  return <article className={`manager-panel manager-maintenance-card priority-${issue.priority}`}><header><div><span className="manager-demo-tag">{t('سجل توضيحي محلي','LOCAL DEMO RECORD','רשומת הדגמה מקומית')}</span><h3>{issue.title}</h3></div><span className={`manager-priority priority-${issue.priority}`}>{l(priorityLabels[issue.priority])}</span></header><p>{issue.description}</p><div className="manager-maintenance-meta"><span>{t('المرجع','Reference','הפניה')}: {issue.reference}</span><span>{t('تاريخ البلاغ','Report date','תאריך דיווח')}: {formatDate}</span><span>{t('الفني','Technician','טכנאי')}: {issue.technician || t('غير محدد','Not assigned','לא הוקצה')}</span></div><label>{t('الحالة','Status','מצב')}<select value={issue.status} onChange={event => { const status = event.target.value as MaintenanceStatus; onUpdate({ status, ...(status === 'resolved' ? { resolution: issue.resolution || t('تم التحديث محلياً في العرض التوضيحي.','Marked resolved in the local demo.','סומן כנפתר בהדגמה המקומית.') } : {}) }); }}>{(['new','in-progress','waiting','resolved'] as MaintenanceStatus[]).map(status => <option key={status} value={status}>{l(maintenanceLabels[status])}</option>)}</select></label><label>{t('تفاصيل الحل','Resolution details','פרטי פתרון')}<textarea rows={2} value={issue.resolution} onChange={event => onUpdate({ resolution: event.target.value })} placeholder={t('لا يوجد تحديث بعد','No update yet','אין עדכון עדיין')}/></label></article>;
}

function EmptyPanel({ icon: Icon, title, body }: { icon: typeof Wrench; title: string; body: string }) {
  return <section className="manager-panel manager-empty-panel"><Icon size={30}/><h2>{title}</h2><p>{body}</p></section>;
}

function localizedIssueStatus(status: MaintenanceStatus, l: (value: Localized) => string) {
  return l(maintenanceLabels[status]);
}
