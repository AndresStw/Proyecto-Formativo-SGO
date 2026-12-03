import { useContext, useEffect, useRef, useState } from "react";
import { FiRefreshCw } from "react-icons/fi";
import { errorText } from "./api";
import { OrdersRevision } from "./realtime";

export function useData(request, paths) {
  const [state, setState] = useState({ busy: true, error: "", values: {} });
  const [revision, setRevision] = useState(0);
  const updates = useContext(OrdersRevision);
  const live = paths.some((path) =>
    /^\/pedidos(?:$|\/)|^\/admin\/dashboard$|^\/caja\/reporte$/.test(path),
  )
    ? updates
    : 0;
  const key = JSON.stringify(paths);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, busy: true, error: "" }));
    Promise.all(
      JSON.parse(key).map(async (path) => [
        path,
        await request("GET", path, undefined, controller.signal),
      ]),
    )
      .then((values) => {
        if (!controller.signal.aborted)
          setState({
            busy: false,
            error: "",
            values: Object.fromEntries(values),
          });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ busy: false, error: errorText(error), values: {} });
      });
    return () => controller.abort();
  }, [key, request, revision, live]);

  return { ...state, reload: () => setRevision((count) => count + 1) };
}

export function useActions(reload) {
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

export function PageTitle({ title, info, reload, extra }) {
  return (
    <header className="page-title">
      <div>
        <h1>{title}</h1>
        <p>{info}</p>
      </div>
      <div className="title-actions">
        {extra}
        {reload && (
          <button onClick={reload} className="secondary">
            <FiRefreshCw aria-hidden="true" /> Actualizar
          </button>
        )}
      </div>
    </header>
  );
}

export function Feedback({ data, actions }) {
  return (
    <>
      {data.error && (
        <p className="error" role="alert">
          {data.error}
        </p>
      )}
      {actions?.error && (
        <p className="error" role="alert">
          {actions.error}
        </p>
      )}
      {actions?.notice && (
        <p className="notice" role="status">
          {actions.notice}
        </p>
      )}
      {data.busy && (
        <p className="loading" role="status">
          Cargando datos…
        </p>
      )}
    </>
  );
}

export function DataTable({ headers, rows, empty, busy }) {
  if (!rows.length)
    return busy ? null : <div className="panel empty">{empty}</div>;
  return (
    <div
      className="panel table-wrap"
      role="region"
      aria-label={`Tabla de ${headers[0].toLowerCase()}`}
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            {headers.map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([id, ...cells]) => (
            <tr key={id}>
              {cells.map((cell, index) => (
                <td key={headers[index]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Badge({ value }) {
  const green = [
    "libre",
    "Entregado",
    "Confirmada",
    "Disponible",
    "Activo",
    "Activa",
    "Finalizada",
    "Listo",
    "Pagado",
  ];
  const red = [
    "Cancelado",
    "Cancelada",
    "fuera de servicio",
    "No asistió",
    "Agotado",
    "Inactivo",
    "Inactiva",
    "Stock bajo",
  ];
  const tone = green.includes(value)
    ? "good"
    : red.includes(value)
      ? "muted"
      : "waiting";
  return <span className={`badge ${tone}`}>{value}</span>;
}

export function ChangeState({ name, options, disabled, onChange }) {
  if (!options.length) return "—";
  return (
    <select
      value=""
      aria-label={name}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="" disabled>
        Cambiar estado
      </option>
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}

export const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("es-CO", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";
