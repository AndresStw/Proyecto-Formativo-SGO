import { useState } from "react";
import { Link } from "react-router-dom";
import { FiPlus, FiSearch } from "react-icons/fi";
import { fullName, isAdmin, money, roleNames } from "./api";
import { confirmAction } from "./feedback";
import {
  imagenPlaceholder,
  mostrarImagenDeRespaldo,
  resolverImagen,
  rutasImagenes,
} from "../../Frontend-Customer/src/utils/imagenes";
import { Badge, DataTable, Feedback, formatDate, PageTitle, useActions, useData } from "./ui";
import { MobileEditor, MobilePagination, MobileSections, mobilePageSize, useMobileLayout, useMobilePage } from "./mobileLayout";

function ProductFields({ product, categories }) {
  const [image, setImage] = useState(product?.imagen ?? "");
  return <>
    <label>Nombre<input name="nombre" required maxLength="45" defaultValue={product?.nombre} /></label>
    <label>Categoría<select name="id_categoria" required defaultValue={product?.id_categoria || ""}>
      <option value="" disabled>Selecciona una categoría</option>
      {categories.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
    </select></label>
    <label>Precio<input name="precio" type="number" min="0.01" step="0.01" required defaultValue={product?.precio} /></label>
    <label>Tiempo de preparación<input name="tiempo" maxLength="20" defaultValue={product?.tiempo ?? ""} /></label>
    <label>Calorías<input name="calorias" type="number" min="0" defaultValue={product?.calorias ?? ""} /></label>
    <label>Disponibilidad<select name="disponible" defaultValue={String(product?.disponible ?? true)}>
      <option value="true">Disponible</option><option value="false">Inactivo</option>
    </select></label>
    <label className="wide">Imagen del plato
      <input name="imagen" maxLength="255" list="catalog-image-assets" value={image}
        onChange={(event) => setImage(event.target.value)} />
      <datalist id="catalog-image-assets">{rutasImagenes.map((ruta) => <option key={ruta} value={ruta} />)}</datalist>
      <span className="image-preview">
        <img className="product-photo" src={resolverImagen(image) || imagenPlaceholder} alt="" onError={mostrarImagenDeRespaldo} />
        <small>Elige un recurso del catálogo o pega la URL de la foto.</small>
      </span>
    </label>
    <label className="wide">Descripción<textarea name="descripcion" rows="3" maxLength="4000" defaultValue={product?.descripcion ?? ""} /></label>
  </>;
}

export function Catalog({ user, request }) {
  const data = useData(request, ["/productos", "/categorias"]);
  const actions = useActions(data.reload);
  const admin = isAdmin(user.role);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [availability, setAvailability] = useState("");
  const [selected, setSelected] = useState([]);
  const [form, setForm] = useState(null);
  const categories = data.values["/categorias"] || [];
  const products = (data.values["/productos"] || []).filter((item) =>
    (!category || item.categoria === category) &&
    (!availability || String(item.disponible) === availability) &&
    item.nombre.toLocaleLowerCase("es-CO").includes(search.trim().toLocaleLowerCase("es-CO")),
  );
  const activeProducts = products.filter((item) => item.disponible);
  const selectedVisible = activeProducts.filter((item) => selected.includes(item.id));

  function toggleProduct(id) {
    setSelected((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]);
  }

  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const product = form.type === "product";
    const path = product ? "/productos" : "/categorias";
    const body = product ? {
      nombre: fields.nombre.trim(), id_categoria: Number(fields.id_categoria), precio: fields.precio,
      disponible: fields.disponible === "true", tiempo: fields.tiempo.trim() || null,
      calorias: fields.calorias === "" ? null : Number(fields.calorias),
      imagen: fields.imagen.trim() || null, descripcion: fields.descripcion.trim() || null,
    } : { nombre: fields.nombre.trim() };
    if (await actions.run(
      () => request(form.item ? "PUT" : "POST", form.item ? `${path}/${form.item.id}` : path, body),
      product ? "Plato guardado." : "Categoría guardada.",
    )) {
      if (!product) setCategory("");
      setForm(null);
    }
  }

  async function deactivate(items) {
    if (!items.length || actions.busy) return;
    const text = items.length === 1
      ? "Se retirará del menú: " + items[0].nombre
      : "Se retirarán " + items.length + " platos seleccionados del menú.";
    if (!await confirmAction(text, "Inactivar")) return;
    const productos = items.map((item) => item.id);
    if (await actions.run(
      () => request("PATCH", "/productos/inactivar", { productos }),
      items.length === 1 ? "Plato inactivado." : "Platos inactivados.",
    )) setSelected([]);
  }

  return <>
    <PageTitle title="Catálogo" info={admin ? "Administra los platos y categorías que consulta Customer." : "Consulta platos, precios y disponibilidad."}
      reload={data.reload} extra={admin && <>
        <button className="secondary" disabled={actions.busy} onClick={() => setForm({ type: "category" })}>Nueva categoría</button>
        <button className="primary" disabled={!categories.length || actions.busy} onClick={() => setForm({ type: "product" })}>Nuevo plato</button>
      </>} />
    <Feedback data={data} actions={actions} />
    {form && <MobileEditor onClose={() => setForm(null)} busy={actions.busy} error={actions.error}>
      <form className="form-panel panel" key={`${form.type}-${form.item?.id || "new"}`} onSubmit={save}>
        <h2>{form.item ? "Editar" : "Registrar"} {form.type === "product" ? "plato" : "categoría"}</h2>
        <div className="form-grid">
          {form.type === "product" ? <ProductFields product={form.item} categories={categories} /> :
            <label>Nombre<input name="nombre" required maxLength="45" defaultValue={form.item?.nombre} /></label>}
        </div>
        <div className="form-actions">
          <button className="secondary" type="button" disabled={actions.busy} onClick={() => setForm(null)}>Cerrar</button>
          <button className="primary" disabled={actions.busy}>Guardar</button>
        </div>
      </form>
    </MobileEditor>}
    <MobileSections label="Secciones del catálogo" sections={[
      { name: "Platos", content: <>
        <div className="filters">
          <label>Buscar plato<span className="search"><FiSearch aria-hidden="true" /><input type="search" value={search}
            onChange={(event) => { setSearch(event.target.value); setSelected([]); }} /></span></label>
          <label>Categoría<select value={category} onChange={(event) => { setCategory(event.target.value); setSelected([]); }}>
            <option value="">Todas</option>
            {categories.map((item) => <option key={item.id} value={item.categoria}>{item.nombre}</option>)}</select></label>
          <label>Disponibilidad<select value={availability} onChange={(event) => { setAvailability(event.target.value); setSelected([]); }}>
            <option value="">Todos</option><option value="true">Disponibles</option><option value="false">Inactivos</option>
          </select></label>
        </div>
        {admin && activeProducts.length > 0 && <div className="bulk-actions">
          <button className="secondary" type="button" disabled={actions.busy}
            onClick={() => setSelected(selectedVisible.length === activeProducts.length ? [] : activeProducts.map((item) => item.id))}>
            {selectedVisible.length === activeProducts.length ? "Limpiar selección" : "Seleccionar disponibles"}
          </button>
          <button className="secondary danger" type="button" disabled={!selectedVisible.length || actions.busy}
            onClick={() => deactivate(selectedVisible)}>
            Inactivar selección ({selectedVisible.length})
          </button>
        </div>}
        {!data.error && <DataTable mobileFilter={JSON.stringify([search, category, availability])} mobileSummary="Precio"
          busy={data.busy} empty="No hay platos que coincidan con los filtros."
          headers={["Plato", "Categoría", "Precio", "Disponibilidad", ...(admin ? ["Acción"] : [])]}
          rows={products.map((item) => [
            item.id,
            <div className="catalog-product">
              <img className="product-photo" loading="lazy" src={resolverImagen(item.imagen) || imagenPlaceholder} alt=""
                onError={mostrarImagenDeRespaldo} />
              {admin && item.disponible ? <label className="select-row">
                <input type="checkbox" disabled={actions.busy} checked={selected.includes(item.id)}
                  aria-label={"Seleccionar " + item.nombre} onChange={() => toggleProduct(item.id)} />
                <strong>{item.nombre}</strong>
              </label> : <strong>{item.nombre}</strong>}
            </div>, item.nombre_categoria, money.format(item.precio),
            <Badge value={item.disponible ? "Disponible" : "Inactivo"} />,
            ...(admin ? [<div className="row-actions">
              <button className="quiet" disabled={actions.busy} onClick={() => setForm({ type: "product", item })}>Editar</button>
              {item.disponible && <button className="quiet danger" disabled={actions.busy} onClick={() => deactivate([item])}>Inactivar</button>}
            </div>] : []),
          ])} />}
      </> },
      ...(admin ? [{ name: "Categorías", content: <>
        {!data.error && <section className="section">
          <h2>Categorías del menú</h2>
          <DataTable busy={data.busy} empty="No hay categorías." headers={["Categoría", "Acción"]}
            rows={categories.map((item) => [item.id, item.nombre,
              <button className="quiet" disabled={actions.busy} onClick={() => setForm({ type: "category", item })}>Editar</button>,
            ])} />
        </section>}
      </> }] : []),
    ]} />
  </>;
}

