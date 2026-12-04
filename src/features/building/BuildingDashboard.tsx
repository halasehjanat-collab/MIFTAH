import { lazy, Suspense, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowRight, BarChart3, Box, CheckCircle2, ClipboardList, Cpu, CreditCard,
  Droplets, LayoutGrid, MessageSquareWarning, Minus, Plus, RotateCcw, Settings, Snowflake,
  Users, Wrench, X, Zap, Building2, Menu, type LucideIcon,
} from "lucide-react";
import {
  building, dueLabel, floorName, health, healthLabels, initialActivity, initialMaintenance,
  maintenanceLabels, number, PAYMENT_MONTH, paymentLabels, paymentSummary, statusLabels, summarize,
  type Building,
  type ActivityItem, type ApartmentStatus, type Maintenance, type MaintenanceStatus, type PaymentStatus,
} from "./data";
import type { SceneAction, SceneView } from "./BuildingScene";
const BuildingScene = lazy(() => import("./BuildingScene"));

type View = "dashboard" | "complaints" | "tasks" | "staff" | "periodic" | "payments" | "reports" | "settings";
const navigation: [View, string, LucideIcon][] = [
  ["dashboard", "لوحة التحكم", LayoutGrid],
  ["complaints", "الشكاوى", MessageSquareWarning],
  ["tasks", "المهام", ClipboardList],
  ["staff", "الموظفون", Users],
  ["periodic", "الصيانة الدورية", Wrench],
  ["payments", "المدفوعات", CreditCard],
  ["reports", "التقارير", BarChart3],
  ["settings", "الإعدادات", Settings],
];
const kindIcon: Record<Maintenance["kind"], LucideIcon> = {
  water: Droplets, elevator: Cpu, electric: Zap, periodic: Wrench, ac: Snowflake,
};
const views: [SceneView, string][] = [["iso", "3D"], ["front", "أمامي"], ["side", "جانبي"], ["back", "خلفي"]];
const staff = [
  ["خالد النعيمي", "فني كهرباء", "في مهمة"],
  ["سامر حدّاد", "فني سباكة", "متاح"],
  ["منى العلي", "مسؤولة السكان", "متاحة"],
  ["فريق المصاعد", "مقاول خارجي", "في مهمة"],
];
const periodic = [
  ["فحص المصاعد", "شهري", "١٥ ديسمبر"],
  ["تنظيف خزانات المياه", "كل ٦ أشهر", "٢٠ ديسمبر"],
  ["فحص أنظمة الحريق", "ربع سنوي", "٣ يناير"],
  ["صيانة مضخات المياه", "شهري", "٧ يناير"],
];

interface BuildingDashboardProps {
  buildingData?: Building;
  onBack?: () => void;
}

