import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "./client";

afterEach(() => vi.unstubAllGlobals());

describe("api client", () => {
  it("surfaces FastAPI validation errors as readable messages", async () => {
    vi.stubGlobal("fetch", async () =>
      new Response(JSON.stringify({ detail: [{ msg: "Input should be 'openai', 'groq' or 'mock'" }] }), { status: 422 }),
    );
    await expect(api.chat({ message: "hi" })).rejects.toMatchObject({ status: 422, message: expect.stringContaining("openai") });
  });

  it("explains when the backend is down", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    const err = await api.health().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toMatch(/Cannot reach the ResolveIQ API/);
  });

  it("encodes path segments and drops empty query params", async () => {
    const seen: string[] = [];
    vi.stubGlobal("fetch", async (u: RequestInfo | URL) => {
      seen.push(String(u));
      return new Response("[]", { status: 200 });
    });
    await api.datasetTickets("", "labeled");
    await api.memory("SW 1/2");
    expect(seen[0]).toBe("/api/dataset/tickets?kind=labeled");
    expect(seen[1]).toBe("/api/memory/SW%201%2F2");
  });
});
