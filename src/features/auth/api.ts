import { AuthSessionResponse } from "./types";
import { BROWSER_API_BASE_URL as API_BASE_URL } from "../../shared/api-config";

export function getGoogleLoginUrl() {
  return `${API_BASE_URL}/auth/google`;
}

export async function startGoogleLink(currentPassword: string) {
  const response = await fetch(`${API_BASE_URL}/auth/google/link`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ currentPassword }),
  });
  return parseJsonResponse<{ authorizationUrl: string }>(response);
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "message" in data
        ? String(data.message)
        : "Nao foi possivel concluir a requisicao";
    throw new Error(message);
  }

  return data as T;
}

export async function waitForAuthApiReady() {
  const response = await fetch(API_BASE_URL, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("API indisponível.");
}

export async function getSession() {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  return parseJsonResponse<AuthSessionResponse>(response);
}

export async function login(email: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/auth`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });

  return parseJsonResponse<AuthSessionResponse>(response);
}

export type ProfileUpdate = { name: string } | { currentPassword?: string; password: string };

export async function updateProfile(userId: string, changes: ProfileUpdate) {
  const response = await fetch(`${API_BASE_URL}/user/${encodeURIComponent(userId)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(changes),
  });

  return parseJsonResponse<Pick<AuthSessionResponse["user"], "name">>(response);
}

export async function logout() {
  const response = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: "POST",
    credentials: "include",
  });

  return parseJsonResponse<{ success: boolean }>(response);
}
