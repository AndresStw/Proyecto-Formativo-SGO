import { clientes, datosIniciales, fechaDemo, productos } from "./data";

function readState(app) {
  try {
    const saved = sessionStorage.getItem("sgo-demo-data:" + app);
    if (saved) return JSON.parse(saved);
  } catch {
    // Se recuperan los ejemplos si el navegador descarta la sesión.
  }
  return datosIniciales(app);
}

function errorResponse(config, status, detail) {
  return Object.assign(new Error(detail), {
    isAxiosError: true,
    config,
    response: { config, status, data: { detail } },
  });
}

function productsFor(state, params) {
  const categoria = params.get("categoria");
  const query = (params.get("busqueda") || "").toLocaleLowerCase("es-CO");
  const selected = state.menu[fechaDemo()];
  const daily = params.get("menu_del_dia") === "true";
  const available = daily || params.get("solo_disponibles") === "true";
  const items = state.productos.filter((item) =>
    (!available || item.disponible)
    && (!daily || !selected || selected.includes(item.id))
    && (!categoria || item.categoria === categoria)
    && (item.nombre + " " + item.descripcion).toLocaleLowerCase("es-CO").includes(query),
  );

  const orden = params.get("orden");
  if (!orden) return items;
  return items.sort((a, b) => orden === "desc" ? b.precio - a.precio : a.precio - b.precio);
}

function getData(app, path, params, state) {
  if (path.startsWith("/admin/menu-diario/")) {
    const fecha = path.split("/").at(-1);
    return { fecha, productos: state.menu[fecha] ?? productos.filter((item) => item.disponible).map(({ id }) => id) };
  }

  switch (path) {
    case "/productos": return productsFor(state, params);
    case "/categorias": return state.categorias;
    case "/auth/me": return clientes[app];
    case "/auth/users": return state.cuentas;
    case "/pedidos": return state.pedidos;
    case "/pedidos/pendientes":
      return state.pedidos.filter(({ estado }) => estado === "Pendiente");
    case "/pedidos/listos":
      return state.pedidos.filter(({ estado }) => estado === "Listo");
    case "/mesas": return state.mesas;
    case "/reservas/historial":
    case "/reservas/historial/cliente": return state.reservas;
    case "/metodos-pago": return state.metodosPago.filter((item) => item.activo);
    case "/admin/metodos-pago": return state.metodosPago;
    case "/inventario/insumos": return state.insumos;
    case "/inventario/movimientos": return state.movimientos;
    case "/inventario/alertas":
      return state.insumos.filter((item) => item.stockActual <= item.stockMinimo);
    case "/admin/dashboard":
      return {
        fecha: fechaDemo(),
        ventas: { total: 188000, cantidad: 8 },
        pedidos_activos: state.pedidos.filter((item) => !["Entregado", "Cancelado"].includes(item.estado)).length,
        reservas_del_dia: state.reservas.length,
        alertas_stock: state.insumos.filter((item) => item.stockActual <= item.stockMinimo),
      };
    case "/admin/reportes/ventas":
      return {
        fecha: params.get("fecha") || fechaDemo(),
        dia: { total: 188000, cantidad: 8 },
        mes: { total: 1364000, cantidad: 62 },
      };
    case "/admin/auditoria/accesos": {
      const offset = Number(params.get("offset") || 0);
      const limit = Number(params.get("limite") || 50);
      return state.accesos.slice(offset, offset + limit);
    }
    default: return undefined;
  }
}

function placeOrder(data, state) {
  const plato = state.productos.find((item) => item.id === Number(data.id_plato));
  const cantidad = Number(data.cantidad);
  const metodo = state.metodosPago.find((item) => item.nombre === data.metodo_pago && item.activo);
  if (!plato?.disponible || !metodo || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 50) return undefined;

  const pedido = {
    id_pedido: Math.max(0, ...state.pedidos.map((item) => item.id_pedido)) + 1,
    id_plato: plato.id,
    cantidad,
    precio_unitario: plato.precio,
    total: plato.precio * cantidad,
    estado: "Pendiente",
    modalidad: "Domicilio",
    fecha_hora: new Date().toISOString(),
    direccion_entrega: "Dirección de ejemplo",
    metodo_pago: metodo.nombre,
  };
  state.pedidos.unshift(pedido);
  return pedido;
}

