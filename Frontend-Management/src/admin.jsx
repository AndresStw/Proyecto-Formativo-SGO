import { useState } from "react";
import { Link } from "react-router-dom";
import { FiPlus, FiSearch } from "react-icons/fi";
import { fullName, isAdmin, money, roleNames } from "./api";
import {
  Badge,
  DataTable,
  Feedback,
  formatDate,
  PageTitle,
  useActions,
  useData,
} from "./ui";

function ProductFields({ product, categories }) {
  return (
    <>
      <label>
        Nombre
        <input
          name="nombre"
          required
          maxLength="45"
          defaultValue={product?.nombre}
        />
      </label>
      <label>
        Categoría
        <select
          name="id_categoria"
          required
          defaultValue={product?.id_categoria || ""}
        >
          <option value="" disabled>
            Selecciona una categoría
          </option>
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>
      </label>
      <label>
        Precio
        <input
          name="precio"
          type="number"
          min="0.01"
          step="0.01"
          required
          defaultValue={product?.precio}
        />
      </label>
      <label>
        Tiempo de preparación
        <input
          name="tiempo"
          maxLength="20"
          defaultValue={product?.tiempo ?? ""}
        />
      </label>
      <label>
        Calorías
        <input
          name="calorias"
          type="number"
          min="0"
          defaultValue={product?.calorias ?? ""}
        />
      </label>
      <label>
        Disponibilidad
        <select
          name="disponible"
          defaultValue={String(product?.disponible ?? true)}
        >
          <option value="true">Disponible</option>
          <option value="false">Inactivo</option>
        </select>
      </label>
      <label className="wide">
        Imagen (ruta del recurso)
        <input
          name="imagen"
          maxLength="255"
          defaultValue={product?.imagen ?? ""}
        />
      </label>
      <label className="wide">
        Descripción
        <textarea
          name="descripcion"
          rows="3"
          maxLength="4000"
          defaultValue={product?.descripcion ?? ""}
        />
      </label>
    </>
  );
}