export function Users({ user, request }) {
  const data = useData(request, ["/auth/users"]);
  const actions = useActions(data.reload);
  const [form, setForm] = useState(null);
  const [search, setSearch] = useState("");
  const [roleTarget, setRoleTarget] = useState(null);
  const account = form?.account;
  const superAdmin = user.role === "SUPER_ADMIN";
  const staffRoles = ["MESERO", "COCINERO", "CAJERO", "ADMIN"];
  const accounts = (data.values["/auth/users"] || []).filter((item) =>
    Object.hasOwn(roleNames, item.role) &&
    (item.email + " " + fullName(item)).toLowerCase().includes(search.trim().toLowerCase()),
  );

  function canManage(target) {
    return target.id !== user.id && target.role !== "SUPER_ADMIN" &&
      (target.role !== "ADMIN" || user.role === "SUPER_ADMIN");
  }

  async function save(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    for (const field of ["first_name", "last_name", "email", "phone", "address"]) {
      body[field] = body[field].trim();
    }
    if (account && !body.phone) delete body.phone;
    body.address ||= null;
    if (await actions.run(
      () => request(account ? "PUT" : "POST", account ? `/auth/users/${account.id}` : "/auth/users", body),
      account ? "Cuenta actualizada." : "Cuenta de personal creada.",
    )) setForm(null);
  }

  async function changeRole(event) {
    event.preventDefault();
    const role = new FormData(event.currentTarget).get("role");
    if (role === roleTarget.role) return;
    if (!await confirmAction("El cambio cerrará las sesiones abiertas de este empleado.", "Cambiar rol")) return;
    if (await actions.run(
      () => request("PATCH", "/auth/users/" + roleTarget.id + "/role", { role }),
      "Rol actualizado. El empleado puede iniciar sesión nuevamente.",
    )) setRoleTarget(null);
  }

  async function toggle(account) {
    if (account.is_active && !await confirmAction("Se desactivará la cuenta de " + fullName(account) + ".", "Desactivar")) return;
    actions.run(
      () => request(account.is_active ? "DELETE" : "PATCH", `/auth/users/${account.id}${account.is_active ? "" : "/activar"}`),
      account.is_active ? "Cuenta desactivada." : "Cuenta activada.",
    );
  }

  return <>
    <PageTitle title="Personal" info="Busca empleados del restaurante por nombre o correo." reload={data.reload}
      extra={<button className="primary" disabled={actions.busy} onClick={() => { setRoleTarget(null); setForm({}); }}>
        <FiPlus aria-hidden="true" /> Nuevo empleado
      </button>} />
    <Feedback data={data} actions={actions} />
    <div className="filters">
      <label>Buscar empleado<input type="search" placeholder="Nombre o correo" value={search}
        onChange={(event) => setSearch(event.target.value)} /></label>
    </div>
    {roleTarget && <MobileEditor onClose={() => setRoleTarget(null)} busy={actions.busy} error={actions.error}>
      <form className="panel form-panel" key={roleTarget.id} onSubmit={changeRole}>
        <h2>Cambiar rol de {fullName(roleTarget)}</h2>
        <label>Rol del restaurante<select name="role" defaultValue={roleTarget.role} disabled={actions.busy}>
          {staffRoles.map((role) => <option key={role} value={role}>{roleNames[role]}</option>)}
        </select></label>
        <div className="form-actions">
          <button type="button" className="secondary" disabled={actions.busy} onClick={() => setRoleTarget(null)}>Cerrar</button>
          <button className="primary" disabled={actions.busy}>Guardar rol</button>
        </div>
      </form>
    </MobileEditor>}
    {form && <MobileEditor onClose={() => setForm(null)} busy={actions.busy} error={actions.error}>
      <form className="panel form-panel" key={account?.id || "new"} onSubmit={save}>
        <h2>{account ? "Editar cuenta" : "Nueva cuenta de personal"}</h2><div className="form-grid">
          <label>Primer nombre<input name="first_name" required maxLength="45" defaultValue={account?.first_name} /></label>
          <label>Primer apellido<input name="last_name" required maxLength="45" defaultValue={account?.last_name} /></label>
          <label>Correo electrónico<input type="email" name="email" required maxLength="150" defaultValue={account?.email} /></label>
          <label>Teléfono<input type="tel" name="phone" required={!account || Boolean(account.phone)} maxLength="15" defaultValue={account?.phone ?? ""} /></label>
          <label>Dirección<input name="address" maxLength="255" defaultValue={account?.address ?? ""} /></label>
          {!account && <>
            <label>Rol<select name="role">{staffRoles.map((role) => <option key={role} value={role}>{roleNames[role]}</option>)}</select></label>
            <label>Contraseña<input type="password" name="password" autoComplete="new-password" required minLength="6" maxLength="128" /></label>
          </>}
        </div><div className="form-actions"><button type="button" className="secondary" onClick={() => setForm(null)} disabled={actions.busy}>Cerrar</button>
          <button className="primary" disabled={actions.busy}>{account ? "Guardar cambios" : "Crear cuenta"}</button></div>
      </form>
    </MobileEditor>}
    {!data.error && <DataTable mobileFilter={search} mobileSummary="Rol" busy={data.busy}
      empty="No hay empleados que coincidan con la búsqueda." headers={["Nombre", "Correo", "Rol", "Estado", "Acción"]}
      rows={accounts.map((account) => [
        account.id, <strong>{fullName(account)}</strong>, account.email, roleNames[account.role],
        <Badge value={account.is_active ? "Activa" : "Inactiva"} />,
        canManage(account) ? <div className="row-actions">
          <button className="quiet" disabled={actions.busy} onClick={() => { setRoleTarget(null); setForm({ account }); }}>Editar</button>
          {superAdmin && <button className="quiet" disabled={actions.busy}
            onClick={() => { setForm(null); setRoleTarget(account); }}>Cambiar rol</button>}
          <button className={`quiet ${account.is_active ? "danger" : ""}`} disabled={actions.busy} onClick={() => toggle(account)}>
            {account.is_active ? "Desactivar" : "Activar"}
          </button>
        </div> : "—",
      ])} />}
  </>;
}