function updateState(app, method, path, data, state) {
  if (app === "customer" && method === "POST" && path === "/pedidos/domicilio") {
    return placeOrder(data, state);
  }

  if (app === "customer" && method === "POST" && path === "/reservas") {
    const mesa = state.mesas.find(({ id_mesa }) => id_mesa === Number(data.mesa_id_mesa));
    const cantidad = Number(data.cantidad_personas);
    if (!mesa || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > mesa.capacidad) return undefined;
    const reserva = {
      id_reserva: Math.max(0, ...state.reservas.map((item) => item.id_reserva)) + 1,
      mesa_id_mesa: mesa.id_mesa, cliente_id_cliente: 1, cantidad_personas: cantidad,
      fecha: String(data.fecha).slice(0, 10), hora: String(data.hora).slice(0, 5), estado: "Pendiente",
    };
    state.reservas.unshift(reserva);
    return reserva;
  }

  const orderMatch = path.match(/^\/pedidos\/(\d+)\/status$/);
  if (method === "PATCH" && orderMatch) {
    const pedido = state.pedidos.find((item) => item.id_pedido === Number(orderMatch[1]));
    if (!pedido) return undefined;
    const permitidos = app === "customer" ? ["Cancelado"] : ["En preparación", "Listo", "Entregado", "Cancelado"];
    if (!permitidos.includes(data.estado)) return undefined;
    pedido.estado = data.estado;
    return pedido;
  }

  if (app === "management" && ["PATCH", "PUT"].includes(method) && path.startsWith("/admin/menu-diario/")) {
    const fecha = path.split("/").at(-1);
    const disponibles = new Set(state.productos.filter((item) => item.disponible).map(({ id }) => id));
    const menu = new Set(state.menu[fecha] ?? disponibles);
    if (method === "PUT") {
      if (!Array.isArray(data.productos) || !data.productos.every((id) => disponibles.has(id))) return undefined;
      menu.clear();
      for (const id of data.productos) menu.add(id);
    } else {
      if (!disponibles.has(data.producto) || typeof data.incluir !== "boolean") return undefined;
      if (data.incluir) menu.add(data.producto);
      else menu.delete(data.producto);
    }
    state.menu[fecha] = [...menu];
    return { fecha, productos: state.menu[fecha] };
  }
}

export function dispatchDemo(app, config) {
  const method = config.method.toUpperCase();
  const url = new URL(config.url, "https://sgo.example");
  for (const [key, value] of Object.entries(config.params || {})) url.searchParams.set(key, value);
  const path = url.pathname.replace(/\/$/, "");
  const token = "sgo-demo:" + app;
  const response = (data) => ({ data, config, status: 200, statusText: "OK", headers: {} });

  if (method === "POST" && path === "/auth/demo") {
    return response({ access_token: token, user: clientes[app] });
  }
  const publicCatalog = method === "GET" && ["/productos", "/categorias", "/metodos-pago"].includes(path);
  if (!publicCatalog && config.headers.get("Authorization") !== "Bearer " + token) {
    throw errorResponse(config, 401, "Entra en la demo para continuar.");
  }
  if (method === "POST" && path === "/auth/logout") return response(null);

  const state = readState(app);
  const data = typeof config.data === "string" ? JSON.parse(config.data) : config.data || {};
  const result = method === "GET"
    ? getData(app, path, url.searchParams, state)
    : updateState(app, method, path, data, state);
  if (result === undefined) throw errorResponse(config, 400, "Esta acción no está disponible en la demo.");
  if (method !== "GET") sessionStorage.setItem("sgo-demo-data:" + app, JSON.stringify(state));
  return response(result);
}
