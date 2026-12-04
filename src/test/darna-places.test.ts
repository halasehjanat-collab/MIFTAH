import { describe, expect, it } from "vitest";
import {
  categoriesFor,
  classifyPlace,
  decodeSnapshot,
  encodeSnapshot,
  mergeDuplicatePlaces,
  parsePlaces,
  type Place,
  placeName,
  placesIn,
} from "@/lib/darna-places";

const overpass = {
  elements: [
    { type: "node", id: 1, lat: 31.79, lon: 35.21, tags: { highway: "bus_stop", name: "Stop", "name:ar": "موقف", "name:en": "Stop" } },
    { type: "node", id: 1, lat: 31.79, lon: 35.21, tags: { highway: "bus_stop" } },
    { type: "way", id: 2, center: { lat: 31.8, lon: 35.22 }, tags: { amenity: "school" } },
    { type: "node", id: 3, lat: 31.8, lon: 35.22, tags: { amenity: "bench" } },
    { type: "node", id: 4, lat: 31.85, lon: 35.22, tags: { amenity: "pharmacy", name: "Far" } },
  ],
};

describe("map places", () => {
  it("classifies OpenStreetMap tags", () => {
    expect(classifyPlace({ highway: "bus_stop" })).toBe("bus");
    expect(classifyPlace({ railway: "tram_stop" })).toBe("rail");
    expect(classifyPlace({ amenity: "clinic" })).toBe("health");
    expect(classifyPlace({ amenity: "pharmacy" })).toBe("pharmacy");
    expect(classifyPlace({ amenity: "school" })).toBe("education");
    expect(classifyPlace({ shop: "supermarket" })).toBe("shopping");
    expect(classifyPlace({ amenity: "bench" })).toBeNull();
    expect(categoriesFor("transport")).toEqual(["bus", "rail"]);
    expect(categoriesFor("normal")).toEqual([]);
  });

  it("parses Overpass nodes and ways, skipping duplicates and unknown places", () => {
    const places = parsePlaces(overpass);
    expect(places.map((place) => place.id)).toEqual(["node/1", "way/2", "node/4"]);
    expect(parsePlaces(null)).toEqual([]);
  });

  it("round-trips the compact snapshot and keeps translated names", () => {
    const snapshot = encodeSnapshot(parsePlaces(overpass), "2026-12-04T00:00:00Z");
    expect(snapshot.places[0]).toEqual([31.79, 35.21, 0, "Stop", "موقف"]);
    const places = decodeSnapshot(JSON.parse(JSON.stringify(snapshot)));
    expect(places.map((place) => place.category)).toEqual(["bus", "education", "pharmacy"]);
    expect(placeName(places[0]!, "ar")).toBe("موقف");
    expect(placeName(places[0]!, "he")).toBe("Stop");
    expect(decodeSnapshot({ places: [[1, 2, 99], "bad"] })).toEqual([]);
  });

  it("merges a service mapped twice but keeps stops on both sides of a road", () => {
    const place = (lat: number, lng: number, category: Place["category"], names: Place["names"]): Place => ({ id: `${lat}`, lat, lng, category, names });
    const merged = mergeDuplicatePlaces([
      place(31.79605, 35.23186, "health", { default: "בית חולים סנט ג'וזף", ar: "مستشفى مار يوسف" }),
      place(31.79587, 35.2318, "health", { default: "סנט ג'וזף", ar: "مستشفى مار يوسف" }),
      place(31.79544, 35.23132, "health", { default: "مستشفى العيون", ar: "مستشفى سان جون" }),
      place(31.79539, 35.23139, "health", { default: "סנט ג'ון" }),
      place(31.79537, 35.23366, "health", { default: "מרכז רפואי כללית" }),
      place(31.7923, 35.22909, "bus", { default: "דרך שכם/טובלר" }),
      place(31.79239, 35.22901, "bus", { default: "דרך שכם/טובלר" }),
    ]);
    expect(merged.filter((item) => item.category === "health")).toHaveLength(3);
    expect(merged.filter((item) => item.category === "bus")).toHaveLength(2);
    const eye = merged.find((item) => item.names.default === "مستشفى العيون")!;
    expect(eye.names.ar).toBe("مستشفى سان جون");
  });

  it("keeps only the chosen layer inside the visible area", () => {
    const places = decodeSnapshot(encodeSnapshot(parsePlaces(overpass), "x"));
    const view = { south: 31.78, west: 35.2, north: 31.81, east: 35.24 };
    expect(placesIn(places, "transport", view).map((place) => place.category)).toEqual(["bus"]);
    expect(placesIn(places, "services", view).map((place) => place.category)).toEqual(["education"]);
  });
});
