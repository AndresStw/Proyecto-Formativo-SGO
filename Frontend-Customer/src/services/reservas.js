import { api } from "../api/apiClient";

export async function listarMesas(signal) {
  const { data } = await api.get("/mesas/", { requiereSesion: true, signal });
  return data;
}

export async function listarReservas(signal) {
  const { data } = await api.get("/reservas/historial/cliente/", {
    requiereSesion: true,
    signal,
  });
  return data;
}

export async function crearReserva(campos) {
  const { data } = await api.post("/reservas/", campos, {
    requiereSesion: true,
  });
  return data;
}
