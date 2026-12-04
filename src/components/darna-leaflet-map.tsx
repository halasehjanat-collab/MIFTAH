import { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import type { Map as LeafletMap, LayerGroup, LatLngBounds } from 'leaflet';
import { MapPin, Map as MapIcon, Store, BusFront, ZoomIn, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDarna } from './darna-context';
import { properties, neighborhoods, neighborhoodMapPoints, type Property } from '@/lib/darna-data';
import { categoriesFor, loadPlaces, MIN_PLACES_ZOOM, placesIn, PLACE_CATEGORIES, placeIconHtml, placeName, type MapMode, type Place, type PlaceCategory } from '@/lib/darna-places';

type LeafletNeighborhoodMapProps = {
  data?: Property[];
  selected: string;
  onSelect: (id: string) => void;
  focus?: { center: { lat: number; lng: number }; label: string } | undefined;
};
type PlacesStatus = 'idle' | 'zoom' | 'loading' | 'ready' | 'error';

/** Zoom used when the map focuses on one listing: close enough to show nearby services and stops. */
const FOCUS_ZOOM = 17;
const escapeHtml =(value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

export function LeafletNeighborhoodMap({ data = properties, selected, onSelect, focus }: LeafletNeighborhoodMapProps) {
  const { l, money, t, lang } = useDarna();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const placesLayerRef = useRef<LayerGroup | null>(null);
  const loadedRef = useRef<{ mode: MapMode; bounds: LatLngBounds } | null>(null);
  const requestRef = useRef(0);
  const [tilesAvailable, setTilesAvailable] = useState<boolean | null>(null);
  const [mode, setMode] = useState<MapMode>('normal');
  const [placesStatus, setPlacesStatus] = useState<PlacesStatus>('idle');
  const [counts, setCounts] = useState<Partial<Record<PlaceCategory, number>>>({});
  const drawnRef = useRef<Place[]>([]);
  const modeRef = useRef(mode);
  const langRef = useRef(lang);
  modeRef.current = mode;
  langRef.current = lang;
  const dataKey = useMemo(() => data.map(property => property.id).join('|'), [data]);
  const focusLat = focus?.center.lat;
  const focusLng = focus?.center.lng;
  const focusLabel = focus?.label;

  function drawPlaces(places: Place[]) {
    const L = leafletRef.current;
    const layer = placesLayerRef.current;
    if (!L || !layer) return;
    layer.clearLayers();
    drawnRef.current = places;
    for (const place of places) {
      const [ar, en, he] = PLACE_CATEGORIES[place.category].label;
      const typeLabel = langRef.current === 'ar' ? ar : langRef.current === 'he' ? he : en;
      const name = placeName(place, langRef.current);
      const icon = L.divIcon({ className: 'darna-place-icon', html: placeIconHtml(place.category), iconSize: [20, 20], iconAnchor: [10, 10] });
      L.marker([place.lat, place.lng], { icon, keyboard: false, title: name || typeLabel })
        .bindTooltip(`${name ? `<strong>${escapeHtml(name)}</strong><br>` : ''}${escapeHtml(typeLabel)}`, { direction: 'top', offset: [0, -9] })
        .addTo(layer);
    }
    countVisible();
  }

  /** Counts only the places inside the visible map (markers are also drawn in a margin around it). */
  function countVisible() {
    const map = mapRef.current;
    if (!map) return;
    const view = map.getBounds();
    const next: Partial<Record<PlaceCategory, number>> = {};
    for (const place of drawnRef.current) if (view.contains([place.lat, place.lng])) next[place.category] = (next[place.category] ?? 0) + 1;
    setCounts(next);
  }

  /** Loads services or transport for the visible area (with a margin), reusing what is already on the map when possible. */
  function refreshPlaces() {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L || !placesLayerRef.current) return;
    const current = modeRef.current;
    if (current === 'normal') {
      requestRef.current++;
      placesLayerRef.current.clearLayers();
      loadedRef.current = null;
      drawnRef.current = [];
      setCounts({});
      setPlacesStatus('idle');
      return;
    }
    if (map.getZoom() < MIN_PLACES_ZOOM) {
      requestRef.current++;
      placesLayerRef.current.clearLayers();
      loadedRef.current = null;
      drawnRef.current = [];
      setCounts({});
      setPlacesStatus('zoom');
      return;
    }
    const view = map.getBounds();
    if (loadedRef.current?.mode === current && loadedRef.current.bounds.contains(view)) { countVisible(); return; }
    const area = view.pad(0.3);
    const request = ++requestRef.current;
    setPlacesStatus('loading');
    loadPlaces()
      .then(all => {
        if (request !== requestRef.current || modeRef.current !== current) return;
        loadedRef.current = { mode: current, bounds: area };
        drawPlaces(placesIn(all, current, { south: area.getSouth(), west: area.getWest(), north: area.getNorth(), east: area.getEast() }));
        setPlacesStatus('ready');
      })
      .catch(() => { if (request === requestRef.current) setPlacesStatus('error'); });
  }
  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | null = null;
    let tileErrors = 0;
    let gotTile = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    let moveTimer: ReturnType<typeof setTimeout> | undefined;
    setTilesAvailable(null);

    void import('leaflet').then(L => {
      if (disposed || !container.current) return;
      leafletRef.current = L;
      const points = data.map(property => {
        const neighborhood = neighborhoods.find(item => item.id === property.neighborhood);
        return neighborhood?.center;
      }).filter((point): point is { lat: number; lng: number } => !!point);
      const center = points[0] ?? (focusLat !== undefined && focusLng !== undefined ? { lat: focusLat, lng: focusLng } : { lat: 31.795, lng: 35.235 });
      map = L.map(container.current, { scrollWheelZoom: false, zoomControl: true, minZoom: 10, maxZoom: 18 }).setView([center.lat, center.lng], data.length === 1 ? FOCUS_ZOOM : 12);
      mapRef.current = map;
      const layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);
      layer.on('tileload', () => { gotTile = true; if (!disposed) setTilesAvailable(true); });
      layer.on('tileerror', () => { tileErrors++; if (tileErrors >= 3 && !gotTile && !disposed) setTilesAvailable(false); });
      fallbackTimer = setTimeout(() => { if (!gotTile && !disposed) setTilesAvailable(false); }, 7000);
      placesLayerRef.current = L.layerGroup().addTo(map);
      loadedRef.current = null;

      if (focusLat !== undefined && focusLng !== undefined && focusLabel && data.length === 0) {
        L.circleMarker([focusLat, focusLng], { radius: 8, color: '#0f766e', fillColor: '#34d399', fillOpacity: 0.9, weight: 2 })
          .addTo(map).bindTooltip(`${focusLabel} · approximate neighborhood center`);
      }

      data.forEach((property, index) => {
        const neighborhood = neighborhoods.find(item => item.id === property.neighborhood);
        if (!neighborhood) return;
        const icon = L.divIcon({
          className: 'darna-leaflet-icon',
          html: `<span class="darna-leaflet-price" style="--marker-fan:${(index % 5 - 2) * 16}px">${money(property.price)}</span>`,
          iconSize: [112, 38],
          iconAnchor: [56, 19],
        });
        L.marker([neighborhood.center.lat, neighborhood.center.lng], { icon, title: `${l(property.title)} · ${t('منطقة تقريبية','Approximate area','אזור משוער')}`, zIndexOffset: 1000 })
          .addTo(map!)
          .on('click', () => {
            onSelect(property.id);
            // Clicking a listing focuses the map on its (approximate, neighbourhood-level) place.
            map?.flyTo([neighborhood.center.lat, neighborhood.center.lng], Math.max(map.getZoom(), FOCUS_ZOOM), { duration: 0.6 });
          });
      });
      if (points.length > 1) {
        const bounds = L.latLngBounds(points.map(point => [point.lat, point.lng] as [number, number]));
        map.fitBounds(bounds.pad(0.18), { maxZoom: 13 });
      }
      map.on('moveend', () => { clearTimeout(moveTimer); moveTimer = setTimeout(refreshPlaces, 450); });
      requestAnimationFrame(() => { map?.invalidateSize(); refreshPlaces(); });
    }).catch(() => { if (!disposed) setTilesAvailable(false); });

    return () => {
      disposed = true;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      clearTimeout(moveTimer);
      requestRef.current++;
      map?.remove();
      mapRef.current = null;
      placesLayerRef.current = null;
    };
  }, [dataKey, focusLat, focusLng, focusLabel]);

  useEffect(() => { refreshPlaces(); }, [mode]);

  useEffect(() => {
    if (!selected || !mapRef.current) return;
    const property = data.find(item => item.id === selected);
    const neighborhood = property && neighborhoods.find(item => item.id === property.neighborhood);
    if (neighborhood) mapRef.current.panTo([neighborhood.center.lat, neighborhood.center.lng], { animate: true });
  }, [selected, dataKey]);

  const modes: { value: MapMode; label: string; Icon: typeof MapIcon }[] = [
    { value: 'normal', label: t('الخريطة','Map','מפה'), Icon: MapIcon },
    { value: 'services', label: t('الخدمات','Services','שירותים'), Icon: Store },
    { value: 'transport', label: t('المواصلات','Transport','תחבורה'), Icon: BusFront },
  ];
  const label = (category: PlaceCategory) => { const [ar, en, he] = PLACE_CATEGORIES[category].label; return t(ar, en, he); };

  return <div className="leaflet-map-shell">
    <div ref={container} className="leaflet-map-canvas" aria-label={t('خريطة تفاعلية للأحياء','Interactive neighborhood map','מפת שכונות אינטראקטיבית')} />
    {tilesAvailable !== false && <div className="map-mode-switch" role="radiogroup" aria-label={t('طبقة الخريطة','Map layer','שכבת מפה')}>
      {modes.map(({ value, label: text, Icon }) => <button key={value} type="button" role="radio" aria-checked={mode === value} className={mode === value ? 'active' : ''} onClick={() => setMode(value)} title={text} aria-label={text}><Icon aria-hidden="true"/><span className="map-mode-label">{text}</span></button>)}
    </div>}
    {tilesAvailable === false && <div className="leaflet-map-fallback"><h3>{t('تعذّر تحميل خرائط OpenStreetMap','OpenStreetMap tiles could not be loaded','לא ניתן לטעון אריחי OpenStreetMap')}</h3><p>{t('علامات الأحياء تقريبية وليست مواقع العقارات.','Neighborhood markers are approximate, not property locations.','סמני השכונות משוערים ואינם מיקומי נכסים.')}</p><div className="map-board" role="group" aria-label={t('مخطط أحياء توضيحي','Illustrative neighborhood sketch','תרשים שכונות להמחשה')}><span className="map-road map-road-one"/><span className="map-road map-road-two"/><span className="map-road map-road-three"/>{data.map(property=>{const point=neighborhoodMapPoints[property.neighborhood]||{x:50,y:50};return <Button key={property.id} type="button" variant="outline" className={`map-marker-pin ${selected===property.id?'selected':''}`} style={{left:`${point.x}%`,top:`${point.y}%`}} aria-pressed={selected===property.id} aria-label={l(property.title)} onClick={()=>onSelect(property.id)}><MapPin size={14}/><span>{money(property.price)}</span></Button>;})}{neighborhoods.map(item=>{const point=neighborhoodMapPoints[item.id]||{x:50,y:50};return <span className="map-neighborhood-label" key={item.id} style={{left:`${point.x}%`,top:`${point.y+9}%`}}>{l(item.name)}</span>;})}</div></div>}
    {mode !== 'normal' && tilesAvailable !== false && <div className="map-places-panel" aria-live="polite">
      <div className="map-places-legend">{categoriesFor(mode).map(category => <span key={category}><i style={{ background: PLACE_CATEGORIES[category].color }}/>{label(category)}{placesStatus === 'ready' && <b>{counts[category] ?? 0}</b>}</span>)}</div>
      {placesStatus === 'zoom' && <p>{mode === 'services' ? t('قرّب الخريطة لعرض الخدمات القريبة.','Zoom in to see nearby services.','התקרבו כדי לראות שירותים בסביבה.') : t('قرّب الخريطة لعرض المحطات ومواقف الباصات القريبة.','Zoom in to see nearby stations and bus stops.','התקרבו כדי לראות תחנות ותחנות אוטובוס בסביבה.')} <Button size="sm" variant="outline" onClick={() => mapRef.current?.setZoom(MIN_PLACES_ZOOM)}><ZoomIn/>{t('تقريب','Zoom in','התקרבות')}</Button></p>}
      {placesStatus === 'loading' && <p>{t('جاري التحميل...','Loading...','טוען...')}</p>}
      {placesStatus === 'error' && <p>{t('تعذّر تحميل البيانات.','Could not load this data.','טעינת הנתונים נכשלה.')} <Button size="sm" variant="outline" onClick={() => { loadedRef.current = null; refreshPlaces(); }}><RotateCw/>{t('إعادة المحاولة','Try again','נסו שוב')}</Button></p>}
      {placesStatus === 'ready' && Object.keys(counts).length === 0 && <p>{mode === 'services' ? t('لا توجد خدمات في الجزء الظاهر من الخريطة. صغّر الخريطة أو حرّكها.','No services in the visible part of the map. Zoom out or move the map.','אין שירותים בחלק הנראה של המפה. התרחקו או הזיזו את המפה.') : t('لا توجد محطات أو مواقف باص في الجزء الظاهر من الخريطة. صغّر الخريطة أو حرّكها.','No stations or bus stops in the visible part of the map. Zoom out or move the map.','אין תחנות בחלק הנראה של המפה. התרחקו או הזיזו את המפה.')}</p>}
    </div>}
    <p className="map-tiles-credit">{mode === 'normal'
      ? t('خريطة أساس من OpenStreetMap · علامات العقارات على مستوى الحي تقريبية فقط','OpenStreetMap base map · property markers show approximate neighborhood areas only','מפת רקע של OpenStreetMap · סמני נכסים מציגים אזורי שכונה משוערים בלבד')
      : t('بيانات الخدمات والمواصلات من OpenStreetMap وقد تكون غير مكتملة · علامات العقارات تقريبية','Services and transport data from OpenStreetMap, may be incomplete · property markers are approximate','נתוני שירותים ותחבורה מ-OpenStreetMap, ייתכן שאינם מלאים · סמני הנכסים משוערים')}</p>
  </div>;
}
