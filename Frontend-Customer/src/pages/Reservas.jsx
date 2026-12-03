import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  crearReserva,
  listarMesas,
  listarReservas,
} from "../services/reservas";

export default function Reservas() {
  const navigate = useNavigate();
  const [mesas, setMesas] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listarMesas(controller.signal),
      listarReservas(controller.signal),
    ])
      .then(([opciones, historial]) => {
        if (controller.signal.aborted) return;
        setMesas(
          opciones.filter(
            (mesa) => mesa.estado.toLowerCase() !== "fuera de servicio",
          ),
        );
        setReservas(historial);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err.status === 401) {
          navigate("/login", { replace: true, state: { from: "/reservas" } });
        } else {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false);
      });
    return () => controller.abort();
  }, [navigate]);

  async function reservar(evento) {
    evento.preventDefault();
    if (enviando) return;

    const form = evento.currentTarget;
    const campos = new FormData(form);
    setEnviando(true);
    setError("");

    try {
      const nueva = await crearReserva({
        mesa_id_mesa: Number(campos.get("mesa")),
        fecha: campos.get("fecha"),
        hora: campos.get("hora"),
        cantidad_personas: Number(campos.get("personas")),
      });
      setReservas((actuales) => [nueva, ...actuales]);
      form.reset();
    } catch (err) {
      if (err.status === 401) {
        navigate("/login", { replace: true, state: { from: "/reservas" } });
      } else {
        setError(err.message);
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="container py-4 reservas-page">
      <h2>Reservas</h2>
      {error && <p role="alert">{error}</p>}
      {cargando ? (
        <p role="status">Cargando reservas…</p>
      ) : (
        <>
          <form className="vstack gap-3 mb-4" onSubmit={reservar}>
            <label>
              Mesa
              <select
                className="form-select"
                name="mesa"
                aria-label="Mesa"
                required
                defaultValue=""
              >
                <option value="" disabled>
                  Selecciona una mesa
                </option>
                {mesas.map((mesa) => (
                  <option key={mesa.id_mesa} value={mesa.id_mesa}>
                    Mesa {mesa.numero_mesa} · {mesa.capacidad} personas
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fecha{" "}
              <input
                className="form-control"
                type="date"
                name="fecha"
                required
              />
            </label>
            <label>
              Hora{" "}
              <input
                className="form-control"
                type="time"
                name="hora"
                required
              />
            </label>
            <label>
              Personas{" "}
              <input
                className="form-control"
                type="number"
                name="personas"
                min="1"
                required
              />
            </label>
            <button
              className="btn btn-primary"
              disabled={enviando || mesas.length === 0}
            >
              {enviando ? "Reservando…" : "Reservar"}
            </button>
          </form>
          <h3>Mis reservas</h3>
          {reservas.length === 0 && !error && (
            <p>Todavía no tienes reservas.</p>
          )}
          <ul>
            {reservas.map((reserva) => (
              <li key={reserva.id_reserva}>
                #{reserva.id_reserva} · {reserva.fecha} · {reserva.hora} ·{" "}
                {reserva.estado}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
