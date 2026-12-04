import { demoMode } from "../demo/config";
import { api } from "../api/apiClient";
import { menuData } from "../Components/menuData";
import { resolverImagen } from "../utils/imagenes";
import { getUser } from "./Auth";
import { listarProductos, productoPorId } from "./catalogo";

let enlaces = {};
try {
  enlaces = JSON.parse(import.meta.env.VITE_PLATOS_LOCAL || "{}") ?? {};
} catch (error) {
  console.error("VITE_PLATOS_LOCAL debe ser JSON válido.", error);
}

export function vinculoPlato(producto) {
  const idPlato = Number(producto?.id_plato);
  const precio = Number(producto?.precio);

  if (
    Number.isInteger(idPlato) &&
    idPlato > 0 &&
    Number.isFinite(precio) &&
    precio >= 0
  ) {
    return { id_plato: idPlato, precio };
  }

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
  const platoApi = productoPorId(pedido.id_plato);
  const platoLocal = menuData.productos.find(
    (producto) => vinculoPlato(producto)?.id_plato === pedido.id_plato,
  );
  const usuario = getUser();
  const estadoBadge =
    {
      Pendiente: "warning",
      "En preparación": "warning",
      Listo: "info",
      Pagado: "success",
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
    imagen: platoApi
      ? resolverImagen(platoApi.imagen)
      : platoLocal?.imagen,
    total: pedido.total,
    items:
      pedido.id_plato === null
        ? []
        : [
            {
              nombre:
                platoApi?.nombre ||
                platoLocal?.nombre ||
                `Plato #${pedido.id_plato}`,
              cantidad: pedido.cantidad,
              precio: pedido.precio_unitario,
            },
          ],
  };
}

export async function listarPedidos(signal) {
  if (demoMode) await listarProductos({ signal });
  const { data } = await api.get("/pedidos", { requiereSesion: true, signal });
  return data.map(adaptarPedido);
}

export async function crearPedido(campos) {
  const { data } = await api.post("/pedidos/domicilio", campos, { requiereSesion: true });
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
