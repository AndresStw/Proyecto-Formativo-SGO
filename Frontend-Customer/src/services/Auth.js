import { demoMode } from "../demo/config";
import { customerStorage } from "../api/storage";
import { api, clearAuth, getToken } from "../api/apiClient";
export { clearAuth, getToken };

export function getUser() {
  try {
    return JSON.parse(customerStorage.getItem("user"));
  } catch {
    return null;
  }
}

export function isAuthenticated() {
  const token = getToken();
  if (!token) return false;
  if (demoMode) return token === "sgo-demo:customer" && getUser()?.role === "CLIENTE";

  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    if (JSON.parse(atob(payload)).exp * 1000 > Date.now()) return true;
  } catch {
    // La sesión se descarta si el token no se puede leer.
  }

  clearAuth();
  return false;
}

async function iniciarSesion(ruta, datos) {
  const { data } = await api.post(ruta, datos);
  if (!data.access_token || !data.user) {
    throw new Error("Respuesta de sesión incompleta.");
  }

  customerStorage.setItem("token", data.access_token);
  customerStorage.setItem("user", JSON.stringify(data.user));
  return data;
}

export const login = (email, password) =>
  iniciarSesion("/auth/login", { email, password });

export const loginDemo = () => {
  if (!demoMode) throw new Error("El modo demo no está activo.");
  return iniciarSesion("/auth/demo");
};

export const register = (datos) => iniciarSesion("/auth/register", datos);

export async function getProfile(signal) {
  const { data } = await api.get("/auth/me", { requiereSesion: true, signal });
  return data;
}

export async function updateProfile(campos) {
  const token = getToken();
  const { data } = await api.put("/auth/me", campos, { requiereSesion: true });
  if (getToken() === token) customerStorage.setItem("user", JSON.stringify(data));
  return data;
}

export async function logout() {
  const token = getToken();
  if (!token) return;

  try {
    await api.post("/auth/logout", undefined, { requiereSesion: true });
  } catch (error) {
    if (error.status !== 401) throw error;
  }

  if (getToken() === token) clearAuth();
}

export async function solicitarClave(email) {
  const { data } = await api.post("/auth/forgot-password", { email });
  return data.message;
}

export async function restablecerClave(campos) {
  const { data } = await api.post("/auth/reset-password", campos);
  return data.message;
}
