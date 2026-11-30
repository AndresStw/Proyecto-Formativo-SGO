import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FiCalendar, FiClipboard, FiGrid, FiPlus, FiRefreshCw, FiSearch } from "react-icons/fi";
import { errorText, fullName, isAdmin, money, roleNames, runsKitchen, seesOrders } from "./api";

const orderStates = {
  Pendiente: ["En preparación", "Cancelado"],
  "En preparación": ["Listo", "Cancelado"],
  Listo: ["Entregado"],
  Entregado: [],
  Cancelado: [],
};
const reservationStates = {
  Pendiente: ["Confirmada", "Cancelada"],
  Confirmada: ["Finalizada", "Cancelada", "No asistió"],
  Finalizada: [],
  Cancelada: [],
  "No asistió": [],
};
const tableStates = ["libre", "ocupado", "fuera de servicio"];

function useData(request, paths) {
  const [state, setState] = useState({ busy: true, error: "", values: {} });
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify(paths);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, busy: true, error: "" }));
    Promise.all(JSON.parse(key).map(async (path) =>
      [path, await request("GET", path, undefined, controller.signal)],
    )).then((values) => {
      if (!controller.signal.aborted) setState({ busy: false, error: "", values: Object.fromEntries(values) });
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ busy: false, error: errorText(error), values: {} });
    });
    return () => controller.abort();
  }, [key, request, revision]);

  return { ...state, reload: () => setRevision((count) => count + 1) };
}

function useActions(reload) {
  const inFlight = useRef(false);
  const [state, setState] = useState({ busy: false, error: "", notice: "" });
  return {
    ...state,
    async run(action, notice) {
      if (inFlight.current) return false;
      inFlight.current = true;
      setState({ busy: true, error: "", notice: "" });
      try {
        await action();
        reload();
        setState({ busy: false, error: "", notice });
        return true;
      } catch (error) {
        setState({ busy: false, error: errorText(error), notice: "" });
        return false;
      } finally {
        inFlight.current = false;
      }
    },
  };
}

function PageTitle({ title, info, reload, extra }) {
  return <header className="page-title">
    <div><h1>{title}</h1><p>{info}</p></div>
    <div className="title-actions">
      {extra}
      {reload && <button onClick={reload} className="secondary"><FiRefreshCw aria-hidden="true" /> Actualizar</button>}
    </div>
  </header>;
}

function Feedback({ data, actions }) {
  return <>
    {data.error && <p className="error" role="alert">{data.error}</p>}
    {actions?.error && <p className="error" role="alert">{actions.error}</p>}
    {actions?.notice && <p className="notice" role="status">{actions.notice}</p>}
    {data.busy && <p className="loading" role="status">Cargando datos…</p>}
  </>;
}

