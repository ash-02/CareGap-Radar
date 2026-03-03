"use client";

export type AuthUser = {
  id: string;
  email: string;
  full_name: string;
  role: string;
};

type StoredAuth = {
  token: string;
  user: AuthUser;
};

const AUTH_KEY = "caregap_auth";

export function getStoredAuth(): StoredAuth | null {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = window.localStorage.getItem(AUTH_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as StoredAuth;
  } catch {
    return null;
  }
}

export function setStoredAuth(auth: StoredAuth): void {
  window.localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
}

export function clearStoredAuth(): void {
  window.localStorage.removeItem(AUTH_KEY);
}
