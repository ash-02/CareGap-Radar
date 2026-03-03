"use client";

import { clearStoredAuth, getStoredAuth } from "@/lib/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const auth = getStoredAuth();
  const headers = new Headers(init?.headers || {});
  headers.set("Content-Type", headers.get("Content-Type") || "application/json");
  if (auth?.token) {
    headers.set("Authorization", `Bearer ${auth.token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (response.status === 401) {
    clearStoredAuth();
  }
  if (!response.ok) {
    let detail = "Request failed";
    try {
      const body = await response.json();
      detail = body.detail || detail;
    } catch {}
    throw new Error(detail);
  }
  return response.json() as Promise<T>;
}

export async function apiFormFetch<T>(path: string, formData: FormData): Promise<T> {
  const auth = getStoredAuth();
  const headers = new Headers();
  if (auth?.token) {
    headers.set("Authorization", `Bearer ${auth.token}`);
  }
  const response = await fetch(`${API_BASE}${path}`, { method: "POST", body: formData, headers });
  if (!response.ok) {
    throw new Error("Upload failed");
  }
  return response.json() as Promise<T>;
}
