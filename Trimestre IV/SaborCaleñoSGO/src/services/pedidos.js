import { api } from "../api/apiClient";
import { menuData } from "../Components/menuData";
import { getUser } from "./Auth";

let enlaces = {};
try {
  enlaces = JSON.parse(import.meta.env.VITE_PLATOS_LOCAL || "{}") ?? {};
} catch (error) {
  console.error("VITE_PLATOS_LOCAL debe ser JSON válido.", error);
}

export function vinculoPlato(producto) {
  const enlace = Object.hasOwn(enlaces, producto.nombre)
    ? enlaces[producto.nombre]
    : null;
  return Number.isInteger(enlace?.id_plato) &&
    enlace.id_plato > 0 &&
    Number.isFinite(enlace.precio) &&
    enlace.precio >= 0
    ? enlace
    : null;
}

export function adaptarPedido(pedido) {
  const plato = menuData.productos.find(
    (producto) => vinculoPlato(producto)?.id_plato === pedido.id_plato,
  );
  const usuario = getUser();
  const estadoBadge =
    {
      Pendiente: "warning",
      "En preparación": "warning",
      Listo: "info",
      Entregado: "success",
      Cancelado: "danger",
    }[pedido.estado] || "secondary";

  return {
    id: pedido.id_pedido,
    fecha: pedido.fecha_hora
      ? new Date(pedido.fecha_hora).toLocaleString("es-CO")
      : "—",
    estado: pedido.estado,
    estadoBadge,
    metodoPago: pedido.metodo_pago || "—",
    cliente: [usuario?.first_name, usuario?.last_name]
      .filter(Boolean)
      .join(" "),
    imagen: plato?.imagen,
    total: pedido.total,
    items:
      pedido.id_plato === null
        ? []
        : [
            {
              nombre: plato?.nombre || `Plato #${pedido.id_plato}`,
              cantidad: pedido.cantidad,
              precio: pedido.precio_unitario,
            },
          ],
  };
}

export async function listarPedidos(signal) {
  const { data } = await api.get("/pedidos", { requiereSesion: true, signal });
  return data.map(adaptarPedido);
}

export async function crearPedido(campos) {
  const { data } = await api.post("/pedidos", campos, { requiereSesion: true });
  return data;
}

export async function cancelarPedido(id) {
  const { data } = await api.patch(
    `/pedidos/${id}/status`,
    { estado: "Cancelado" },
    { requiereSesion: true },
  );
  return adaptarPedido(data);
}