export function AdminDashboard({ request }) {
  const path = "/admin/dashboard";
  const data = useData(request, [path], 30000);
  const dashboard = data.values[path];
  return <>
    <PageTitle title="Resumen de Administración" info={dashboard ? `Operación del ${dashboard.fecha} · Hora de Cali` : "Consulta la operación del restaurante."} reload={data.reload} />
    <Feedback data={data} />
    {dashboard && <>
      <section className="stats" aria-label="Indicadores">
        <Link to="/reportes" className="panel stat"><span>Ventas del día</span><strong>{money.format(dashboard.ventas.total)}</strong><small>{dashboard.ventas.cantidad} cobros</small></Link>
        <Link to="/pedidos" className="panel stat"><span>Pedidos activos</span><strong>{dashboard.pedidos_activos}</strong></Link>
        <Link to="/reservas" className="panel stat"><span>Reservas del día</span><strong>{dashboard.reservas_del_dia}</strong></Link>
      </section>
      <section className="section">
        <h2>Alertas de inventario</h2>
        {dashboard.alertas_stock === null ? <p>El inventario compartido aún no está configurado.</p> :
          <DataTable headers={["Insumo", "Existencia", "Mínimo", "Estado"]} empty="Los insumos están por encima del mínimo."
            rows={dashboard.alertas_stock.map((item) => [
              item.idInsumo, item.nombre, `${item.stockActual} ${item.unidadMedida}`, item.stockMinimo,
              <Badge value="Stock bajo" />,
            ])} />}
        <p className="section"><Link to="/inventario" className="secondary">Abrir inventario</Link></p>
      </section>
    </>}
  </>;
}

