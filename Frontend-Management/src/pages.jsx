import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Badge,
  ChangeState,
  DataTable,
  Feedback,
  formatDate,
  PageTitle,
  useActions,
  useData,
} from "./ui";
import {
  FiCalendar,
  FiClipboard,
  FiCreditCard,
  FiGrid,
  FiPlus,
} from "react-icons/fi";
import {
  canServeTables,
  fullName,
  isAdmin,
  isCashier,
  money,
  runsKitchen,
  seesOrders,
} from "./api";

const orderStates = {
  Pendiente: ["En preparación", "Cancelado"],
  "En preparación": ["Listo", "Cancelado"],
  Listo: ["Entregado"],
  Pagado: ["Entregado"],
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
const tableStates = ["libre", "ocupado", "reservada", "fuera de servicio"];

export function Dashboard({ user, request }) {
  const orderPath = runsKitchen(user.role) ? "/pedidos/pendientes" : "/pedidos";
  const serve = canServeTables(user.role);
  const cashier = isCashier(user.role);
  const paths = [];
  if (serve) paths.push("/mesas/", "/reservas/historial/");
  if (seesOrders(user.role)) paths.push(orderPath);
  if (cashier) paths.push("/pedidos/listos");
  const data = useData(request, paths);
  const tables = data.values["/mesas/"] || [];
  const reservations = data.values["/reservas/historial/"] || [];
  const orders = data.values[orderPath] || [];
  const stats = serve
    ? [
        {
          label: "Mesas libres",
          value: tables.filter((table) => table.estado === "libre").length,
          icon: FiGrid,
          path: "/mesas",
          description: `De ${tables.length} mesas registradas`,
        },
        {
          label: "Reservas pendientes",
          value: reservations.filter((item) => item.estado === "Pendiente")
            .length,
          icon: FiCalendar,
          path: "/reservas",
          description: "Por confirmar",
        },
      ]
    : [];
  if (cashier)
    stats.push({
      label: "Pedidos por cobrar",
      value: data.values["/pedidos/listos"]?.length || 0,
      icon: FiCreditCard,
      path: "/caja",
      description: "Listos para registrar el pago",
    });
  if (seesOrders(user.role))
    stats.unshift({
      label: "Pedidos pendientes",
      value: orders.filter((item) => item.estado === "Pendiente").length,
      icon: FiClipboard,
      path: "/pedidos",
      description:
        user.role === "MESERO"
          ? "De tus pedidos registrados"
          : "En la cola de cocina",
    });
  return (
    <>
      <PageTitle
        title="Resumen de operación"
        info={`Hola, ${user.first_name}. Consulta el estado del servicio.`}
        reload={data.reload}
      />
      <Feedback data={data} />
      {!data.busy && !data.error && (
        <section className="stats" aria-label="Resumen">
          {stats.map(({ label, value, icon: Icon, path, description }) => (
            <Link className="stat panel" key={path} to={path}>
              <span className="stat-icon">
                <Icon aria-hidden="true" />
              </span>
              <span>{label}</span>
              <strong>{value}</strong>
              <small>{description}</small>
            </Link>
          ))}
        </section>
      )}
      {orders?.length > 0 && !data.error && (
        <section className="section">
          <h2>
            {runsKitchen(user.role)
              ? "Próximos pedidos de cocina"
              : "Pedidos recientes"}
          </h2>
          <DataTable
            headers={["Pedido", "Modalidad", "Estado", "Total"]}
            rows={orders
              .slice(0, 5)
              .map((row) => [
                row.id_pedido,
                `#${row.id_pedido}`,
                row.modalidad,
                <Badge value={row.estado} />,
                money.format(row.total),
              ])}
          />
        </section>
      )}
    </>
  );
}

function OrderForm({ tables, products, methods, actions, onSubmit, onClose }) {
  const [mode, setMode] = useState("Mesa");
  return (
    <form className="panel form-panel" onSubmit={onSubmit}>
      <h2>Nuevo pedido presencial</h2>
      <div className="form-grid">
        <label>
          Modalidad
          <select
            name="modalidad"
            value={mode}
            onChange={(event) => setMode(event.target.value)}
          >
            <option>Mesa</option>
            <option>Para llevar</option>
          </select>
        </label>
        {mode === "Mesa" && (
          <label>
            Mesa
            <select name="id_mesa" defaultValue="" required>
              <option value="" disabled>
                Selecciona mesa libre
              </option>
              {tables
                .filter((item) => item.estado === "libre")
                .map((item) => (
                  <option key={item.id_mesa} value={item.id_mesa}>
                    {item.numero_mesa} · {item.capacidad} personas
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          Plato
          <select name="id_plato" required defaultValue="">
            <option value="" disabled>
              Selecciona un plato
            </option>
            {products.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nombre} · {money.format(item.precio)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cantidad
          <input
            name="cantidad"
            type="number"
            min="1"
            max="50"
            defaultValue="1"
            required
          />
        </label>
        <label>
          Método de pago
          <select name="metodo_pago" required>
            {methods.map((method) => (
              <option key={method.id}>{method.nombre}</option>
            ))}
          </select>
        </label>
        <label className="wide">
          Observaciones
          <textarea name="observaciones" maxLength="255" rows="2" />
        </label>
      </div>
      <div className="form-actions">
        <button
          type="button"
          onClick={onClose}
          disabled={actions.busy}
          className="secondary"
        >
          Cerrar
        </button>
        <button className="primary" disabled={actions.busy || !methods.length}>
          {actions.busy ? "Guardando…" : "Registrar pedido"}
        </button>
      </div>
    </form>
  );
}

export function Orders({ user, request }) {
  const kitchen = runsKitchen(user.role);
  const waiter = user.role === "MESERO";
  const cook = user.role === "COCINERO";
  const [view, setView] = useState(cook ? "pending" : "all");
  const [creating, setCreating] = useState(false);
  const views = waiter
    ? [
        { key: "all", label: "Mis pedidos", path: "/pedidos" },
        { key: "ready", label: "Listos", path: "/pedidos/listos" },
      ]
    : [
        {
          key: "all",
          label: cook ? "Cola completa" : "Todos los pedidos",
          path: "/pedidos",
        },
        { key: "pending", label: "Pendientes", path: "/pedidos/pendientes" },
        {
          key: "preparing",
          label: "En preparación",
          path: "/pedidos",
          state: "En preparación",
        },
      ];
  const { path, state } = views.find((item) => item.key === view);
  const data = useData(
    request,
    waiter
      ? [path, "/mesas/", "/productos?solo_disponibles=true", "/metodos-pago"]
      : [path, "/productos"],
  );
  const orders = (data.values[path] || []).filter(
    (order) => !state || order.estado === state,
  );
  const actions = useActions(data.reload);
  const products =
    data.values[waiter ? "/productos?solo_disponibles=true" : "/productos"] ||
    [];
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
    if (
      await actions.run(
        () => request("POST", "/pedidos/local", body),
        "Pedido registrado.",
      )
    )
      setCreating(false);
  }
  function changeOrder(row, estado) {
    return actions.run(
      () => request("PATCH", `/pedidos/${row.id_pedido}/status`, { estado }),
      "Estado del pedido actualizado.",
    );
  }

  return (
    <>
      <PageTitle
        title="Pedidos"
        info={
          waiter
            ? "Registra y consulta tus pedidos presenciales."
            : "Consulta los pedidos y actualiza su preparación."
        }
        reload={data.reload}
        extra={
          waiter && (
            <button className="primary" onClick={() => setCreating(true)}>
              <FiPlus aria-hidden="true" /> Nuevo pedido
            </button>
          )
        }
      />
      <Feedback data={data} actions={actions} />
      {creating && (
        <OrderForm
          tables={data.values["/mesas/"] || []}
          products={products}
          methods={data.values["/metodos-pago"] || []}
          onSubmit={add}
          onClose={() => setCreating(false)}
          actions={actions}
        />
      )}
      <div className="tabs" aria-label="Vista de pedidos">
        {views.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            className={view === key ? "selected" : ""}
            aria-pressed={view === key}
            onClick={() => setView(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {cook && !data.error && (
        <>
          <p className="queue-count" role="status">
            {orders.length} pedidos en esta vista
          </p>
          {!data.busy && orders.length === 0 && (
            <p className="panel empty">No hay pedidos para esta vista.</p>
          )}
          <div className="stats kitchen-queue">
            {orders.map((row) => (
              <article className="panel kitchen-card" key={row.id_pedido}>
                <div className="row-actions">
                  <strong>Pedido #{row.id_pedido}</strong>
                  <Badge value={row.estado} />
                </div>
                <h2>
                  {names.get(row.id_plato) || `Plato #${row.id_plato}`} ×{" "}
                  {row.cantidad}
                </h2>
                <p>
                  {row.modalidad}
                  {row.id_mesa ? ` · Mesa ID ${row.id_mesa}` : ""}
                </p>
                {row.observaciones && <p>{row.observaciones}</p>}
                <small>{formatDate(row.fecha_hora)}</small>
                <button
                  className="primary"
                  disabled={data.busy || actions.busy}
                  onClick={() =>
                    changeOrder(
                      row,
                      row.estado === "Pendiente" ? "En preparación" : "Listo",
                    )
                  }
                >
                  {row.estado === "Pendiente"
                    ? "Iniciar preparación"
                    : "Marcar listo"}
                </button>
              </article>
            ))}
          </div>
        </>
      )}
      {!cook && !data.error && (
        <DataTable
          busy={data.busy}
          empty="No hay pedidos para esta vista."
          headers={[
            "Pedido",
            "Plato",
            "Modalidad",
            "Estado",
            "Total",
            ...(kitchen ? ["Acción"] : []),
          ]}
          rows={orders.map((row) => [
            row.id_pedido,
            <>
              <strong>#{row.id_pedido}</strong>
              <small>{formatDate(row.fecha_hora)}</small>
            </>,
            <>
              {names.get(row.id_plato) ||
                (row.id_plato ? `Plato #${row.id_plato}` : "—")}{" "}
              × {row.cantidad}
              {row.observaciones && <small>{row.observaciones}</small>}
            </>,
            <>
              {row.modalidad}
              {row.id_mesa && <small>Mesa ID {row.id_mesa}</small>}
              {row.direccion_entrega && <small>{row.direccion_entrega}</small>}
            </>,
            <Badge value={row.estado} />,
            money.format(row.total),
            ...(kitchen
              ? [
                  <ChangeState
                    name={`Estado del pedido ${row.id_pedido}`}
                    options={orderStates[row.estado] || []}
                    disabled={actions.busy || data.busy}
                    onChange={(estado) => changeOrder(row, estado)}
                  />,
                ]
              : []),
          ])}
        />
      )}
    </>
  );
}

function TableForm({ table, staff, actions, onSubmit, onClose }) {
  return (
    <form className="panel form-panel" onSubmit={onSubmit}>
      <h2>{table ? `Editar mesa ${table.numero_mesa}` : "Registrar mesa"}</h2>
      <div className="form-grid">
        <label>
          Número de mesa
          <input
            name="numero_mesa"
            defaultValue={table?.numero_mesa}
            required
            maxLength="10"
          />
        </label>
        <label>
          Capacidad
          <input
            name="capacidad"
            type="number"
            required
            min="1"
            defaultValue={table?.capacidad || 2}
          />
        </label>
        <label>
          Mesero
          <select
            name="mesero_id_mesero"
            required
            defaultValue={table?.mesero_id_mesero ?? ""}
          >
            <option value="" disabled>
              Asigna un mesero activo
            </option>
            {staff.map((user) => (
              <option key={user.id} value={user.id}>
                {fullName(user)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="form-actions">
        <button
          type="button"
          onClick={onClose}
          disabled={actions.busy}
          className="secondary"
        >
          Cerrar
        </button>
        <button className="primary" disabled={actions.busy || !staff.length}>
          Guardar mesa
        </button>
      </div>
      {!staff.length && (
        <p>Registra o activa una cuenta de mesero antes de asignar una mesa.</p>
      )}
    </form>
  );
}

export function Tables({ user, request }) {
  const admin = isAdmin(user.role);
  const data = useData(
    request,
    admin ? ["/mesas/", "/auth/users"] : ["/mesas/"],
  );
  const actions = useActions(data.reload);
  const [form, setForm] = useState(null);
  const waiters = (data.values["/auth/users"] || []).filter(
    (account) => account.role === "MESERO" && account.is_active,
  );

  async function save(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const body = {
      numero_mesa: values.get("numero_mesa").trim(),
      capacidad: Number(values.get("capacidad")),
      mesero_id_mesero: Number(values.get("mesero_id_mesero")),
    };
    const table = form.table;
    if (
      await actions.run(
        () =>
          request(
            table ? "PUT" : "POST",
            table ? `/mesas/${table.id_mesa}` : "/mesas/",
            body,
          ),
        "Mesa guardada.",
      )
    )
      setForm(null);
  }
  return (
    <>
      <PageTitle
        title="Mesas"
        info="Consulta capacidad y disponibilidad de las mesas."
        reload={data.reload}
        extra={
          admin && (
            <button
              className="primary"
              onClick={() => setForm({ table: null })}
            >
              <FiPlus aria-hidden="true" /> Nueva mesa
            </button>
          )
        }
      />
      <Feedback data={data} actions={actions} />
      {form && (
        <TableForm
          key={form.table?.id_mesa || "new"}
          table={form.table}
          staff={waiters}
          actions={actions}
          onSubmit={save}
          onClose={() => setForm(null)}
        />
      )}
      {!data.error && (
        <DataTable
          busy={data.busy}
          empty="Aún no hay mesas registradas."
          headers={[
            "Mesa",
            "Capacidad",
            "Estado",
            "Cambiar estado",
            ...(admin ? ["Administrar"] : []),
          ]}
          rows={(data.values["/mesas/"] || []).map((table) => [
            table.id_mesa,
            <strong>{table.numero_mesa}</strong>,
            `${table.capacidad} personas`,
            <Badge value={table.estado} />,
            <ChangeState
              name={`Estado de mesa ${table.numero_mesa}`}
              options={tableStates.filter(
                (state) =>
                  state !== table.estado &&
                  !(
                    table.estado === "fuera de servicio" &&
                    ["ocupado", "reservada"].includes(state)
                  ),
              )}
              disabled={actions.busy || data.busy}
              onChange={(estado) =>
                actions.run(
                  () =>
                    request("PATCH", `/mesas/${table.id_mesa}/estado/`, {
                      estado,
                    }),
                  "Estado de la mesa actualizado.",
                )
              }
            />,
            ...(admin
              ? [
                  <div className="row-actions">
                    <button
                      className="quiet"
                      disabled={actions.busy}
                      onClick={() => setForm({ table })}
                    >
                      Editar
                    </button>
                    <button
                      className="quiet danger"
                      disabled={actions.busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Eliminar la mesa ${table.numero_mesa}?`,
                          )
                        ) {
                          actions.run(
                            () => request("DELETE", `/mesas/${table.id_mesa}`),
                            "Mesa eliminada.",
                          );
                        }
                      }}
                    >
                      Eliminar
                    </button>
                  </div>,
                ]
              : []),
          ])}
        />
      )}
    </>
  );
}

export function Reservations({ request }) {
  const data = useData(request, ["/reservas/historial/", "/mesas/"]);
  const actions = useActions(data.reload);
  const [state, setState] = useState("");
  const tables = new Map(
    (data.values["/mesas/"] || []).map((item) => [
      item.id_mesa,
      item.numero_mesa,
    ]),
  );
  const rows = (data.values["/reservas/historial/"] || []).filter(
    (item) => !state || item.estado === state,
  );
  return (
    <>
      <PageTitle
        title="Reservas"
        info="Consulta la agenda y confirma la llegada de los clientes."
        reload={data.reload}
      />
      <Feedback data={data} actions={actions} />
      <div className="filters">
        <label>
          Estado
          <select
            value={state}
            onChange={(event) => setState(event.target.value)}
          >
            <option value="">Todos</option>
            {Object.keys(reservationStates).map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      {!data.error && (
        <DataTable
          busy={data.busy}
          empty="No hay reservas para este estado."
          headers={["Reserva", "Fecha", "Mesa", "Personas", "Estado", "Acción"]}
          rows={rows.map((item) => [
            item.id_reserva,
            <>
              <strong>#{item.id_reserva}</strong>
              <small>Cliente #{item.cliente_id_cliente}</small>
            </>,
            <>
              {item.fecha}
              <small>{item.hora.slice(0, 5)}</small>
            </>,
            tables.get(item.mesa_id_mesa) || `ID ${item.mesa_id_mesa}`,
            item.cantidad_personas,
            <Badge value={item.estado} />,
            <ChangeState
              name={`Estado de la reserva ${item.id_reserva}`}
              options={reservationStates[item.estado] || []}
              disabled={actions.busy || data.busy}
              onChange={(estado) =>
                actions.run(
                  () =>
                    request("PATCH", `/reservas/${item.id_reserva}/estado/`, {
                      estado,
                    }),
                  "Reserva actualizada.",
                )
              }
            />,
          ])}
        />
      )}
    </>
  );
}

export function Cashier({ request }) {
  const path = "/pedidos/listos";
  const data = useData(request, [
    path,
    "/productos",
    "/metodos-pago",
    "/caja/reporte",
  ]);
  const report = data.values["/caja/reporte"];
  const closed = Boolean(report?.cerrada_en);
  const methods = data.values["/metodos-pago"] || [];
  const actions = useActions(data.reload);
  const products = new Map(
    (data.values["/productos"] || []).map((item) => [item.id, item.nombre]),
  );

  function pay(event, order) {
    event.preventDefault();
    const method = new FormData(event.currentTarget).get("metodo_pago");
    if (
      window.confirm(
        `¿Registrar ${money.format(order.total)} por ${method} para el pedido #${order.id_pedido}?`,
      )
    ) {
      actions.run(
        () =>
          request("POST", `/pedidos/${order.id_pedido}/pagar`, {
            metodo_pago: method,
          }),
        `Pago del pedido #${order.id_pedido} registrado.`,
      );
    }
  }

  function closeRegister() {
    if (
      window.confirm(
        "¿Cerrar la caja del día? Los cobros se reanudarán el próximo día operativo.",
      )
    ) {
      actions.run(
        () => request("POST", "/caja/cierre"),
        "Caja del día cerrada.",
      );
    }
  }

  return (
    <>
      <PageTitle
        title="Caja"
        info="Cobra pedidos listos o entregados que aún no tienen una venta."
        reload={data.reload}
        extra={
          report &&
          !closed && (
            <button
              className="secondary"
              disabled={closed || actions.busy || data.busy}
              onClick={closeRegister}
            >
              Cerrar caja del día
            </button>
          )
        }
      />
      <Feedback data={data} actions={actions} />
      {report && (
        <section className="stats cashier-report" aria-label="Reporte de caja">
          <div className="panel stat">
            <span>Ventas del {report.fecha}</span>
            <strong>{money.format(report.ventas.total)}</strong>
            <small>{report.ventas.cantidad} cobros</small>
          </div>
          <div className="panel stat">
            <span>Estado de caja</span>
            <strong>{closed ? "Cerrada" : "Abierta"}</strong>
            {closed && <small>{formatDate(report.cerrada_en)}</small>}
          </div>
        </section>
      )}
      {!data.error && (
        <DataTable
          busy={data.busy}
          empty="No hay pedidos listos para cobrar."
          headers={["Pedido", "Plato", "Modalidad", "Estado", "Total", "Pago"]}
          rows={(data.values[path] || []).map((order) => [
            order.id_pedido,
            <>
              <strong>#{order.id_pedido}</strong>
              <small>{formatDate(order.fecha_hora)}</small>
            </>,
            <>
              {products.get(order.id_plato) || `Plato #${order.id_plato}`} ×{" "}
              {order.cantidad}
            </>,
            order.modalidad,
            <Badge value={order.estado} />,
            money.format(order.total),
            <form
              className="payment-form"
              onSubmit={(event) => pay(event, order)}
            >
              <select
                name="metodo_pago"
                defaultValue={
                  methods.some((method) => method.nombre === order.metodo_pago)
                    ? order.metodo_pago
                    : ""
                }
                required
                aria-label={`Método de pago del pedido ${order.id_pedido}`}
                disabled={closed || actions.busy || data.busy}
              >
                <option value="" disabled>
                  Selecciona método
                </option>
                {methods.map((method) => (
                  <option key={method.id}>{method.nombre}</option>
                ))}
              </select>
              <button
                className="primary"
                disabled={
                  closed || actions.busy || data.busy || !methods.length
                }
              >
                Cobrar
              </button>
            </form>,
          ])}
        />
      )}
    </>
  );
}
