/// <reference types="vite/client" />
import { QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { toast } from "sonner";
export const cache = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
export const base = import.meta.env.VITE_API_BASE || "/api";
export async function api(path: string, method = "GET", data?: unknown) {
  if (method === "GET") return request(path, method, data);
  usePendingWrites.setState((n) => n + 1);
  try {
    return await request(path, method, data);
  } finally {
    usePendingWrites.setState((n) => n - 1);
  }
}
export const usePendingWrites = create<number>(() => 0);
async function request(path: string, method: string, data?: unknown) {
  const file = data instanceof FormData;
  const r = await fetch(base + path, {
    credentials: "include",
    method,
    headers: file
      ? { "X-Paisa": "1" }
      : { "Content-Type": "application/json", "X-Paisa": "1" },
    body: file ? data : JSON.stringify(data),
  });
  const result = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith("/auth"))
      location.assign("/login");
    const error =
      result.error ||
      (r.status === 429 ? "Too many attempts. Try later." : "Request failed");
    if (path != "/auth/me") toast.error(error);
    throw Error(error);
  }
  return result;
}
export async function save(path: string, data: any, method = "POST") {
  const result = await api(path, method, data);
  // Only refresh affected views. Drop inactive snapshots so navigation after a
  // write cannot briefly display a pre-write balance.
  const affected = path.startsWith("/personal/")
    ? ["personal", "split-imports"]
    : path.startsWith("/split/")
      ? ["split"]
      : path === "/settings/backup"
        ? [
            "personal",
            "split-imports",
            "split",
            "split-contacts",
            "profile",
            "logs",
          ]
        : ["profile"];
  if (/^\/split\/groups\/[^/]+(?:\/members(?:\/[^/]+)?)?$/.test(path))
    affected.push("split-contacts");
  await Promise.all(
    affected.map((key) => {
      cache.removeQueries({ queryKey: [key], type: "inactive" });
      return cache.invalidateQueries({ queryKey: [key] });
    }),
  );
  toast.success("Saved");
  return result;
}
