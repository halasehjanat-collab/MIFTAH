import { describe, expect, it } from "vitest";
import {
  differenceHash,
  findDuplicates,
  hashDistance,
  reviewFlags,
  scanFileLabels,
  verdict,
} from "@/lib/darna-photo-checks";

const gradient = Array.from({ length: 72 }, (_, i) => 255 - (i % 9) * 20);
const bytes = (text: string) => new TextEncoder().encode(text);

describe("photo checks", () => {
  it("fingerprints a 9x8 grid and measures how different two photos are", () => {
    const hash = differenceHash(gradient);
    expect(hash).toBe("ffffffffffffffff");
    expect(hashDistance(hash, hash)).toBe(0);
    expect(hashDistance(hash, "0000000000000000")).toBe(64);
    expect(hashDistance("f000000000000000", "7000000000000000")).toBe(1);
    expect(() => differenceHash([1, 2, 3])).toThrow();
  });

  it("finds photos already on the site and repeats within the same upload", () => {
    const known = [{ hash: "ffffffffffffff00", listing: "Sunny flat" }];
    expect(findDuplicates("ffffffffffffff0f", known, [])).toEqual([
      { code: "duplicate-site", listing: "Sunny flat" },
    ]);
    expect(findDuplicates("0f0f0f0f0f0f0f0f", known, [{ hash: "0f0f0f0f0f0f0f0e", name: "a.jpg" }])).toEqual([
      { code: "duplicate-upload", other: "a.jpg" },
    ]);
    expect(findDuplicates("0f0f0f0f0f0f0f0f", known, [])).toEqual([]);
  });

  it("reads AI-tool and editing-app labels hidden in the file", () => {
    expect(scanFileLabels(bytes("Exif\0Software\0Adobe Photoshop 25.0"))).toEqual([
      { code: "edited-label", detail: "Photoshop" },
    ]);
    expect(scanFileLabels(bytes("<Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia")))
      .toEqual([{ code: "ai-label", detail: "AI provenance tag (IPTC/C2PA)" }]);
    expect(scanFileLabels(bytes("parameters\0a room, Steps: 30, Sampler: Euler a"))[0]?.code).toBe("ai-label");
    expect(scanFileLabels(bytes("Exif\0Make\0Samsung\0Model\0SM-S918B"))).toEqual([]);
  });

  it("blocks duplicates and irrelevant photos, and only warns about suspected fakes", () => {
    expect(verdict([])).toBe("ok");
    expect(verdict([{ code: "ai-unavailable" }])).toBe("ok");
    expect(verdict([{ code: "edited-label", detail: "Lightroom" }])).toBe("warning");
    expect(verdict([{ code: "ai-suspected", detail: "warped lines" }, { code: "irrelevant", detail: "a cat" }])).toBe("blocked");
    expect(verdict([{ code: "duplicate-site", listing: "x" }])).toBe("blocked");
    expect(reviewFlags([{ code: "ai-unavailable" }, { code: "ai-label", detail: "Midjourney" }])).toEqual([
      { code: "ai-label", detail: "Midjourney" },
    ]);
  });
});
