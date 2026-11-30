import { api } from "../api/apiClient";

let productosCache = new Map();

export function productoPorId(id) {
  return productosCache.get(id) ?? null;
}

export async function listarProductos({
  categoria,
  busqueda,
  orden,
  soloDisponibles,
  signal,
} = {}) {
  const params = {};

  if (categoria && categoria !== "todos") params.categoria = categoria;
  if (busqueda) params.busqueda = busqueda;
  if (orden) params.orden = orden;
  if (soloDisponibles) params.solo_disponibles = true;

  const { data } = await api.get("/productos", { params, signal });

  if (Array.isArray(data)) {
    for (const producto of data) {
      productosCache.set(producto.id, producto);
    }
  }

  return data;
}

export async function listarCategorias(signal) {
  const { data } = await api.get("/categorias", { signal });
  return data;
}
