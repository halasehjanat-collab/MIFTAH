import { useState } from "react";
import { Building2, House, MapPin, Ruler, Layers3, ArrowLeft } from "lucide-react";
import { Link } from "@tanstack/react-router";
import BuildingDashboard from "./BuildingDashboard";
import HouseDashboard from "./HouseDashboard";
import { buildings, houses, number, type Building, type HouseAsset } from "./data";

type AssetKind = "building" | "house";
type AssetFilter = "all" | AssetKind;
type SelectedAsset =
  | { kind: "building"; data: Building }
  | { kind: "house"; data: HouseAsset };

const assets: SelectedAsset[] = [
  ...buildings.map((data) => ({ kind: "building" as const, data })),
  ...houses.map((data) => ({ kind: "house" as const, data })),
];

const filters: { id: AssetFilter; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "building", label: "العمارات" },
  { id: "house", label: "البيوت" },
];

export default function BuildingPortfolio() {
  const [filter, setFilter] = useState<AssetFilter>("all");
  const [selected, setSelected] = useState<SelectedAsset | null>(null);

  if (selected?.kind === "building") {
    return <BuildingDashboard key={selected.data.id} buildingData={selected.data} onBack={() => setSelected(null)} />;
  }
  if (selected?.kind === "house") {
    return <HouseDashboard key={selected.data.id} house={selected.data} onBack={() => setSelected(null)} />;
  }

  const visibleAssets = filter === "all" ? assets : assets.filter((asset) => asset.kind === filter);

  return (
    <div className="m-app m-portfolio" dir="rtl">
      <header className="m-portfolio-header">
        <div className="m-portfolio-brand">
          <span className="m-brand-icon"><Building2 size={26} /></span>
          <div><strong>مفتاح</strong><small>إدارة العقارات</small></div>
        </div>
        <Link className="m-portfolio-owner-link" to="/dashboard">العودة إلى لوحة المالك <ArrowLeft size={16} /></Link>
      </header>

      <main className="m-portfolio-content">
        <div className="m-portfolio-intro">
          <div>
            <span className="m-portfolio-kicker">مساحة إدارة العقار</span>
            <h1>عمارات وبيوت، في قائمة واحدة</h1>
            <p>اختر نوع العقار ثم افتح نموذجه ثلاثي الأبعاد لاستعراض الطوابق والوحدات أو التجول داخل البيت.</p>
          </div>
          <div className="m-portfolio-filter" role="group" aria-label="تصفية العقارات">
            {filters.map((item) => (
              <button key={item.id} className={filter === item.id ? "active" : ""} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="m-portfolio-grid">
          {visibleAssets.map((asset) => {
            const isBuilding = asset.kind === "building";
            const name = asset.data.name;
            const address = asset.data.address;
            const floorCount = asset.data.floors;
            const quantity = asset.kind === "building" ? asset.data.apartments.length : asset.data.rooms.length;
            return (
              <article className="m-asset-card" key={`${asset.kind}-${asset.data.id}`}>
                <div className={`m-asset-art ${isBuilding ? "is-building" : "is-house"}`}>
                  {isBuilding ? <Building2 size={36} /> : <House size={36} />}
                  <span>{isBuilding ? "عمارة" : "بيت"}</span>
                  <i className="m-asset-art-mark" />
                </div>
                <div className="m-asset-content">
                  <h2>{name}</h2>
                  <p className="m-asset-address"><MapPin size={14} />{address}</p>
                  <div className="m-asset-facts">
                    <span><Layers3 size={15} />{number(floorCount)} {isBuilding ? "طوابق" : floorCount === 1 ? "طابق" : "طوابق"}</span>
                    <span><Ruler size={15} />{number(quantity)} {isBuilding ? "شقة" : "غرفة"}</span>
                  </div>
                  <button className="m-asset-open" onClick={() => setSelected(asset)}>
                    فتح المجسم ثلاثي الأبعاد <ArrowLeft size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <p className="m-portfolio-disclosure">
          المعلومات والأرقام المعروضة للتجربة فقط، وليست بيانات عقارات موثقة أو مرتبطة بقاعدة البيانات.
        </p>
      </main>
    </div>
  );
}
