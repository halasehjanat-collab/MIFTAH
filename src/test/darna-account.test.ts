import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  accountHome,
  markPostAuthRedirect,
  readAccountType,
  readPendingAccountType,
  takePostAuthRedirect,
  writePendingAccountType,
} from "@/lib/darna-account";

describe("account types", () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reads only known account types from user metadata", () => {
    expect(readAccountType({ account_type: "tenant" })).toBe("tenant");
    expect(readAccountType({ account_type: "landlord" })).toBe("landlord");
    expect(readAccountType({ account_type: "admin" })).toBeNull();
    expect(readAccountType(undefined)).toBeNull();
  });

  it("sends landlords to the dashboard and everyone else to the personal page", () => {
    expect(accountHome("landlord")).toBe("/dashboard");
    expect(accountHome("tenant")).toBe("/profile");
    expect(accountHome(null)).toBe("/profile");
  });

  it("redirects to the account page once after a sign-in starts", () => {
    expect(takePostAuthRedirect()).toBe(false);
    markPostAuthRedirect();
    expect(takePostAuthRedirect()).toBe(true);
    expect(takePostAuthRedirect()).toBe(false);
  });

  it("keeps a pending choice across a social sign-in redirect", () => {
    writePendingAccountType("tenant");
    expect(readPendingAccountType()).toBe("tenant");
    writePendingAccountType(null);
    expect(readPendingAccountType()).toBeNull();
  });
});