export default function BuildingDashboard({
  buildingData = building,
  onBack,
}: BuildingDashboardProps) {
  const [view, setView] = useState<View>("dashboard");
  const [menu, setMenu] = useState(false);
  const [apartments, setApartments] = useState(buildingData.apartments);
  const [requests, setRequests] = useState<Maintenance[]>(
    buildingData.id === building.id ? initialMaintenance : [],
  );
  const [activity, setActivity] = useState<ActivityItem[]>(
    buildingData.id === building.id ? initialActivity : [],
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [floor, setFloor] = useState<number | null>(null);
  const [occupancy, setOccupancy] = useState(false);
  const [camView, setCamView] = useState<SceneView>("iso");
  const [action, setAction] = useState<SceneAction>({ name: "iso", serial: 0 });
  const [ready, setReady] = useState(false);
  const data = useMemo(() => ({ ...buildingData, apartments }), [apartments, buildingData]);
  const stats = summarize(apartments);
  const paymentStats = paymentSummary(apartments);
  const paymentRows = apartments.filter((item) => item.payment);
  const apartment = apartments.find((a) => a.id === selected);
  const open = requests.filter((r) => r.status !== "resolved");
  const returnButton = onBack && (
    <button className="m-return-btn" onClick={onBack}><ArrowRight size={16} /> العودة لقائمة العقارات</button>
  );
  const log = (text: string, tone: ActivityItem["tone"]) =>
    setActivity((rows) => [{ id: crypto.randomUUID(), text, time: "الآن", tone }, ...rows].slice(0, 8));
  const command = (name: SceneAction["name"]) => {
    if (name !== "in" && name !== "out") setCamView(name === "reset" ? "iso" : name);
    if (name === "reset") { setFloor(null); setSelected(null); }
    setAction((a) => ({ name, serial: a.serial + 1 }));
  };
  const select = (id: string) => {
    const a = apartments.find((x) => x.id === id);
    setSelected(a ? id : null);
    if (a) setFloor(a.floor);
  };
  const setStatus = (id: string, status: ApartmentStatus) => {
    const a = apartments.find((x) => x.id === id);
    setApartments((rows) => rows.map((r) => (r.id === id ? { ...r, status } : r)));
    if (a) log(`تم تحديث حالة الشقة ${number(Number(a.number))} إلى «${statusLabels[status]}»`, health(status));
  };
  const setRequest = (id: string, status: MaintenanceStatus) => {
    const r = requests.find((x) => x.id === id);
    setRequests((rows) => rows.map((x) => (x.id === id ? { ...x, status } : x)));
    if (r) log(status === "resolved" ? `تم إغلاق طلب صيانة – ${r.title}` : `«${r.title}»: ${maintenanceLabels[status]}`, status === "resolved" ? "healthy" : r.priority);
  };
  const setPaymentStatus = (id: string, status: PaymentStatus) => {
    const apartment = apartments.find((item) => item.id === id && item.payment);
    if (!apartment?.payment) return;
    setApartments((rows) => rows.map((item) => {
      if (item.id !== id || !item.payment) return item;
      const payment = { ...item.payment, status };
      if (status === "paid") payment.paidOn = new Date().getDate();
      else delete payment.paidOn;
      return { ...item, payment };
    }));
    const tone: ActivityItem["tone"] = status === "paid" ? "healthy" : status === "overdue" ? "critical" : "warning";
    log(`تم تحديث دفعة الشقة ${number(Number(apartment.number))} إلى «${paymentLabels[status]}»`, tone);
  };
  const addRequest = (target: string) => {
    const a = apartments.find((x) => x.id === target);
    setRequests((rows) => [{ id: crypto.randomUUID(), target, title: "طلب صيانة جديد", kind: "periodic", priority: "warning", status: "new", date: "الآن" }, ...rows]);
    if (a) log(`تم تسجيل صيانة جديدة – الشقة ${number(Number(a.number))}`, "warning");
  };
  const targetLabel = (target: string) => {
    if (target.startsWith("floor-")) return floorName(Number(target.slice(6)));
    const apartment = apartments.find((item) => item.id === target);
    return apartment
      ? `${floorName(apartment.floor)} – شقة ${number(Number(apartment.number))}`
      : target;
  };

  const sidebar = (
    <aside className={`m-sidebar ${menu ? "is-open" : ""}`}>
      <div className="m-brand">
        <span className="m-brand-icon"><Building2 size={26} /></span>
        <div><strong>مفتاح</strong><small>إدارة العقارات</small></div>
        {onBack && <button className="m-back-btn" aria-label="العودة لقائمة العقارات" onClick={onBack}><ArrowRight size={18} /></button>}
        <button className="m-menu-btn" aria-label="القائمة" onClick={() => setMenu((m) => !m)}><Menu size={20} /></button>
      </div>
      <nav>
        {navigation.map(([id, label, Icon]) => (
          <button key={id} className={view === id ? "active" : ""} onClick={() => { setView(id); setMenu(false); }}>
            <Icon size={18} /><span>{label}</span>
            {id === "complaints" && open.length > 0 && <em>{number(open.length)}</em>}
          </button>
        ))}
      </nav>
      <div className="m-profile">
        <span className="m-avatar">ر<i /></span>
        <div><strong>رقية الحلاسة</strong><small>مديرة العقار</small></div>
      </div>
    </aside>
  );

  const issues = (
    <section className="m-card">
      <h3>الأعطال الحالية <small>{number(open.length)} مفتوحة</small></h3>
      <div className="m-issues">
        {requests.map((r) => {
          const Icon = kindIcon[r.kind];
          const tone = r.status === "resolved" ? "healthy" : r.priority;
          return (
            <div key={r.id} className={`m-issue tone-${tone}`}>
              <span className="m-issue-icon"><Icon size={17} /></span>
              <button className="m-issue-copy" onClick={() => r.target.startsWith("apt") ? select(r.target) : setFloor(Number(r.target.slice(6)))}>
                <strong>{r.title}</strong><small>{targetLabel(r.target)}</small>
              </button>
              <div className="m-issue-side">
                <span className={`m-pill tone-${tone}`}>{r.status === "resolved" ? "تم الحل" : healthLabels[r.priority]}</span>
                <select aria-label={`حالة ${r.title}`} value={r.status} onChange={(e) => setRequest(r.id, e.target.value as MaintenanceStatus)}>
                  {Object.entries(maintenanceLabels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  const panel = (
    <aside className="m-panel">
      {apartment && (
        <section className="m-card m-apartment">
          <h3>الشقة {number(Number(apartment.number))}
            <button aria-label="إغلاق" onClick={() => setSelected(null)}><X size={16} /></button>
          </h3>
          <span className={`m-pill tone-${health(apartment.status)}`}>{healthLabels[health(apartment.status)]}</span>
          <dl>
            <div><dt>الطابق</dt><dd>{floorName(apartment.floor)}</dd></div>
            <div><dt>المساحة</dt><dd>{number(apartment.area)} م²</dd></div>
            <div><dt>الغرف</dt><dd>{number(apartment.rooms)}</dd></div>
            <div><dt>الإشغال</dt><dd>{apartment.tenant ? `مشغولة – ${apartment.tenant}` : "شاغرة"}</dd></div>
            <div><dt>الإيجار</dt><dd>{apartment.tenant ? `مؤجرة · ${number(apartment.rent)} د.أ` : `متاحة · ${number(apartment.rent)} د.أ`}</dd></div>
            <div><dt>الصيانة</dt><dd>{statusLabels[apartment.status]}</dd></div>
          </dl>
          <label className="m-field">تغيير حالة الصيانة
            <select value={apartment.status} onChange={(e) => setStatus(apartment.id, e.target.value as ApartmentStatus)}>
              {Object.entries(statusLabels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <div className="m-apt-issues">
            {requests.filter((r) => r.target === apartment.id).map((r) => (
              <span key={r.id}>{r.title} · {maintenanceLabels[r.status]}</span>
            ))}
            {!requests.some((r) => r.target === apartment.id) && <span>لا توجد أعطال مسجّلة</span>}
          </div>
          <button className="m-primary-btn" onClick={() => addRequest(apartment.id)}><Plus size={15} /> تسجيل طلب صيانة</button>
        </section>
      )}
      <section className="m-card">
        <h3>ملخص الحالة</h3>
        <div className="m-summary">
          <div className="tone-healthy"><b>{number(stats.healthy)}</b><span><CheckCircle2 size={14} /> سليمة</span></div>
          <div className="tone-warning"><b>{number(stats.warning)}</b><span><AlertTriangle size={14} /> تنبيه</span></div>
          <div className="tone-critical"><b>{number(stats.critical)}</b><span><Zap size={14} /> عطل حرج</span></div>
        </div>
      </section>
      {issues}
      <section className="m-card">
        <h3>النشاط الأخير</h3>
        <ul className="m-activity">
          {activity.slice(0, 5).map((a) => (
            <li key={a.id}><i className={`tone-${a.tone}`} /><div><strong>{a.text}</strong><small>{a.time}</small></div></li>
          ))}
        </ul>
      </section>
    </aside>
  );

  const viewer = (
    <main className="m-viewer">
      <header className="m-viewer-head">
        <h2><Activity size={20} /> حالة المبنى <small>{buildingData.name} · {number(stats.total)} وحدة</small></h2>
        <div className="m-viewer-actions">
          {returnButton}
          <label className="m-toggle"><input type="checkbox" checked={occupancy} onChange={(e) => setOccupancy(e.target.checked)} /> إظهار المؤجّرة بالأزرق</label>
        </div>
      </header>
      <div className="m-stage" data-scene-ready={ready ? "" : undefined}>
        <Suspense fallback={<div className="scene-fallback">جارٍ تجهيز المبنى…</div>}>
          <BuildingScene building={data} floor={floor} selected={selected} occupancy={occupancy} action={action} onSelect={select} onFloor={setFloor} onReady={() => setReady(true)} />
        </Suspense>
        <div className="m-legend">
          {(["healthy", "warning", "critical"] as const).map((h) => (
            <div key={h}><i className={`tone-${h}`} /><div><strong>{healthLabels[h]}</strong><small>{h === "healthy" ? "كل شيء طبيعي" : h === "warning" ? "يحتاج متابعة" : "تدخّل فوري مطلوب"}</small></div></div>
          ))}
          {occupancy && <div><i className="tone-occupied" /><div><strong>مؤجّرة</strong><small>وحدة مشغولة</small></div></div>}
        </div>
        <div className="m-floors" aria-label="اختيار الطابق">
          {Array.from({ length: buildingData.floors }, (_, i) => buildingData.floors - i).map((f) => (
            <button key={f} className={floor === f ? "active" : ""} onClick={() => { setFloor(floor === f ? null : f); setSelected(null); }}>{number(f)}</button>
          ))}
          <button className={floor === null ? "active" : ""} onClick={() => { setFloor(null); setSelected(null); }}>الكل</button>
        </div>
        {apartment && <div className="m-tag">الشقة {number(Number(apartment.number))} · {floorName(apartment.floor)} · {statusLabels[apartment.status]}</div>}
      </div>
      <footer className="m-controls">
        <div>
          {views.map(([id, label]) => (
            <button key={id} className={camView === id ? "active" : ""} onClick={() => command(id)}><Box size={15} />{label}</button>
          ))}
        </div>
        <div>
          <button aria-label="تكبير" onClick={() => command("in")}><Plus size={16} /></button>
          <button aria-label="تصغير" onClick={() => command("out")}><Minus size={16} /></button>
          <button aria-label="إعادة ضبط العرض" onClick={() => command("reset")}><RotateCcw size={16} /></button>
        </div>
      </footer>
      <p className="m-payment-disclosure">بيانات العرض للتجربة فقط، ولا تُحفظ كتسجيلات فعلية.</p>
    </main>
  );

  const page = (title: string, rows: string[][], head: string[]) => (
    <main className="m-viewer m-page">
      <header className="m-viewer-head"><h2>{title}</h2>{returnButton}</header>
      <div className="m-table">
        <div className="m-row m-row-head">{head.map((h) => <span key={h}>{h}</span>)}</div>
        {rows.map((r, i) => <div className="m-row" key={i}>{r.map((c, j) => <span key={j}>{c}</span>)}</div>)}
      </div>
    </main>
  );
  const paymentsPage = (
    <main className="m-viewer m-page m-payments-page">
      <header className="m-viewer-head">
        <h2><CreditCard size={20} /> سجل المدفوعات <small>{buildingData.name} · {PAYMENT_MONTH}</small></h2>
        {returnButton}
      </header>
      <section className="m-payment-summary">
        <article className="is-paid"><span>تم الدفع</span><strong>{number(paymentStats.paid)} شقة</strong><small>{number(paymentStats.collected)} د.أ محصّلة</small></article>
        <article className="is-due"><span>بانتظار الدفع</span><strong>{number(paymentStats.due)} شقة</strong><small>دفعات مستحقة قريباً</small></article>
        <article className="is-overdue"><span>دفعات متأخرة</span><strong>{number(paymentStats.overdue)} شقة</strong><small>{number(paymentStats.outstanding)} د.أ غير محصّلة</small></article>
      </section>
      <div className="m-payment-table-wrap">
        <div className="m-payment-table">
          <div className="m-payment-row m-payment-head">
            <span>الشقة</span><span>المستأجر</span><span>الإيجار الشهري</span><span>الاستحقاق</span><span>الحالة الحالية</span><span>تحديث الحالة</span>
          </div>
          {paymentRows.map((item) => {
            const payment = item.payment!;
            return (
              <div className="m-payment-row" key={item.id}>
                <strong>شقة {number(Number(item.number))}</strong>
                <span>{item.tenant ?? "—"}</span>
                <span>{number(item.rent)} د.أ</span>
                <span>{dueLabel(payment.dueDay)}{payment.paidOn && <small>دُفعت يوم {number(payment.paidOn)}</small>}</span>
                <span className={`m-payment-status status-${payment.status}`}>{paymentLabels[payment.status]}</span>
                <select aria-label={`تحديث دفعة الشقة ${number(Number(item.number))}`} value={payment.status} onChange={(event) => setPaymentStatus(item.id, event.target.value as PaymentStatus)}>
                  {Object.entries(paymentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
            );
          })}
          {paymentRows.length === 0 && <p className="m-payment-empty">لا توجد دفعات مسجلة لهذا العقار.</p>}
        </div>
      </div>
      <p className="m-payment-disclosure">تغيير الحالة هنا للتجربة فقط؛ لا تُحفظ الدفعات في حساب فعلي.</p>
    </main>
  );
  const content = (() => {
    switch (view) {
      case "dashboard": return viewer;
      case "complaints": return <main className="m-viewer m-page"><header className="m-viewer-head"><h2>الشكاوى</h2>{returnButton}</header>{issues}</main>;
      case "tasks": return page("المهام", requests.filter((r) => r.status !== "resolved").map((r) => [r.title, targetLabel(r.target), r.technician ?? "غير معيّن", maintenanceLabels[r.status]]), ["المهمة", "الموقع", "المسؤول", "الحالة"]);
      case "staff": return page("الموظفون", staff, ["الاسم", "الدور", "الحالة"]);
      case "periodic": return page("الصيانة الدورية", periodic, ["البند", "التكرار", "الموعد القادم"]);
      case "payments": return paymentsPage;
      case "reports": return page("التقارير", [["الوحدات السليمة", number(stats.healthy)], ["الوحدات المؤجّرة", number(stats.occupied)], ["طلبات مفتوحة", number(open.length)], ["طلبات مغلقة", number(requests.length - open.length)]], ["المؤشر", "القيمة"]);
      case "settings": return page("الإعدادات", [["اسم المبنى", buildingData.name], ["العنوان", buildingData.address], ["عدد الطوابق", number(buildingData.floors)], ["ملاحظة", "الأرقام هنا للتجربة وليست سجلات فعلية"]], ["الإعداد", "القيمة"]);
    }
  })();

  return (
    <div className="m-app" dir="rtl">
      {sidebar}
      {content}
      {panel}
    </div>
  );
}