function DataTable({ headers, rows, empty, busy }) {
  if (!rows.length) return busy ? null : <div className="panel empty">{empty}</div>;
  return <div className="panel table-wrap"><table><thead><tr>{headers.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{rows.map(([id, ...cells]) => <tr key={id}>{cells.map((cell, index) => <td key={headers[index]}>{cell}</td>)}</tr>)}</tbody></table></div>;
}

function Badge({ value }) {
  const green = ["libre", "Entregado", "Confirmada", "Disponible", "Activa", "Finalizada", "Listo"];
  const red = ["Cancelado", "Cancelada", "fuera de servicio", "No asistió", "Agotado", "Inactiva"];
  const tone = green.includes(value) ? "good" : red.includes(value) ? "muted" : "waiting";
  return <span className={`badge ${tone}`}>{value}</span>;
}

function ChangeState({ name, options, disabled, onChange }) {
  if (!options.length) return "—";
  return <select value="" aria-label={name} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
    <option value="" disabled>Cambiar estado</option>
    {options.map((option) => <option key={option}>{option}</option>)}
  </select>;
}

const formatDate = (value) => value ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";

export function Dashboard({ user, request }) {
  const orderPath = runsKitchen(user.role) ? "/pedidos/pendientes" : "/pedidos";
  const paths = ["/mesas/", "/reservas/historial/"];
  if (seesOrders(user.role)) paths.push(orderPath);
  const data = useData(request, paths);
  const [tables, reservations, orders] = paths.map((path) => data.values[path] || []);
  const stats = [
    { label: "Mesas libres", value: tables.filter((table) => table.estado === "libre").length, icon: FiGrid, path: "/mesas", description: `De ${tables.length} mesas registradas` },
    { label: "Reservas pendientes", value: reservations.filter((item) => item.estado === "Pendiente").length, icon: FiCalendar, path: "/reservas", description: "Por confirmar" },
  ];
  if (orders) stats.unshift({ label: "Pedidos pendientes", value: orders.filter((item) => item.estado === "Pendiente").length, icon: FiClipboard,
    path: "/pedidos", description: user.role === "MESERO" ? "De tus pedidos registrados" : "En la cola de cocina" });
  return <>
    <PageTitle title="Resumen de operación" info={`Hola, ${user.first_name}. Consulta el estado del servicio.`} reload={data.reload} />
    <Feedback data={data} />
    {!data.busy && !data.error && <section className="stats" aria-label="Resumen">
      {stats.map(({ label, value, icon: Icon, path, description }) => <Link className="stat panel" key={path} to={path}>
        <span className="stat-icon"><Icon aria-hidden="true" /></span><span>{label}</span><strong>{value}</strong><small>{description}</small>
      </Link>)}
    </section>}
    {orders?.length > 0 && !data.error && <section className="section">
      <h2>Pedidos recientes</h2>
      <DataTable headers={["Pedido", "Modalidad", "Estado", "Total"]} rows={orders.slice(0, 5).map((row) =>
        [row.id_pedido, `#${row.id_pedido}`, row.modalidad, <Badge value={row.estado} />, money.format(row.total)])} />
    </section>}
  </>;
}

function OrderForm({ tables, products, actions, onSubmit, onClose }) {
  const [mode, setMode] = useState("Mesa");
  return <form className="panel form-panel" onSubmit={onSubmit}>
    <h2>Nuevo pedido presencial</h2>
    <div className="form-grid">
      <label>Modalidad<select name="modalidad" value={mode} onChange={(event) => setMode(event.target.value)}><option>Mesa</option><option>Para llevar</option></select></label>
      {mode === "Mesa" && <label>Mesa<select name="id_mesa" defaultValue="" required><option value="" disabled>Selecciona mesa libre</option>
        {tables.filter((item) => item.estado === "libre").map((item) => <option key={item.id_mesa} value={item.id_mesa}>{item.numero_mesa} · {item.capacidad} personas</option>)}</select></label>}
      <label>Plato<select name="id_plato" required defaultValue=""><option value="" disabled>Selecciona un plato</option>
        {products.map((item) => <option key={item.id} value={item.id}>{item.nombre} · {money.format(item.precio)}</option>)}</select></label>
      <label>Cantidad<input name="cantidad" type="number" min="1" max="50" defaultValue="1" required /></label>
      <label>Método de pago<select name="metodo_pago"><option>Efectivo</option><option>Nequi</option><option>Daviplata</option></select></label>
      <label className="wide">Observaciones<textarea name="observaciones" maxLength="255" rows="2" /></label>
    </div>
    <div className="form-actions"><button type="button" onClick={onClose} disabled={actions.busy} className="secondary">Cerrar</button><button className="primary" disabled={actions.busy}>{actions.busy ? "Guardando…" : "Registrar pedido"}</button></div>
  </form>;
}

export function Orders({ user, request }) {
  const kitchen = runsKitchen(user.role);
  const waiter = user.role === "MESERO";
  const [queue, setQueue] = useState(user.role === "COCINERO");
  const [creating, setCreating] = useState(false);
  const path = queue ? "/pedidos/pendientes" : "/pedidos";
  const data = useData(request, waiter ? [path, "/mesas/", "/productos?solo_disponibles=true"] : [path, "/productos"]);
  const actions = useActions(data.reload);
  const products = data.values[waiter ? "/productos?solo_disponibles=true" : "/productos"] || [];
  const names = new Map(products.map((item) => [item.id, item.nombre]));
  async function add(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      modalidad: form.get("modalidad"),
      id_plato: Number(form.get("id_plato")),
      cantidad: Number(form.get("cantidad")),
      metodo_pago: form.get("metodo_pago"),
      observaciones: form.get("observaciones").trim() || null,
    };
    if (body.modalidad === "Mesa") body.id_mesa = Number(form.get("id_mesa"));
    if (await actions.run(() => request("POST", "/pedidos/local", body), "Pedido registrado.")) setCreating(false);
  }
  return <>
    <PageTitle title="Pedidos" info={waiter ? "Registra y consulta tus pedidos presenciales." : "Consulta los pedidos y actualiza su preparación."} reload={data.reload}
      extra={waiter && <button className="primary" onClick={() => setCreating(true)}><FiPlus aria-hidden="true" /> Nuevo pedido</button>} />
    <Feedback data={data} actions={actions} />
    {creating && <OrderForm tables={data.values["/mesas/"] || []} products={products} onSubmit={add} onClose={() => setCreating(false)} actions={actions} />}
    {kitchen && <div className="tabs" aria-label="Vista de pedidos">
      <button type="button" className={!queue ? "selected" : ""} aria-pressed={!queue} onClick={() => setQueue(false)}>Todos los pedidos</button>
      <button type="button" className={queue ? "selected" : ""} aria-pressed={queue} onClick={() => setQueue(true)}>Pendientes</button>
    </div>}
    {!data.error && <DataTable busy={data.busy} empty="No hay pedidos para esta vista." headers={["Pedido", "Plato", "Modalidad", "Estado", "Total", ...(kitchen ? ["Acción"] : [])]}
      rows={(data.values[path] || []).map((row) => [
        row.id_pedido,
        <><strong>#{row.id_pedido}</strong><small>{formatDate(row.fecha_hora)}</small></>,
        <>{names.get(row.id_plato) || (row.id_plato ? `Plato #${row.id_plato}` : "—")} × {row.cantidad}{row.observaciones && <small>{row.observaciones}</small>}</>,
        <>{row.modalidad}{row.id_mesa && <small>Mesa ID {row.id_mesa}</small>}{row.direccion_entrega && <small>{row.direccion_entrega}</small>}</>,
        <Badge value={row.estado} />,
        money.format(row.total),
        ...(kitchen ? [<ChangeState name={`Estado del pedido ${row.id_pedido}`} options={orderStates[row.estado] || []} disabled={actions.busy || data.busy}
          onChange={(estado) => actions.run(() => request("PATCH", `/pedidos/${row.id_pedido}/status`, { estado }), "Estado del pedido actualizado.")} />] : []),
      ])} />}
  </>;
}

