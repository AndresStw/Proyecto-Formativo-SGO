import { demoAdapter, demoMode } from "../demo/config";
import { customerStorage } from "../api/storage";
import axios from "axios";

export const getToken = () => customerStorage.getItem("token");

export function clearAuth() {
  for (const clave of ["token", "user", "userEmail"]) {
    customerStorage.removeItem(clave);
  }
}

export const api = axios.create({
  ...(demoMode ? { adapter: demoAdapter("customer") } : {}),
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api/v1",
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  if (config.requiereSesion) {
    const token = getToken();
    if (!token) {
      throw Object.assign(new Error("Inicia sesión para continuar."), {
        status: 401,
      });
    }
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

api.interceptors.response.use(undefined, (error) => {
  if (!axios.isAxiosError(error) || axios.isCancel(error)) throw error;

  const status = error.response?.status;
  const datos = error.response?.data;

  if (
    status === 401 &&
    error.config?.requiereSesion &&
    error.config.headers.get("Authorization") === `Bearer ${getToken()}`
  ) {
    clearAuth();
  }

  const detalle =
    typeof datos?.detail === "string" ? datos.detail : datos?.detail?.[0]?.msg;
  const errorCampo = Object.values(datos?.errors ?? {})[0]?.[0];
  const mensaje =
    errorCampo ||
    detalle ||
    datos?.message ||
    (status
      ? `La API respondió con HTTP ${status}.`
      : "No se recibió respuesta de la API.");

  throw Object.assign(new Error(mensaje), { status });
});
