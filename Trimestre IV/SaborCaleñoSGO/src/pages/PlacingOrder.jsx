import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { crearPedido, vinculoPlato } from "../services/pedidos";
import "../assets/CSS/placing-order.css";

export default function PlacingOrder() {
  const navigate = useNavigate();
  const [carrito] = useState(() =>
    JSON.parse(localStorage.getItem("carrito") || "[]"),
  );
  const [modalidad, setModalidad] = useState("Para llevar");
  const [pago, setPago] = useState("Efectivo");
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
    if (!puedeEnviar || enviando || resultadoIncierto) return;

    const formulario = new FormData(evento.currentTarget);
    setError("");
    setEnviando(true);

    try {
      await crearPedido({
        modalidad,
        metodo_pago: pago,
        direccion_entrega:
          modalidad === "Domicilio" ? formulario.get("direccion").trim() : null,
        id_plato: enlace.id_plato,
        cantidad,
        observaciones: formulario.get("observaciones").trim() || null,
      });
      localStorage.removeItem("carrito");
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
              Modalidad
              <select
                className="form-select"
                value={modalidad}
                onChange={(e) => setModalidad(e.target.value)}
              >
                <option>Para llevar</option>
                <option>Domicilio</option>
                <option>Mesa</option>
              </select>
            </label>
            {modalidad === "Domicilio" && (
              <label>
                Dirección de entrega
                <input
                  className="form-control"
                  name="direccion"
                  maxLength={255}
                  required
                />
              </label>
            )}
            <label>
              Método de pago
              <select
                className="form-select"
                value={pago}
                onChange={(e) => setPago(e.target.value)}
              >
                <option>Efectivo</option>
                <option>Nequi</option>
                <option>Daviplata</option>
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
            {error && <p role="alert">{error}</p>}
            {resultadoIncierto && (
              <p role="alert">
                Verifica <Link to="/pedidos">Mis pedidos</Link> antes de volver
                a enviar.
              </p>
            )}
            <button
              className="btn btn-primary"
              disabled={enviando || resultadoIncierto}
            >
              {enviando ? "Enviando…" : "Confirmar pedido"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
