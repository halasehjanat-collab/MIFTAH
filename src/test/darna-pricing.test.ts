import { describe, expect, it } from "vitest";
import { similarity, suggestPrice, type Comparable } from "@/lib/darna-pricing";

const listing = (id: string, overrides: Partial<Comparable>): Comparable => ({
  id,
  title: id,
  neighborhood: "beit-hanina",
  operation: "rent",
  type: "apartment",
  rooms: 3,
  area: 100,
  price: 4000,
  demo: false,
  ...overrides,
});
const target = { neighborhood: "beit-hanina", operation: "rent" as const, type: "apartment", rooms: 3, area: 100 };

describe("price suggestion", () => {
  it("never compares rent with sale, or land with buildings", () => {
    expect(similarity(target, listing("a", { operation: "buy", price: 1_500_000 }))).toBe(0);
    expect(similarity({ ...target, type: "land" }, listing("b", {}))).toBe(0);
    expect(similarity(target, listing("c", {}))).toBe(1);
    expect(similarity(target, listing("d", { neighborhood: "shuafat" }))).toBeLessThan(similarity(target, listing("e", {})));
  });

  it("prices by area from the most similar listings", () => {
    const result = suggestPrice({ ...target, area: 120 }, [
      listing("a", { price: 4000 }),
      listing("b", { price: 4200 }),
      listing("c", { price: 3800 }),
      listing("d", { price: 4100 }),
      listing("e", { price: 3900 }),
      listing("sale", { operation: "buy", price: 2_000_000 }),
    ])!;
    expect(result.mid).toBe(4800); // 40 ₪/m² × 120 m²
    expect(result.low).toBeLessThan(result.mid);
    expect(result.high).toBeGreaterThan(result.mid);
    expect(result.used.map((item) => item.comparable.id)).not.toContain("sale");
    expect(result.confidence).toBe("high");
    expect(result.demoOnly).toBe(false);
  });

  it("is honest about thin data", () => {
    const result = suggestPrice(target, [listing("only", { neighborhood: "shuafat", demo: true })])!;
    expect(result.confidence).toBe("low");
    expect(result.demoOnly).toBe(true);
    expect(result.low).toBeLessThanOrEqual(result.mid * 0.9);
    expect(suggestPrice(target, [listing("sale", { operation: "buy" })])).toBeNull();
    expect(suggestPrice({ ...target, area: 0 }, [listing("a", {})])).toBeNull();
  });
});