export function Catalog({ user, request }) {
  const data = useData(request, ["/productos", "/categorias"]);
  const actions = useActions(data.reload);
  const admin = isAdmin(user.role);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [form, setForm] = useState(null);
  const categories = data.values["/categorias"] || [];
  const products = (data.values["/productos"] || []).filter(
    (item) =>
      (!category || item.categoria === category) &&
      item.nombre
        .toLocaleLowerCase("es-CO")
        .includes(search.trim().toLocaleLowerCase("es-CO")),
  );

  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const product = form.type === "product";
    const path = product ? "/productos" : "/categorias";
    const body = product
      ? {
          nombre: fields.nombre.trim(),
          id_categoria: Number(fields.id_categoria),
          precio: fields.precio,
          disponible: fields.disponible === "true",
          tiempo: fields.tiempo.trim() || null,
          calorias: fields.calorias === "" ? null : Number(fields.calorias),
          imagen: fields.imagen.trim() || null,
          descripcion: fields.descripcion.trim() || null,
        }
      : { nombre: fields.nombre.trim() };
    if (
      await actions.run(
        () =>
          request(
            form.item ? "PUT" : "POST",
            form.item ? `${path}/${form.item.id}` : path,
            body,
          ),
        product ? "Plato guardado." : "Categoría guardada.",
      )
    ) {
      if (!product) setCategory("");
      setForm(null);
    }
  }

  function deactivate(item) {
    if (window.confirm(`¿Inactivar el plato ${item.nombre}?`)) {
      actions.run(
        () => request("DELETE", `/productos/${item.id}`),
        "Plato inactivado.",
      );
    }
  }

  return (
    <>
      <PageTitle
        title="Catálogo"
        info={
          admin
            ? "Administra los platos y categorías que consulta Customer."
            : "Consulta platos, precios y disponibilidad."
        }
        reload={data.reload}
        extra={
          admin && (
            <>
              <button
                className="secondary"
                disabled={actions.busy}
                onClick={() => setForm({ type: "category" })}
              >
                Nueva categoría
              </button>
              <button
                className="primary"
                disabled={!categories.length || actions.busy}
                onClick={() => setForm({ type: "product" })}
              >
                Nuevo plato
              </button>
            </>
          )
        }
      />
      <Feedback data={data} actions={actions} />
      {form && (
        <form
          className="form-panel panel"
          key={`${form.type}-${form.item?.id || "new"}`}
          onSubmit={save}
        >
          <h2>
            {form.item ? "Editar" : "Registrar"}{" "}
            {form.type === "product" ? "plato" : "categoría"}
          </h2>
          <div className="form-grid">
            {form.type === "product" ? (
              <ProductFields product={form.item} categories={categories} />
            ) : (
              <label>
                Nombre
                <input
                  name="nombre"
                  required
                  maxLength="45"
                  defaultValue={form.item?.nombre}
                />
              </label>
            )}
          </div>
          <div className="form-actions">
            <button
              className="secondary"
              type="button"
              disabled={actions.busy}
              onClick={() => setForm(null)}
            >
              Cerrar
            </button>
            <button className="primary" disabled={actions.busy}>
              Guardar
            </button>
          </div>
        </form>
      )}
      <div className="filters">
        <label>
          Buscar plato
          <span className="search">
            <FiSearch aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </span>
        </label>
        <label>
          Categoría
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">Todas</option>
            {categories.map((item) => (
              <option key={item.id} value={item.categoria}>
                {item.nombre}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!data.error && (
        <DataTable
          busy={data.busy}
          empty="No hay platos que coincidan con los filtros."
          headers={[
            "Plato",
            "Categoría",
            "Precio",
            "Disponibilidad",
            ...(admin ? ["Acción"] : []),
          ]}
          rows={products.map((item) => [
            item.id,
            <strong>{item.nombre}</strong>,
            item.nombre_categoria,
            money.format(item.precio),
            <Badge value={item.disponible ? "Disponible" : "Inactivo"} />,
            ...(admin
              ? [
                  <div className="row-actions">
                    <button
                      className="quiet"
                      disabled={actions.busy}
                      onClick={() => setForm({ type: "product", item })}
                    >
                      Editar
                    </button>
                    {item.disponible && (
                      <button
                        className="quiet danger"
                        disabled={actions.busy}
                        onClick={() => deactivate(item)}
                      >
                        Inactivar
                      </button>
                    )}
                  </div>,
                ]
              : []),
          ])}
        />
      )}
      {admin && !data.error && (
        <section className="section">
          <h2>Categorías del menú</h2>
          <DataTable
            busy={data.busy}
            empty="No hay categorías."
            headers={["Categoría", "Acción"]}
            rows={categories.map((item) => [
              item.id,
              item.nombre,
              <button
                className="quiet"
                disabled={actions.busy}
                onClick={() => setForm({ type: "category", item })}
              >
                Editar
              </button>,
            ])}
          />
        </section>
      )}
    </>
  );
}

export function Users({ user, request }) {
  const data = useData(request, ["/auth/users"]);
  const actions = useActions(data.reload);
  const [form, setForm] = useState(null);
  const account = form?.account;

  function canManage(target) {
    return (
      target.id !== user.id &&
      target.role !== "SUPER_ADMIN" &&
      (target.role !== "ADMIN" || user.role === "SUPER_ADMIN")
    );
  }

  async function save(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    for (const field of [
      "first_name",
      "last_name",
      "email",
      "phone",
      "address",
    ]) {
      body[field] = body[field].trim();
    }
    if (account && !body.phone) delete body.phone;
    body.address ||= null;
    if (
      await actions.run(
        () =>
          request(
            account ? "PUT" : "POST",
            account ? `/auth/users/${account.id}` : "/auth/users",
            body,
          ),
        account ? "Cuenta actualizada." : "Cuenta de personal creada.",
      )
    )
      setForm(null);
  }

  function toggle(account) {
    if (
      account.is_active &&
      !window.confirm(`¿Desactivar la cuenta de ${fullName(account)}?`)
    )
      return;
    actions.run(
      () =>
        request(
          account.is_active ? "DELETE" : "PATCH",
          `/auth/users/${account.id}${account.is_active ? "" : "/activar"}`,
        ),
      account.is_active ? "Cuenta desactivada." : "Cuenta activada.",
    );
  }

  return (
    <>
      <PageTitle
        title="Usuarios"
        info="Gestiona cuentas y accesos del personal y de clientes."
        reload={data.reload}
        extra={
          <button
            className="primary"
            disabled={actions.busy}
            onClick={() => setForm({})}
          >
            <FiPlus aria-hidden="true" /> Nuevo empleado
          </button>
        }
      />
      <Feedback data={data} actions={actions} />
      {form && (
        <form
          className="panel form-panel"
          key={account?.id || "new"}
          onSubmit={save}
        >
          <h2>{account ? "Editar cuenta" : "Nueva cuenta de personal"}</h2>
          <div className="form-grid">
            <label>
              Primer nombre
              <input
                name="first_name"
                required
                maxLength="45"
                defaultValue={account?.first_name}
              />
            </label>
            <label>
              Primer apellido
              <input
                name="last_name"
                required
                maxLength="45"
                defaultValue={account?.last_name}
              />
            </label>
            <label>
              Correo electrónico
              <input
                type="email"
                name="email"
                required
                maxLength="150"
                defaultValue={account?.email}
              />
            </label>
            <label>
              Teléfono
              <input
                type="tel"
                name="phone"
                required={!account || Boolean(account.phone)}
                maxLength="15"
                defaultValue={account?.phone ?? ""}
              />
            </label>
            <label>
              Dirección
              <input
                name="address"
                maxLength="255"
                defaultValue={account?.address ?? ""}
              />
            </label>
            {!account && (
              <>
                <label>
                  Rol
                  <select name="role">
                    {["MESERO", "COCINERO", "CAJERO", "ADMIN"].map((role) => (
                      <option key={role} value={role}>
                        {roleNames[role]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Contraseña
                  <input
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    required
                    minLength="6"
                    maxLength="128"
                  />
                </label>
              </>
            )}
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setForm(null)}
              disabled={actions.busy}
            >
              Cerrar
            </button>
            <button className="primary" disabled={actions.busy}>
              {account ? "Guardar cambios" : "Crear cuenta"}
            </button>
          </div>
        </form>
      )}
      {!data.error && (
        <DataTable
          busy={data.busy}
          empty="Aún no hay cuentas registradas."
          headers={["Nombre", "Correo", "Rol", "Estado", "Acción"]}
          rows={(data.values["/auth/users"] || []).map((account) => [
            account.id,
            <strong>{fullName(account)}</strong>,
            account.email,
            roleNames[account.role] || "Cliente",
            <Badge value={account.is_active ? "Activa" : "Inactiva"} />,
            canManage(account) ? (
              <div className="row-actions">
                <button
                  className="quiet"
                  disabled={actions.busy}
                  onClick={() => setForm({ account })}
                >
                  Editar
                </button>
                <button
                  className={`quiet ${account.is_active ? "danger" : ""}`}
                  disabled={actions.busy}
                  onClick={() => toggle(account)}
                >
                  {account.is_active ? "Desactivar" : "Activar"}
                </button>
              </div>
            ) : (
              "—"
            ),
          ])}
        />
      )}
    </>
  );
}

export function AdminDashboard({ request }) {
  const path = "/admin/dashboard";
  const data = useData(request, [path]);
  const dashboard = data.values[path];
  return (
    <>
      <PageTitle
        title="Resumen de Administración"
        info={
          dashboard
            ? `Operación del ${dashboard.fecha} · Hora de Cali`
            : "Consulta la operación del restaurante."
        }
        reload={data.reload}
      />
      <Feedback data={data} />
      {dashboard && (
        <>
          <section className="stats" aria-label="Indicadores">
            <Link to="/reportes" className="panel stat">
              <span>Ventas del día</span>
              <strong>{money.format(dashboard.ventas.total)}</strong>
              <small>{dashboard.ventas.cantidad} cobros</small>
            </Link>
            <Link to="/pedidos" className="panel stat">
              <span>Pedidos activos</span>
              <strong>{dashboard.pedidos_activos}</strong>
            </Link>
            <Link to="/reservas" className="panel stat">
              <span>Reservas del día</span>
              <strong>{dashboard.reservas_del_dia}</strong>
            </Link>
          </section>
          <section className="section">
            <h2>Alertas de inventario</h2>
            {dashboard.alertas_stock === null ? (
              <p>El inventario compartido aún no está configurado.</p>
            ) : (
              <DataTable
                headers={["Insumo", "Existencia", "Mínimo", "Estado"]}
                empty="Los insumos están por encima del mínimo."
                rows={dashboard.alertas_stock.map((item) => [
                  item.idInsumo,
                  item.nombre,
                  `${item.stockActual} ${item.unidadMedida}`,
                  item.stockMinimo,
                  <Badge value="Stock bajo" />,
                ])}
              />
            )}
            <p className="section">
              <Link to="/inventario" className="secondary">
                Abrir inventario
              </Link>
            </p>
          </section>
        </>
      )}
    </>
  );
}

export function Reports({ request }) {
  const [date, setDate] = useState("");
  const path = `/admin/reportes/ventas${date ? `?fecha=${date}` : ""}`;
  const data = useData(request, [path]);
  const report = data.values[path];
  return (
    <>
      <PageTitle
        title="Reportes de ventas"
        info="Consulta los cobros del día y el total de ventas del mes."
        reload={data.reload}
      />
      <div className="filters">
        <label>
          Fecha
          <input
            type="date"
            value={date || report?.fecha || ""}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
      </div>
      <Feedback data={data} />
      {report && (
        <div className="stats">
          <div className="panel stat">
            <span>Ventas del día</span>
            <strong>{money.format(report.dia.total)}</strong>
            <small>{report.dia.cantidad} cobros</small>
          </div>
          <div className="panel stat">
            <span>Ventas del mes</span>
            <strong>{money.format(report.mes.total)}</strong>
            <small>{report.mes.cantidad} cobros</small>
          </div>
        </div>
      )}
    </>
  );
}

export function AccessHistory({ request }) {
  const [offset, setOffset] = useState(0);
  const path = `/admin/auditoria/accesos?offset=${offset}`;
  const data = useData(request, [path]);
  const sessions = data.values[path] || [];
  return (
    <>
      <PageTitle
        title="Historial de accesos"
        info="Consulta las cuentas que iniciaron sesión y la fecha del ingreso."
        reload={data.reload}
      />
      <Feedback data={data} />
      {!data.error && (
        <DataTable
          headers={["Usuario", "Correo", "Fecha de ingreso"]}
          empty="No hay accesos en esta página."
          busy={data.busy}
          rows={sessions.map((item) => [
            item.id,
            item.usuario_id,
            item.correo,
            formatDate(item.fecha),
          ])}
        />
      )}
      <div className="form-actions">
        <button
          className="secondary"
          disabled={data.busy || offset === 0}
          onClick={() => setOffset(offset - 50)}
        >
          Anterior
        </button>
        <button
          className="secondary"
          disabled={data.busy || sessions.length < 50}
          onClick={() => setOffset(offset + 50)}
        >
          Siguiente
        </button>
      </div>
    </>
  );
}

export function Inventory({ request }) {
  const stockPath = "/inventario/insumos";
  const alertsPath = "/inventario/alertas";
  const movesPath = "/inventario/movimientos";
  const data = useData(request, [stockPath, alertsPath, movesPath]);
  const actions = useActions(data.reload);
  const [form, setForm] = useState(null);
  const [movementType, setMovementType] = useState("Entrada");
  const stock = data.values[stockPath] || [];
  const alerts = new Set(
    (data.values[alertsPath] || []).map((item) => item.idInsumo),
  );
  const names = new Map(stock.map((item) => [item.idInsumo, item.nombre]));

  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const moving = form.type === "movement";
    const editing = form.type === "edit";
    const body = moving
      ? {
          ...fields,
          idInsumo: Number(fields.idInsumo),
          observacion: fields.observacion.trim() || null,
        }
      : {
          ...fields,
          nombre: fields.nombre.trim(),
          unidadMedida: fields.unidadMedida.trim(),
        };
    const path = moving
      ? movesPath
      : editing
        ? `${stockPath}/${form.item.idInsumo}`
        : stockPath;
    const notice = moving ? "Movimiento registrado." : "Insumo guardado.";
    if (
      await actions.run(
        () => request(editing ? "PATCH" : "POST", path, body),
        notice,
      )
    )
      setForm(null);
  }

  function openMovement() {
    setMovementType("Entrada");
    setForm({ type: "movement" });
  }

  return (
    <>
      <PageTitle
        title="Inventario"
        info="Consulta existencias y registra movimientos de insumos."
        reload={data.reload}
        extra={
          <>
            <button
              className="secondary"
              disabled={!stock.length || actions.busy || data.busy}
              onClick={openMovement}
            >
              Nuevo movimiento
            </button>
            <button
              className="primary"
              disabled={actions.busy || data.busy || Boolean(data.error)}
              onClick={() => setForm({ type: "create" })}
            >
              <FiPlus aria-hidden="true" /> Nuevo insumo
            </button>
          </>
        }
      />
      <Feedback data={data} actions={actions} />
      {form && (
        <form
          className="panel form-panel"
          key={form.item?.idInsumo || form.type}
          onSubmit={save}
        >
          <h2>
            {
              {
                movement: "Registrar movimiento",
                edit: "Editar insumo",
                create: "Registrar insumo",
              }[form.type]
            }
          </h2>
          <div className="form-grid">
            {form.type === "movement" ? (
              <>
                <label>
                  Insumo
                  <select name="idInsumo" defaultValue="" required>
                    <option value="" disabled>
                      Selecciona un insumo
                    </option>
                    {stock.map((item) => (
                      <option key={item.idInsumo} value={item.idInsumo}>
                        {item.nombre} · {item.stockActual} {item.unidadMedida}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Tipo
                  <select
                    name="tipoMovimiento"
                    value={movementType}
                    onChange={(event) => setMovementType(event.target.value)}
                  >
                    <option>Entrada</option>
                    <option>Salida</option>
                    <option>Ajuste</option>
                  </select>
                </label>
                <label>
                  {movementType === "Ajuste"
                    ? "Nueva existencia total"
                    : "Cantidad"}
                  <input
                    name="cantidad"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                  />
                </label>
                <label className="wide">
                  Observación
                  <textarea name="observacion" maxLength="255" rows="2" />
                </label>
              </>
            ) : (
              <>
                <label>
                  Nombre
                  <input
                    name="nombre"
                    minLength="2"
                    maxLength="100"
                    defaultValue={form.item?.nombre}
                    required
                  />
                </label>
                <label>
                  Unidad de medida
                  <input
                    name="unidadMedida"
                    maxLength="50"
                    defaultValue={form.item?.unidadMedida}
                    required
                  />
                </label>
                {form.type === "create" && (
                  <label>
                    Existencia inicial
                    <input
                      name="stockActual"
                      type="number"
                      step="0.01"
                      min="0"
                      defaultValue="0"
                      required
                    />
                  </label>
                )}
                <label>
                  Existencia mínima
                  <input
                    name="stockMinimo"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={form.item?.stockMinimo ?? 0}
                    required
                  />
                </label>
              </>
            )}
          </div>
          <div className="form-actions">
            <button
              className="secondary"
              type="button"
              disabled={actions.busy}
              onClick={() => setForm(null)}
            >
              Cerrar
            </button>
            <button className="primary" disabled={actions.busy || data.busy}>
              Guardar
            </button>
          </div>
        </form>
      )}
      {!data.error && (
        <>
          <h2 className="section-title">Existencias</h2>
          <DataTable
            busy={data.busy}
            empty="Aún no hay insumos activos."
            headers={["Insumo", "Existencia", "Mínimo", "Estado", "Acción"]}
            rows={stock.map((item) => [
              item.idInsumo,
              <strong>{item.nombre}</strong>,
              `${item.stockActual} ${item.unidadMedida}`,
              `${item.stockMinimo} ${item.unidadMedida}`,
              <Badge
                value={alerts.has(item.idInsumo) ? "Stock bajo" : "Disponible"}
              />,
              <button
                className="quiet"
                disabled={actions.busy || data.busy}
                onClick={() => setForm({ type: "edit", item })}
              >
                Editar
              </button>,
            ])}
          />
          <section className="section">
            <h2>Historial de movimientos</h2>
            <DataTable
              busy={data.busy}
              empty="Todavía no hay movimientos."
              headers={["Insumo", "Tipo", "Cantidad", "Fecha", "Observación"]}
              rows={(data.values[movesPath] || []).map((move) => [
                move.idMovimiento,
                names.get(move.idInsumo) || `Insumo #${move.idInsumo}`,
                move.tipoMovimiento,
                move.cantidad,
                formatDate(move.fecha),
                move.observacion || "—",
              ])}
            />
          </section>
        </>
      )}
    </>
  );
}

export function PaymentMethods({ request }) {
  const path = "/admin/metodos-pago";
  const data = useData(request, [path]);
  const actions = useActions(data.reload);
  const [creating, setCreating] = useState(false);

  async function save(event) {
    event.preventDefault();
    const nombre = new FormData(event.currentTarget).get("nombre").trim();
    if (
      await actions.run(
        () => request("POST", path, { nombre }),
        "Método registrado.",
      )
    )
      setCreating(false);
  }

  function toggle(item) {
    if (
      item.activo &&
      !window.confirm(
        `¿Desactivar ${item.nombre} para nuevos pedidos y cobros?`,
      )
    )
      return;
    actions.run(
      () => request("PATCH", `${path}/${item.id}`, { activo: !item.activo }),
      item.activo ? "Método desactivado." : "Método activado.",
    );
  }

  return (
    <>
      <PageTitle
        title="Métodos de pago"
        info="Controla qué medios aparecen al registrar pedidos y cobros."
        reload={data.reload}
        extra={
          <button
            className="primary"
            disabled={actions.busy}
            onClick={() => setCreating(true)}
          >
            Nuevo método
          </button>
        }
      />
      <Feedback data={data} actions={actions} />
      {creating && (
        <form className="panel form-panel" onSubmit={save}>
          <label>
            Nombre
            <input name="nombre" required maxLength="45" />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="secondary"
              disabled={actions.busy}
              onClick={() => setCreating(false)}
            >
              Cerrar
            </button>
            <button className="primary" disabled={actions.busy}>
              Guardar
            </button>
          </div>
        </form>
      )}
      {!data.error && (
        <DataTable
          busy={data.busy}
          empty="No hay métodos registrados."
          headers={["Método", "Estado", "Acción"]}
          rows={(data.values[path] || []).map((item) => [
            item.id,
            item.nombre,
            <Badge value={item.activo ? "Activo" : "Inactivo"} />,
            <button
              className={`quiet ${item.activo ? "danger" : ""}`}
              disabled={actions.busy}
              onClick={() => toggle(item)}
            >
              {item.activo ? "Desactivar" : "Activar"}
            </button>,
          ])}
        />
      )}
    </>
  );
}

function fechaDelRestaurante() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Bogota",
  }).format(new Date());
}

export function DailyMenu({ request }) {
  const [day, setDay] = useState(fechaDelRestaurante);
  const path = `/admin/menu-diario/${day}`;
  const data = useData(request, [path, "/productos"]);
  const actions = useActions(data.reload);
  const [selectionError, setSelectionError] = useState("");
  const published = data.values[path]?.productos;
  const products = data.values["/productos"] || [];

  function publish(event) {
    event.preventDefault();
    const selected = new FormData(event.currentTarget)
      .getAll("platos")
      .map(Number);
    if (!selected.length) {
      setSelectionError("Selecciona al menos un plato.");
      return;
    }
    setSelectionError("");
    actions.run(
      () => request("PUT", path, { productos: selected }),
      "Menú publicado.",
    );
  }

  return (
    <>
      <PageTitle
        title="Menú diario"
        info="Elige los platos que aparecerán en Customer para la fecha seleccionada."
        reload={data.reload}
      />
      <div className="filters">
        <label>
          Fecha
          <input
            type="date"
            value={day}
            disabled={actions.busy}
            onChange={(event) => {
              setDay(event.target.value || fechaDelRestaurante());
              setSelectionError("");
            }}
          />
        </label>
      </div>
      <Feedback data={data} actions={actions} />
      {selectionError && (
        <p className="error" role="alert">
          {selectionError}
        </p>
      )}
      {published && !data.busy && (
        <form className="panel form-panel" key={day} onSubmit={publish}>
          <h2>
            {published.length ? "Editar menú publicado" : "Seleccionar platos"}
          </h2>
          {products.length ? (
            <div className="form-grid">
              {products.map((item) => (
                <label className="menu-choice" key={item.id}>
                  <input
                    type="checkbox"
                    name="platos"
                    value={item.id}
                    defaultChecked={published.includes(item.id)}
                  />
                  <span>
                    {item.nombre}
                    {item.disponible ? "" : " (inactivo)"}
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <p>Registra platos en Catálogo para publicar el menú.</p>
          )}
          <div className="form-actions">
            <button
              className="primary"
              disabled={!products.length || actions.busy}
            >
              Publicar menú
            </button>
          </div>
        </form>
      )}
    </>
  );
}
