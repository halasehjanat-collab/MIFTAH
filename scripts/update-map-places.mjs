// Downloads services and public-transport points for Jerusalem from OpenStreetMap
// (Overpass API) and saves a compact snapshot the map loads from the site itself.
// Run: node scripts/update-map-places.mjs
// Data © OpenStreetMap contributors, ODbL. The map shows this attribution.
import { writeFile, mkdir } from 'node:fs/promises';
// Node 23+ runs this TypeScript module directly, so the site and the script share one category list.
import { encodeSnapshot, parsePlaces } from '../src/lib/darna-places.ts';

const BOX = '(31.70,35.13,31.90,35.30)'; // Covers every MIFTAH neighbourhood, Sur Baher to Kafr Aqab.
const SERVERS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const QUERIES = {
  transport: `node["highway"="bus_stop"]${BOX};node["public_transport"="platform"]["bus"="yes"]${BOX};node["railway"~"^(station|halt|tram_stop)$"]${BOX};`,
  services: `nwr["amenity"~"^(school|kindergarten|university|college|hospital|clinic|doctors|pharmacy|bank|post_office)$"]${BOX};nwr["shop"="supermarket"]${BOX};nwr["healthcare"="pharmacy"]${BOX};`,
};
const OUT = new URL('../public/map-places/jerusalem.json', import.meta.url);

async function query(body) {
  for (const server of SERVERS) {
    try {
      const response = await fetch(server, {
        method: 'POST',
        headers: { 'User-Agent': 'miftah-map-snapshot/1.0 (+https://github.com/halasehjanat-collab/MIFTAH)' },
        body: new URLSearchParams({ data: `[out:json][timeout:120];(${body});out center tags;` }),
        signal: AbortSignal.timeout(150_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = await response.json();
      if (!Array.isArray(json.elements)) throw new Error('no elements');
      console.log(`  ${server}: ${json.elements.length} elements`);
      return json.elements;
    } catch (error) {
      console.warn(`  ${server} failed: ${error.message}`);
    }
  }
  throw new Error('All Overpass servers failed; try again later.');
}

const elements = [];
for (const [name, body] of Object.entries(QUERIES)) {
  console.log(`Fetching ${name}...`);
  elements.push(...await query(body));
}
const places = parsePlaces({ elements });
await mkdir(new URL('.', OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(encodeSnapshot(places, new Date().toISOString())));
console.log(`Saved ${places.length} places to public/map-places/jerusalem.json`);