function TableForm({ table, staff, actions, onSubmit, onClose }) {
  return <form className="panel form-panel" onSubmit={onSubmit}>
    <h2>{table ? `Editar mesa ${table.numero_mesa}` : "Registrar mesa"}</h2>
    <div className="form-grid">
      <label>Número de mesa<input name="numero_mesa" defaultValue={table?.numero_mesa} required maxLength="10" /></label>
      <label>Capacidad<input name="capacidad" type="number" required min="1" defaultValue={table?.capacidad || 2} /></label>
      <label>Mesero<select name="mesero_id_mesero" required defaultValue=""><option value="" disabled>Asigna un mesero activo</option>
        {staff.map((user) => <option key={user.id} value={user.id}>{fullName(user)}</option>)}</select></label>
    </div>
    <div className="form-actions"><button type="button" onClick={onClose} disabled={actions.busy} className="secondary">Cerrar</button>
      <button className="primary" disabled={actions.busy || !staff.length}>Guardar mesa</button></div>
    {!staff.length && <p>Registra o activa una cuenta de mesero antes de asignar una mesa.</p>}
  </form>;
}

export function Tables({ user, request }) {
  const admin = isAdmin(user.role);
  const data = useData(request, admin ? ["/mesas/", "/auth/users"] : ["/mesas/"]);
  const actions = useActions(data.reload);
  const [form, setForm] = useState(null);
  const waiters = (data.values["/auth/users"] || []).filter((account) => account.role === "MESERO" && account.is_active);

  async function save(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const body = {
      numero_mesa: values.get("numero_mesa").trim(),
      capacidad: Number(values.get("capacidad")),
      mesero_id_mesero: Number(values.get("mesero_id_mesero")),
    };
    const table = form.table;
    if (await actions.run(() => request(table ? "PUT" : "POST", table ? `/mesas/${table.id_mesa}` : "/mesas/", body), "Mesa guardada.")) setForm(null);
  }
  return <>
    <PageTitle title="Mesas" info="Consulta capacidad y disponibilidad de las mesas." reload={data.reload}
      extra={admin && <button className="primary" onClick={() => setForm({ table: null })}><FiPlus aria-hidden="true" /> Nueva mesa</button>} />
    <Feedback data={data} actions={actions} />
    {form && <TableForm key={form.table?.id_mesa || "new"} table={form.table} staff={waiters} actions={actions} onSubmit={save} onClose={() => setForm(null)} />}
    {!data.error && <DataTable busy={data.busy} empty="Aún no hay mesas registradas." headers={["Mesa", "Capacidad", "Estado", "Cambiar estado", ...(admin ? ["Administrar"] : [])]}
      rows={(data.values["/mesas/"] || []).map((table) => [
        table.id_mesa, <strong>{table.numero_mesa}</strong>, `${table.capacidad} personas`, <Badge value={table.estado} />,
        <ChangeState name={`Estado de mesa ${table.numero_mesa}`} options={tableStates.filter((state) => state !== table.estado && !(table.estado === "fuera de servicio" && state === "ocupado"))}
          disabled={actions.busy || data.busy} onChange={(estado) => actions.run(() => request("PATCH", `/mesas/${table.id_mesa}/estado/`, { estado }), "Estado de la mesa actualizado.")} />,
        ...(admin ? [<div className="row-actions">
          <button className="quiet" disabled={actions.busy} onClick={() => setForm({ table })}>Editar</button>
          <button className="quiet danger" disabled={actions.busy} onClick={() => {
            if (window.confirm(`¿Eliminar la mesa ${table.numero_mesa}?`)) {
              actions.run(() => request("DELETE", `/mesas/${table.id_mesa}`), "Mesa eliminada.");
            }
          }}>Eliminar</button></div>] : []),
      ])} />}
  </>;
}

