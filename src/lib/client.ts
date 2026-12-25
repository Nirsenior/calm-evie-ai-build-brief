"use client";

// Thin client fetch wrapper. Throws with the server's Hebrew error message.
export async function api<T = any>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const headers = new Headers(init?.headers);
  let body = init?.body;
  if (init?.json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(init.json);
  }
  const res = await fetch(path, { ...init, headers, body, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || `שגיאה (${res.status})`);
  }
  return (data?.data ?? data) as T;
}

export function newClientKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}
