import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGIN = "https://saffready.vercel.app";
const script = readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8");
type WorkerEvent = {
  request?: Request;
  respondWith?: (response: Promise<Response>) => void;
  waitUntil?: (promise: Promise<unknown>) => void;
};

function createWorker(initialCaches: Record<string, string[]> = {}) {
  const listeners = new Map<string, (event: WorkerEvent) => void>();
  const entries = new Map<string, Map<string, Response>>();
  for (const [name, urls] of Object.entries(initialCaches)) {
    entries.set(name, new Map(urls.map((path) => [`${ORIGIN}${path}`, new Response(`cached ${path}`)])));
  }

  const storage = {
    async keys() { return [...entries.keys()]; },
    async open(name: string) {
      if (!entries.has(name)) entries.set(name, new Map());
      const cacheEntries = entries.get(name)!;
      return {
        async addAll(paths: string[]) { for (const path of paths) cacheEntries.set(`${ORIGIN}${path}`, new Response(`cached ${path}`)); },
        async keys() { return [...cacheEntries.keys()].map((url) => new Request(url)); },
        async delete(request: Request) { return cacheEntries.delete(request.url); },
        async put(request: Request, response: Response) { cacheEntries.set(request.url, response); },
      };
    },
    async delete(name: string) { return entries.delete(name); },
    async match(request: Request | string) {
      const url = typeof request === "string" ? `${ORIGIN}${request}` : request.url;
      for (const cache of entries.values()) if (cache.has(url)) return cache.get(url)!.clone();
      return undefined;
    },
  };
  const fetchMock = vi.fn((request: Request, init?: RequestInit) => {
    void request;
    void init;
    return Promise.resolve(new Response("network"));
  });
  const self = {
    location: { origin: ORIGIN },
    clients: { claim: vi.fn(async () => {}) },
    skipWaiting: vi.fn(async () => {}),
    addEventListener(type: string, listener: (event: WorkerEvent) => void) { listeners.set(type, listener); },
  };

  runInNewContext(script, { self, caches: storage, fetch: fetchMock, URL, Request });
  return { listeners, entries, fetchMock, storage };
}

async function dispatchFetch(worker: ReturnType<typeof createWorker>, request: Request) {
  let response: Promise<Response> | undefined;
  worker.listeners.get("fetch")!({ request, respondWith(value) { response = value; } });
  return response ? await response : undefined;
}

describe("service worker admin cache isolation", () => {
  it.each([
    ["/admin", "GET"],
    ["/admin/settings", "GET"],
    ["/api/admin", "GET"],
    ["/api/admin/login", "POST"],
    ["/api/admin/logout", "POST"],
  ])("uses network-only behavior for %s (%s)", async (path, method) => {
    const worker = createWorker({ "saffready-v3": [] });
    const request = new Request(`${ORIGIN}${path}`, method === "GET" ? { method } : { method, body: "{}" });
    const response = await dispatchFetch(worker, request);

    expect(response && await response.text()).toBe("network");
    expect(worker.fetchMock).toHaveBeenCalledWith(request, { cache: "no-store" });
    expect(worker.entries.get("saffready-v3")?.has(request.url)).toBe(false);
  });

  it("purges prior authenticated entries while retaining public cache entries", async () => {
    const worker = createWorker({
      "saffready-v2": ["/", "/admin", "/api/admin/login", "/masjid/masjidus-salam"],
      "other-cache": ["/admin", "/public-resource"],
    });
    let activation: Promise<unknown> | undefined;
    worker.listeners.get("activate")!({ waitUntil(value) { activation = value; } });
    await activation;

    expect(worker.entries.has("saffready-v2")).toBe(false);
    expect(worker.entries.get("other-cache")?.has(`${ORIGIN}/admin`)).toBe(false);
    expect(worker.entries.get("other-cache")?.has(`${ORIGIN}/public-resource`)).toBe(true);
    expect(worker.entries.get("saffready-v3")).toBeUndefined();
  });

  it("continues caching public navigation responses for offline use", async () => {
    const worker = createWorker();
    const request = new Request(`${ORIGIN}/`);
    Object.defineProperty(request, "mode", { value: "navigate" });
    const response = await dispatchFetch(worker, request);
    expect(response && await response.text()).toBe("network");
    expect(worker.entries.get("saffready-v3")?.has(request.url)).toBe(true);
  });
});
