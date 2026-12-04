import { useState } from "react";
import { ArrowRight, Bath, BedDouble, Building2, House, MapPin, RotateCcw, Ruler } from "lucide-react";
import { number, type HouseAsset, type HouseRoom } from "./data";
import HouseScene from "./HouseScene";

interface HouseDashboardProps {
  house: HouseAsset;
  onBack: () => void;
}

export default function HouseDashboard({ house, onBack }: HouseDashboardProps) {
  const [interior, setInterior] = useState(false);
  const [floor, setFloor] = useState<number | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<HouseRoom | null>(null);
  const rooms = house.rooms.filter((room) => floor === null || room.floor === floor);

  const resetView = () => {
    setFloor(null);
    setSelectedRoom(null);
    setInterior(false);
  };

  return (
    <div className="m-app m-house-app" dir="rtl">
      <aside className="m-sidebar">
        <div className="m-brand">
          <span className="m-brand-icon"><House size={25} /></span>
          <div><strong>مفتاح</strong><small>إدارة البيوت</small></div>
          <button className="m-back-btn" aria-label="العودة لقائمة العقارات" onClick={onBack}><ArrowRight size={18} /></button>
        </div>
        <nav>
          <button className={!interior ? "active" : ""} onClick={() => setInterior(false)}><Building2 size={18} /><span>الواجهة الخارجية</span></button>
          <button className={interior ? "active" : ""} onClick={() => setInterior(true)}><House size={18} /><span>الجولة الداخلية</span></button>
        </nav>
        <div className="m-profile">
          <span className="m-avatar">م</span>
          <div><strong>ملف البيت</strong><small>إدارة العقار</small></div>
        </div>
      </aside>

      <main className="m-viewer m-house-viewer">
        <header className="m-viewer-head">
          <div>
            <h2>{house.name} <small>{house.address}</small></h2>
          </div>
          <button className="m-house-back" onClick={onBack}><ArrowRight size={16} /> العودة للصفحة السابقة</button>
        </header>
        <div className="m-house-facts">
          <div><Ruler size={17} /><strong>{number(house.area)} م²</strong><span>المساحة</span></div>
          <div><BedDouble size={17} /><strong>{number(house.bedrooms)}</strong><span>غرف النوم</span></div>
          <div><Bath size={17} /><strong>{number(house.bathrooms)}</strong><span>الحمّامات</span></div>
          <div><Building2 size={17} /><strong>{number(house.floors)}</strong><span>الطوابق</span></div>
        </div>
        <div className="m-stage m-house-stage">
          <HouseScene
            house={house}
            floor={floor}
            interior={interior}
            selectedRoom={selectedRoom?.id ?? null}
            onSelectRoom={setSelectedRoom}
          />
          <div className="m-house-mode">{interior ? "الجولة الداخلية" : "الواجهة الخارجية"}</div>
          {interior && (
            <div className="m-floors m-house-floors" aria-label="اختيار الطابق">
              {Array.from({ length: house.floors }, (_, index) => index).map((level) => (
                <button key={level} className={floor === level ? "active" : ""} onClick={() => { setFloor(floor === level ? null : level); setSelectedRoom(null); }}>
                  {level === 0 ? "الأرضي" : number(level + 1)}
                </button>
              ))}
              <button className={floor === null ? "active" : ""} onClick={() => { setFloor(null); setSelectedRoom(null); }}>الكل</button>
            </div>
          )}
        </div>
        <footer className="m-house-controls">
          <button className={interior ? "active" : ""} onClick={() => { setInterior((value) => !value); setSelectedRoom(null); }}>
            {interior ? "عرض الواجهة" : "استكشف الداخل"}
          </button>
          <button aria-label="إعادة ضبط العرض" onClick={resetView}><RotateCcw size={16} /> إعادة العرض</button>
          <span><MapPin size={14} /> اسحب لتدوير المشهد واستخدم عجلة الفأرة للتقريب</span>
        </footer>
      </main>

      <aside className="m-panel m-house-panel">
        <section className="m-card">
          <h3>تفاصيل البيت</h3>
          <dl>
            <div><dt>الموقع</dt><dd>{house.address}</dd></div>
            <div><dt>الحديقة</dt><dd>{house.garden ? "متوفرة" : "غير متوفرة"}</dd></div>
            <div><dt>الغرف</dt><dd>{number(house.rooms.length)}</dd></div>
          </dl>
        </section>
        <section className="m-card m-house-room-list">
          <h3>الغرف <small>{number(rooms.length)}</small></h3>
          {rooms.map((room) => (
            <button key={room.id} className={selectedRoom?.id === room.id ? "active" : ""} onClick={() => { setInterior(true); setSelectedRoom(room); setFloor(room.floor); }}>
              <span>{room.name}<small>{room.floor === 0 ? "الطابق الأرضي" : `الطابق ${number(room.floor + 1)}`}</small></span>
              <strong>{number(room.area)} م²</strong>
            </button>
          ))}
          {selectedRoom && <p className="m-house-selected">تم اختيار: {selectedRoom.name}</p>}
        </section>
        <section className="m-card">
          <h3>ملاحظة حول البيانات</h3>
          <p className="m-house-disclosure">المعلومات المعروضة للتجربة فقط، ولا تمثل وصفاً موثقاً لعقار حقيقي.</p>
        </section>
      </aside>
    </div>
  );
}