export function Reports({ request }) {
  const [date, setDate] = useState("");
  const path = `/admin/reportes/ventas${date ? `?fecha=${date}` : ""}`;
  const data = useData(request, [path]);
  const report = data.values[path];
  return <>
    <PageTitle title="Reportes de ventas" info="Consulta los cobros del día y el total de ventas del mes." reload={data.reload} />
    <div className="filters"><label>Fecha<input type="date" value={date || report?.fecha || ""} onChange={(event) => setDate(event.target.value)} /></label></div>
    <Feedback data={data} />
    {report && <div className="stats">
      <div className="panel stat"><span>Ventas del día</span><strong>{money.format(report.dia.total)}</strong><small>{report.dia.cantidad} cobros</small></div>
      <div className="panel stat"><span>Ventas del mes</span><strong>{money.format(report.mes.total)}</strong><small>{report.mes.cantidad} cobros</small></div>
    </div>}
  </>;
}

export function AccessHistory({ request }) {
  const mobile = useMobileLayout();
  return <AccessRecords key={String(mobile)} request={request} mobile={mobile} />;
}

function AccessRecords({ request, mobile }) {
  const [offset, setOffset] = useState(0);
  const size = mobile ? mobilePageSize : 50;
  const path = `/admin/auditoria/accesos?offset=${offset}${mobile ? "&limite=" + (size + 1) : ""}`;
  const data = useData(request, [path]);
  const sessions = data.values[path] || [];
  const visible = mobile ? sessions.slice(0, size) : sessions;
  return <>
    <PageTitle title="Historial de accesos" info="Consulta las cuentas que iniciaron sesión y la fecha del ingreso." reload={data.reload} />
    <Feedback data={data} />
    {mobile && !data.busy && <MobilePagination start={offset} end={offset + visible.length} label="accesos"
      hasPrevious={offset > 0} hasNext={sessions.length > size}
      previous={() => setOffset(offset - size)} next={() => setOffset(offset + size)} />}
    {!data.error && <DataTable headers={["Usuario", "Correo", "Fecha de ingreso"]} empty="No hay accesos en esta página."
      mobileFilter={offset} mobileSummary="Fecha de ingreso" busy={data.busy}
      rows={visible.map((item) => [item.id, item.usuario_id, item.correo, formatDate(item.fecha)])} />}
    {!mobile &&
      <div className="form-actions">
        <button className="secondary" disabled={data.busy || offset === 0} onClick={() => setOffset(offset - size)}>Anterior</button>
        <button className="secondary" disabled={data.busy || sessions.length < size} onClick={() => setOffset(offset + size)}>Siguiente</button>
      </div>}
  </>;
}