export function Reservations({ request }) {
  const data = useData(request, ["/reservas/historial/", "/mesas/"]);
  const actions = useActions(data.reload);
  const [state, setState] = useState("");
  const tables = new Map((data.values["/mesas/"] || []).map((item) => [item.id_mesa, item.numero_mesa]));
  const rows = (data.values["/reservas/historial/"] || []).filter((item) => !state || item.estado === state);
  return <>
    <PageTitle title="Reservas" info="Consulta la agenda y confirma la llegada de los clientes." reload={data.reload} />
    <Feedback data={data} actions={actions} />
    <div className="filters"><label>Estado<select value={state} onChange={(event) => setState(event.target.value)}>
      <option value="">Todos</option>{Object.keys(reservationStates).map((value) => <option key={value}>{value}</option>)}</select></label></div>
    {!data.error && <DataTable busy={data.busy} empty="No hay reservas para este estado." headers={["Reserva", "Fecha", "Mesa", "Personas", "Estado", "Acción"]} rows={rows.map((item) => [
      item.id_reserva, <><strong>#{item.id_reserva}</strong><small>Cliente #{item.cliente_id_cliente}</small></>,
      <>{item.fecha}<small>{item.hora.slice(0, 5)}</small></>,
      tables.get(item.mesa_id_mesa) || `ID ${item.mesa_id_mesa}`, item.cantidad_personas, <Badge value={item.estado} />,
      <ChangeState name={`Estado de la reserva ${item.id_reserva}`} options={reservationStates[item.estado] || []} disabled={actions.busy || data.busy}
        onChange={(estado) => actions.run(() => request("PATCH", `/reservas/${item.id_reserva}/estado/`, { estado }), "Reserva actualizada.")} />,
    ])} />}
  </>;
}

