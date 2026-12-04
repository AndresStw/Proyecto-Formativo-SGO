import { demoAdapter, demoMode } from "../../Frontend-Customer/src/demo/config";
import axios from "axios";

const sessionKey = demoMode ? "sgo-demo-management-token" : "sgo-management-token";
export const storedToken = () => sessionStorage.getItem(sessionKey);
export function storeToken(token) {
  if (token) sessionStorage.setItem(sessionKey, token);
  else sessionStorage.removeItem(sessionKey);
}

export const http = axios.create({
  ...(demoMode ? { adapter: demoAdapter("management") } : {}),
  baseURL:
    import.meta.env.VITE_API_URL ||
    (import.meta.env.DEV ? "/api/v1" : "http://127.0.0.1:8000/api/v1"),
  timeout: 12000,
});

export function errorText(error) {
  const data = error.response?.data;
  if (typeof data?.detail === "string") return data.detail;
  if (Array.isArray(data?.detail))
    return data.detail.map((item) => item.msg).join(". ");
  if (data?.errors) return Object.values(data.errors).flat().join(". ");
  if (data?.message) return data.message;
  if (axios.isAxiosError(error) && !error.response)
    return "No se recibió respuesta de FastAPI. Verifica la URL y la conexión.";
  return error.message || "Ocurrió un error.";
}

export const roleNames = {
  SUPER_ADMIN: "Superadministración",
  ADMIN: "Administración",
  MESERO: "Servicio de mesa",
  COCINERO: "Cocina",
  CAJERO: "Caja",
};
export const isStaff = (user) =>
  Boolean(user?.is_active && Object.hasOwn(roleNames, user.role));
export const isAdmin = (role) => ["SUPER_ADMIN", "ADMIN"].includes(role);
export const isCashier = (role) => role === "CAJERO";
export const canServeTables = (role) => isAdmin(role) || role === "MESERO";
export const runsKitchen = (role) => isAdmin(role) || role === "COCINERO";
export const seesOrders = (role) => runsKitchen(role) || role === "MESERO";
export const fullName = (user) =>
  [user.first_name, user.second_name, user.last_name, user.second_last_name]
    .filter(Boolean)
    .join(" ");
export const money = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 2,
});

export async function streamOrders(token, signal, onUpdate, onEndSession) {
  const response = await fetch(
    `${http.defaults.baseURL.replace(/\/$/, "")}/pedidos/eventos`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "text/event-stream",
      },
      signal,
    },
  );
  if (response.status === 401) {
    onEndSession();
    return;
  }
  if (!response.ok || !response.body)
    throw new Error("No fue posible conectar las actualizaciones de pedidos.");

  let pending = "";
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) return;
      pending += value;
      for (
        let boundary = pending.indexOf("\n\n");
        boundary >= 0;
        boundary = pending.indexOf("\n\n")
      ) {
        const message = pending.slice(0, boundary);
        pending = pending.slice(boundary + 2);
        if (message.startsWith("event: sesion-expirada")) {
          onEndSession();
          return;
        }
        if (message.startsWith("data: "))
          onUpdate(JSON.parse(message.slice(6)));
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