export function Inventory({ request }) {
  const stockPath = "/inventario/insumos";
  const listPath = stockPath + "?incluir_inactivos=true";
  const alertsPath = "/inventario/alertas";
  const movesPath = "/inventario/movimientos";
  const data = useData(request, [listPath, alertsPath, movesPath], 30000);
  const actions = useActions(data.reload);
  const [form, setForm] = useState(null);
  const [movementType, setMovementType] = useState("Entrada");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("activos");
  const stock = data.values[listPath] || [];
  const activeStock = stock.filter((item) => item.activo);
  const alerts = new Set((data.values[alertsPath] || []).map((item) => item.idInsumo));
  const visibleStock = stock.filter((item) =>
    item.nombre.toLowerCase().includes(search.trim().toLowerCase()) &&
    (filter === "todos" || (filter === "activos" && item.activo) ||
      (filter === "inactivos" && !item.activo) ||
      (filter === "bajo" && alerts.has(item.idInsumo))),
  );
  const names = new Map(stock.map((item) => [item.idInsumo, item.nombre]));

  async function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const moving = form.type === "movement";
    const editing = form.type === "edit";
    const body = moving ? {
      ...fields,
      idInsumo: Number(fields.idInsumo),
      observacion: fields.observacion.trim() || null,
    } : {
      ...fields,
      nombre: fields.nombre.trim(),
      unidadMedida: fields.unidadMedida.trim(),
    };
    const path = moving ? movesPath : editing ? `${stockPath}/${form.item.idInsumo}` : stockPath;
    const notice = moving ? "Movimiento registrado." : "Insumo guardado.";
    if (await actions.run(() => request(editing ? "PATCH" : "POST", path, body), notice)) setForm(null);
  }

  function openMovement(item) {
    setMovementType("Entrada");
    setForm({ type: "movement", item });
  }

  async function changeAvailability(item) {
    if (item.activo && !await confirmAction("Se archivará " + item.nombre + ". Se conserva su historial.", "Archivar")) return;
    const path = stockPath + "/" + item.idInsumo;
    await actions.run(
      () => request(item.activo ? "DELETE" : "PATCH", item.activo ? path : path + "/activar"),
      item.activo ? "Insumo archivado." : "Insumo reactivado.",
    );
  }

  return <>
    <PageTitle title="Inventario" info="Consulta existencias, alertas y movimientos. Los datos se actualizan automáticamente." reload={data.reload}
      extra={<>
        <button className="secondary" disabled={!activeStock.length || actions.busy || data.busy} onClick={() => openMovement()}>Nuevo movimiento</button>
        <button className="primary" disabled={actions.busy || data.busy || Boolean(data.error)} onClick={() => setForm({ type: "create" })}>
          <FiPlus aria-hidden="true" /> Nuevo insumo
        </button>
      </>} />
    <Feedback data={data} actions={actions} />
    {form && <MobileEditor onClose={() => setForm(null)} busy={actions.busy} error={actions.error}>
      <form className="panel form-panel" key={form.type + ":" + (form.item?.idInsumo ?? "nuevo")} onSubmit={save}>
        <h2>{{ movement: "Registrar movimiento", edit: "Editar insumo", create: "Registrar insumo" }[form.type]}</h2>
        <div className="form-grid">
          {form.type === "movement" ? <>
            <label>Insumo<select name="idInsumo" defaultValue={form.item?.idInsumo ?? ""} required>
              <option value="" disabled>Selecciona un insumo</option>
              {activeStock.map((item) => <option key={item.idInsumo} value={item.idInsumo}>{item.nombre} · {item.stockActual} {item.unidadMedida}</option>)}
            </select></label>
            <label>Tipo<select name="tipoMovimiento" value={movementType} onChange={(event) => setMovementType(event.target.value)}>
              <option>Entrada</option><option>Salida</option><option>Ajuste</option>
            </select></label>
            <label>{movementType === "Ajuste" ? "Nueva existencia total" : "Cantidad"}<input name="cantidad" type="number" step="0.01" min={movementType === "Ajuste" ? 0 : 0.01} required /></label>
            <label className="wide">Observación<textarea name="observacion" maxLength="255" rows="2" /></label>
          </> : <>
            <label>Nombre<input name="nombre" minLength="2" maxLength="100" defaultValue={form.item?.nombre} required /></label>
            <label>Unidad de medida<input name="unidadMedida" maxLength="50" defaultValue={form.item?.unidadMedida} required /></label>
            {form.type === "create" && <label>Existencia inicial<input name="stockActual" type="number" step="0.01" min="0" defaultValue="0" required /></label>}
            <label>Existencia mínima<input name="stockMinimo" type="number" step="0.01" min="0" defaultValue={form.item?.stockMinimo ?? 0} required /></label>
          </>}
        </div>
        <div className="form-actions">
          <button className="secondary" type="button" disabled={actions.busy} onClick={() => setForm(null)}>Cerrar</button>
          <button className="primary" disabled={actions.busy || data.busy}>Guardar</button>
        </div>
      </form>
    </MobileEditor>}
    {(!data.error || data.values[listPath]) && <>
      <MobileSections label="Secciones del inventario" sections={[
        { name: "Existencias", content: <>
          <h2 className="section-title">Existencias</h2>
          <div className="filters">
            <label>Buscar insumo<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
            <label>Estado<select value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="activos">Activos</option><option value="bajo">Stock bajo</option>
              <option value="inactivos">Archivados</option><option value="todos">Todos</option>
            </select></label>
          </div>
          <DataTable mobileFilter={JSON.stringify([search, filter])} mobileSummary="Existencia" busy={data.busy}
            empty="No hay insumos para estos filtros." headers={["Insumo", "Existencia", "Mínimo", "Estado", "Acción"]}
            rows={visibleStock.map((item) => [
              item.idInsumo,
              <strong>{item.nombre}</strong>,
              `${item.stockActual} ${item.unidadMedida}`,
              `${item.stockMinimo} ${item.unidadMedida}`,
              <Badge value={!item.activo ? "Inactivo" : alerts.has(item.idInsumo) ? "Stock bajo" : "Disponible"} />,
              <div className="row-actions">
                {item.activo && <>
                  <button className="quiet" disabled={actions.busy || data.busy} onClick={() => setForm({ type: "edit", item })}>Editar</button>
                  <button className="quiet" disabled={actions.busy || data.busy} onClick={() => openMovement(item)}>Movimiento</button>
                </>}
                <button className={item.activo ? "quiet danger" : "quiet"} disabled={actions.busy || data.busy}
                  onClick={() => changeAvailability(item)}>{item.activo ? "Archivar" : "Reactivar"}</button>
              </div>,
            ])} />
        </> },
        { name: "Movimientos", content:
          <section className="section">
            <h2>Historial de movimientos</h2>
            <DataTable mobileSummary="Cantidad" busy={data.busy} empty="Todavía no hay movimientos." headers={["Insumo", "Tipo", "Cantidad", "Fecha", "Observación"]}
              rows={(data.values[movesPath] || []).map((move) => [
                move.idMovimiento,
                names.get(move.idInsumo) || `Insumo #${move.idInsumo}`,
                move.tipoMovimiento,
                move.cantidad,
                formatDate(move.fecha),
                move.observacion || "—",
              ])} />
          </section>
        },
      ]} />
    </>}
  </>;
}

