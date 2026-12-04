import { useContext, useEffect, useId, useRef, useState } from "react";
import { FiChevronDown, FiRefreshCw } from "react-icons/fi";
import { errorText } from "./api";
import { OrdersRevision } from "./realtime";
import { showErrorReport } from "./feedback";
import { MobilePagination, useMobileLayout, useMobilePage } from "./mobileLayout";

export function useData(request, paths, refreshMs = 0) {
  const [state, setState] = useState({ busy: true, error: "", values: {} });
  const [revision, setRevision] = useState(0);
  const updates = useContext(OrdersRevision);
  const live = paths.some((path) =>
    /^\/pedidos(?:$|\/)|^\/admin\/dashboard$|^\/caja\/reporte$/.test(path),
  ) ? updates : 0;
  const key = JSON.stringify(paths);

  useEffect(() => {
    const controller = new AbortController();
    const paths = JSON.parse(key);
    let pending = false;

    async function load(silent = false) {
      if (pending || controller.signal.aborted) return;
      pending = true;
      if (!silent) setState((previous) => ({ ...previous, busy: true, error: "" }));
      try {
        const values = await Promise.all(paths.map(async (path) =>
          [path, await request("GET", path, undefined, controller.signal)],
        ));
        if (!controller.signal.aborted) {
          setState({ busy: false, error: "", values: Object.fromEntries(values) });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState((previous) => ({
            busy: false,
            error: errorText(error),
            values: silent ? previous.values : {},
          }));
        }
      } finally {
        pending = false;
      }
    }

    void load();
    if (!refreshMs) return () => controller.abort();
    const refresh = () => {
      if (!document.hidden) void load(true);
    };
    const timer = window.setInterval(refresh, refreshMs);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [key, request, revision, live, refreshMs]);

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
  return <header className="page-title">
    <div><h1>{title}</h1><p>{info}</p></div>
    <div className="title-actions">
      {extra}
      {reload && <button type="button" onClick={reload} className="secondary page-refresh" aria-label="Actualizar">
        <FiRefreshCw aria-hidden="true" /> <span>Actualizar</span>
      </button>}
    </div>
  </header>;
}

export function Feedback({ data, actions }) {
  const error = actions?.error || data.error;
  return <>
    {error && <div className="error">
      <p role="alert">{error}</p>
      <button type="button" className="quiet feedback-detail" onClick={() => showErrorReport(error)}>
        Ver detalle para reportar
      </button>
    </div>}
    {actions?.notice && <p className="notice" role="status">{actions.notice}</p>}
    {data.busy && <p className="loading" role="status">Cargando datos…</p>}
  </>;
}

function MobileRecords({ headers, rows, filter, summary, busy }) {
  const label = headers[0].toLowerCase();
  const pagination = useMobilePage(rows.length, filter);
  const [expanded, setExpanded] = useState(null);
  const id = useId();
  const summaryColumns = new Set(headers.slice(1).filter((header) =>
    header === summary || header === "Estado" || header === "Disponibilidad",
  ));

  return <section className="mobile-records" aria-label={"Registros de " + label}>
    <MobilePagination {...pagination} disabled={busy} label={label} />
    <ul>
      {rows.slice(pagination.start, pagination.end).map(([key, ...cells]) => {
        const open = expanded === key;
        const details = id + "-" + key;
        return <li key={key} className="panel mobile-record">
          <div className="mobile-record-title">
            <div className="mobile-record-label">
              <div id={details + "-label"}>{cells[0]}</div>
              {summaryColumns.size > 0 && <div className="mobile-record-summary">
                {cells.map((cell, index) => summaryColumns.has(headers[index]) && <div key={headers[index]}>{cell}</div>)}
              </div>}
            </div>
            <button type="button" className="quiet icon-button record-details-toggle" aria-expanded={open}
              aria-label={open ? "Ocultar detalles" : "Ver detalles"} aria-controls={details} aria-describedby={details + "-label"}
              onClick={() => setExpanded(open ? null : key)}>
              <FiChevronDown aria-hidden="true" />
            </button>
          </div>
          <div id={details} hidden={!open}>
            {open && <dl className="mobile-record-details">
              {cells.map((cell, index) => index > 0 && !summaryColumns.has(headers[index]) && <div key={headers[index]}>
                <dt>{headers[index]}</dt><dd>{cell}</dd>
              </div>)}
            </dl>}
          </div>
        </li>;
      })}
    </ul>
  </section>;
}

export function DataTable({ headers, rows, empty, busy, mobileFilter, mobileSummary }) {
  const mobile = useMobileLayout();
  if (!rows.length) return busy ? null : <div className="panel empty">{empty}</div>;
  if (mobile) return <MobileRecords headers={headers} rows={rows} filter={mobileFilter} summary={mobileSummary} busy={busy} />;
  return (
    <div className="panel table-wrap" role="region" aria-label={"Tabla de " + headers[0].toLowerCase()} tabIndex={0}>
      <table role="table">
        <thead role="rowgroup">
          <tr role="row">
            {headers.map((label) => <th key={label} role="columnheader" scope="col">{label}</th>)}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map(([id, ...cells]) => (
            <tr key={id} role="row">
              {cells.map((cell, index) => (
                <td key={headers[index]} role="cell">
                  <div className="table-cell-content">{cell}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Badge({ value }) {
  const green = ["libre", "Entregado", "Confirmada", "Disponible", "Activo", "Activa", "Finalizada", "Listo", "Pagado"];
  const red = ["Cancelado", "Cancelada", "fuera de servicio", "No asistió", "Agotado", "Inactivo", "Inactiva", "Stock bajo"];
  const tone = green.includes(value) ? "good" : red.includes(value) ? "muted" : "waiting";
  return <span className={`badge ${tone}`}>{value}</span>;
}

export function ChangeState({ name, options, disabled, onChange }) {
  if (!options.length) return "—";
  return <select value="" aria-label={name} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
    <option value="" disabled>Cambiar estado</option>
    {options.map((option) => <option key={option}>{option}</option>)}
  </select>;
}

export const formatDate = (value) => value ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