export function Catalog({ request }) {
  const data = useData(request, ["/productos", "/categorias"]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const products = (data.values["/productos"] || []).filter((item) =>
    (!category || item.categoria === category) && item.nombre.toLocaleLowerCase("es-CO").includes(search.trim().toLocaleLowerCase("es-CO")),
  );
  return <>
    <PageTitle title="Catálogo" info="Consulta los platos, precios y disponibilidad del menú." reload={data.reload} />
    <Feedback data={data} />
    <div className="filters">
      <label>Buscar plato<span className="search"><FiSearch aria-hidden="true" /><input type="search" placeholder="Nombre del plato" value={search} onChange={(event) => setSearch(event.target.value)} /></span></label>
      <label>Categoría<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Todas</option>
        {(data.values["/categorias"] || []).map((item) => <option key={item.id} value={item.categoria}>{item.nombre}</option>)}</select></label>
    </div>
    {!data.error && <DataTable busy={data.busy} empty="No hay platos que coincidan con los filtros." headers={["Plato", "Categoría", "Precio", "Disponibilidad"]}
      rows={products.map((item) => [item.id, <strong>{item.nombre}</strong>, item.nombre_categoria, money.format(item.precio), <Badge value={item.disponible ? "Disponible" : "Agotado"} />])} />}
  </>;
}

export function Users({ request }) {
  const data = useData(request, ["/auth/users"]);
  const actions = useActions(data.reload);
  const [creating, setCreating] = useState(false);
  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fields = Object.fromEntries(form);
    const body = { ...fields, first_name: fields.first_name.trim(), last_name: fields.last_name.trim(), email: fields.email.trim(), phone: fields.phone.trim() };
    if (await actions.run(() => request("POST", "/auth/users", body), "Cuenta de personal creada.")) setCreating(false);
  }
  return <>
    <PageTitle title="Usuarios" info="Consulta las cuentas registradas y crea accesos para el personal." reload={data.reload}
      extra={<button className="primary" onClick={() => setCreating(true)}><FiPlus aria-hidden="true" /> Nuevo empleado</button>} />
    <Feedback data={data} actions={actions} />
    {creating && <form className="panel form-panel" onSubmit={save}>
      <h2>Nueva cuenta de personal</h2><div className="form-grid">
        <label>Primer nombre<input name="first_name" required maxLength="45" /></label>
        <label>Primer apellido<input name="last_name" required maxLength="45" /></label>
        <label>Correo electrónico<input type="email" name="email" required maxLength="150" /></label>
        <label>Teléfono<input type="tel" name="phone" required maxLength="15" /></label>
        <label>Rol<select name="role">{["MESERO", "COCINERO", "CAJERO", "ADMIN"].map((role) => <option key={role} value={role}>{roleNames[role]}</option>)}</select></label>
        <label>Contraseña<input type="password" name="password" autoComplete="new-password" required minLength="6" maxLength="128" /></label>
      </div><div className="form-actions"><button type="button" className="secondary" onClick={() => setCreating(false)} disabled={actions.busy}>Cerrar</button>
        <button className="primary" disabled={actions.busy}>{actions.busy ? "Guardando…" : "Crear cuenta"}</button></div>
    </form>}
    {!data.error && <DataTable busy={data.busy} empty="Aún no hay cuentas registradas." headers={["Nombre", "Correo", "Rol", "Estado"]}
      rows={(data.values["/auth/users"] || []).map((user) => [user.id, <strong>{fullName(user)}</strong>, user.email, roleNames[user.role] || "Cliente", <Badge value={user.is_active ? "Activa" : "Inactiva"} />])} />}
  </>;
}