export function PaymentMethods({ request }) {
  const path = "/admin/metodos-pago";
  const data = useData(request, [path]);
  const actions = useActions(data.reload);
  const [creating, setCreating] = useState(false);

  async function save(event) {
    event.preventDefault();
    const nombre = new FormData(event.currentTarget).get("nombre").trim();
    if (await actions.run(() => request("POST", path, { nombre }), "Método registrado.")) setCreating(false);
  }

  async function toggle(item) {
    if (item.activo && !await confirmAction("Se desactivará " + item.nombre + " para nuevos pedidos y cobros.", "Desactivar")) return;
    actions.run(
      () => request("PATCH", `${path}/${item.id}`, { activo: !item.activo }),
      item.activo ? "Método desactivado." : "Método activado.",
    );
  }

  return <>
    <PageTitle title="Métodos de pago" info="Controla qué medios aparecen al registrar pedidos y cobros." reload={data.reload}
      extra={<button className="primary" disabled={actions.busy} onClick={() => setCreating(true)}>Nuevo método</button>} />
    <Feedback data={data} actions={actions} />
    {creating && <MobileEditor onClose={() => setCreating(false)} busy={actions.busy} error={actions.error}>
      <form className="panel form-panel" onSubmit={save}>
        <label>Nombre<input name="nombre" required maxLength="45" /></label>
        <div className="form-actions">
          <button type="button" className="secondary" disabled={actions.busy} onClick={() => setCreating(false)}>Cerrar</button>
          <button className="primary" disabled={actions.busy}>Guardar</button>
        </div>
      </form>
    </MobileEditor>}
    {!data.error && <DataTable busy={data.busy} empty="No hay métodos registrados." headers={["Método", "Estado", "Acción"]} rows={
      (data.values[path] || []).map((item) => [
        item.id, item.nombre, <Badge value={item.activo ? "Activo" : "Inactivo"} />,
        <button className={`quiet ${item.activo ? "danger" : ""}`} disabled={actions.busy} onClick={() => toggle(item)}>
          {item.activo ? "Desactivar" : "Activar"}
        </button>,
      ])
    } />}
  </>;
}

