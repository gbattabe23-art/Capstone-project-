const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

export async function api(path, options = {}) {
  const token = localStorage.getItem("signsense_token");
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed. Please try again.");
  return data;
}

export function saveSession({ token, user }) {
  localStorage.setItem("signsense_token", token);
  localStorage.setItem("signsense_user", JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem("signsense_token");
  localStorage.removeItem("signsense_user");
}
