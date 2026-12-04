import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches the integrated building-management dashboard route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/dashboard/buildings");

    expect(matches.at(-1)?.routeId).toBe("/dashboard/buildings");
  });

  it("matches new customer, public-profile, and short-stay routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/profile").at(-1)?.routeId).toBe("/profile");
    expect(router.matchRoutes("/agents/agent-1").at(-1)?.routeId).toBe("/agents/$id");
    expect(router.matchRoutes("/stays").at(-1)?.routeId).toBe("/stays");
    expect(router.matchRoutes("/neighborhoods/sur-baher").at(-1)?.routeId).toBe("/neighborhoods/$id");
  });
});