function fechaDelRestaurante() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Bogota" }).format(new Date());
}

function DailyMenuSelection({ published, products, busy, saving, save }) {
  const mobile = useMobileLayout();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [onlySelected, setOnlySelected] = useState(false);
  const [pending, setPending] = useState(null);
  const selected = new Set(published);
  if (pending?.base === published) {
    if (pending.checked) selected.add(pending.id);
    else selected.delete(pending.id);
  }
  const categories = [...new Set(products.map((item) => item.nombre_categoria).filter(Boolean))];
  const search = query.trim().toLocaleLowerCase("es-CO");
  const matching = products.filter((item) =>
    (!category || item.nombre_categoria === category)
    && (!onlySelected || selected.has(item.id))
    && item.nombre.toLocaleLowerCase("es-CO").includes(search),
  );
  const pagination = useMobilePage(matching.length, JSON.stringify([search, category, onlySelected]));
  const visible = mobile ? matching.slice(pagination.start, pagination.end) : products;
  const count = products.filter((item) => selected.has(item.id)).length;

  async function toggle(id, checked) {
    const change = { id, checked, base: published };
    setPending(change);
    if (!await save(id, checked)) setPending((current) => current === change ? null : current);
  }

  return <section className="panel form-panel daily-menu-panel" aria-labelledby="daily-options">
    <h2 id="daily-options">Platos del día</h2>
    <p className="daily-menu-summary" role="status">
      {saving ? "Guardando selección…" : count + (count === 1 ? " plato seleccionado" : " platos seleccionados")}
    </p>
    {products.length > 0 && mobile && <div className="filters daily-filters">
      <label>Buscar plato<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <label>Categoría<select value={category} onChange={(event) => setCategory(event.target.value)}>
        <option value="">Todas</option>
        {categories.map((name) => <option key={name}>{name}</option>)}
      </select></label>
      <button type="button" className="secondary" aria-pressed={onlySelected} onClick={() => setOnlySelected(!onlySelected)}>
        Seleccionados
      </button>
    </div>}
    {mobile && <MobilePagination {...pagination} label="platos del día" />}
    {visible.length > 0 && <div className="form-grid daily-menu-options">
      {visible.map((item) => <label className="menu-choice" key={item.id}>
        <input type="checkbox" checked={selected.has(item.id)} disabled={busy}
          onChange={(event) => toggle(item.id, event.target.checked)} />
        <span>{item.nombre}</span>
      </label>)}
    </div>}
    {!products.length && <p>Activa platos en <Link className="secondary" to="/catalogo">Catálogo</Link> para añadirlos al menú.</p>}
    {products.length > 0 && !visible.length && <p className="empty">No hay platos para estos filtros.</p>}
  </section>;
}

export function DailyMenu({ request }) {
  const [day, setDay] = useState(fechaDelRestaurante);
  const path = "/admin/menu-diario/" + day;
  const data = useData(request, [path, "/productos"], 30000);
  const actions = useActions(data.reload);
  const published = data.values[path]?.productos;
  const products = (data.values["/productos"] || []).filter((item) => item.disponible);

  return <>
    <PageTitle title="Menú diario"
      info="Cada selección se guarda y se publica automáticamente para la fecha elegida."
      reload={data.reload} />
    <div className="filters daily-date"><label>Fecha<input type="date" value={day} disabled={actions.busy}
      onChange={(event) => setDay(event.target.value || fechaDelRestaurante())} /></label></div>
    <Feedback data={data} actions={actions} />
    {published && <DailyMenuSelection key={day} published={published} products={products}
      saving={actions.busy} busy={actions.busy || data.busy}
      save={(producto, incluir) => actions.run(
        () => request("PATCH", path, { producto, incluir }),
        "Menú actualizado.",
      )} />}
  </>;
}
