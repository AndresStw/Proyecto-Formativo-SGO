import { demoMode } from "../demo/config";
import { customerStorage } from "../api/storage";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { crearPedido, vinculoPlato } from "../services/pedidos";
import { listarMetodosPago } from "../services/catalogo";
import "../assets/CSS/placing-order.css";

export default function PlacingOrder() {
  const navigate = useNavigate();
  const [carrito] = useState(() =>
    JSON.parse(customerStorage.getItem("carrito") || "[]"),
  );
  const [pago, setPago] = useState("");
  const [metodos, setMetodos] = useState([]);
  const [cargandoMetodos, setCargandoMetodos] = useState(true);
  const [errorMetodos, setErrorMetodos] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    listarMetodosPago(controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setMetodos(data);
      setPago(data[0]?.nombre || "");
    }).catch(() => {
      if (!controller.signal.aborted) setErrorMetodos("No se pudieron cargar los métodos de pago. Recarga la página.");
    }).finally(() => {
      if (!controller.signal.aborted) setCargandoMetodos(false);
    });
    return () => controller.abort();
  }, []);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [resultadoIncierto, setResultadoIncierto] = useState(false);

  const item = carrito[0];
  const enlace = item && vinculoPlato(item);
  const cantidad = Number(item?.cantidad ?? 1);
  const puedeEnviar =
    carrito.length === 1 &&
    enlace &&
    Number.isInteger(cantidad) &&
    cantidad >= 1 &&
    cantidad <= 50;

  async function confirmar(evento) {
    evento.preventDefault();
    if (!puedeEnviar || !pago || enviando || resultadoIncierto) return;

    const formulario = new FormData(evento.currentTarget);
    setError("");
    setEnviando(true);

    try {
      await crearPedido({
        metodo_pago: pago,
        direccion_entrega: formulario.get("direccion").trim(),
        id_plato: enlace.id_plato,
        cantidad,
        observaciones: formulario.get("observaciones").trim() || null,
      });
      customerStorage.removeItem("carrito");
      navigate("/pedidos", { replace: true });
    } catch (err) {
      if (err.status === 401) {
        navigate("/login", {
          replace: true,
          state: { from: "/placing-order" },
        });
        return;
      }
      setResultadoIncierto(err.status === undefined || err.status >= 500);
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="placing-container">
      <div className="container py-4">
        <h2>Realizar un pedido</h2>
        <Link to="/carrito">Volver al carrito</Link>
        {!puedeEnviar && (
          <p role="alert">
            Elige un plato vinculado a MySQL y una cantidad entre 1 y 50.
          </p>
        )}
        {puedeEnviar && (
          <form className="vstack gap-3 mt-3" onSubmit={confirmar}>
            <p>
              {item.nombre} × {cantidad} · $
              {(enlace.precio * cantidad).toLocaleString("es-CO")} estimado
            </p>
            <label>
              Dirección de entrega
              <input className="form-control" name="direccion" maxLength={255} required defaultValue={demoMode ? "Dirección de ejemplo" : undefined} readOnly={demoMode} />
            </label>
            <label>
              Método de pago
              <select
                className="form-select"
                value={pago}
                disabled={!metodos.length}
                required
                onChange={(e) => setPago(e.target.value)}
              >
                {!metodos.length && <option value="">{cargandoMetodos ? "Cargando…" : "Sin métodos disponibles"}</option>}
                {metodos.map((metodo) => <option key={metodo.id}>{metodo.nombre}</option>)}
              </select>
            </label>
            <label>
              Observaciones
              <textarea
                className="form-control"
                name="observaciones"
                maxLength={255}
              />
            </label>
            {errorMetodos && <p role="alert">{errorMetodos}</p>}
            {error && <p role="alert">{error}</p>}
            {resultadoIncierto && (
              <p role="alert">
                Verifica <Link to="/pedidos">Mis pedidos</Link> antes de volver
                a enviar.
              </p>
            )}
            <button
              className="btn btn-primary"
              disabled={!pago || enviando || resultadoIncierto}
            >
              {enviando ? "Enviando…" : "Confirmar pedido"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
