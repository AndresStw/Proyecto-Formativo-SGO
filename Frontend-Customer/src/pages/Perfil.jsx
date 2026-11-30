// src/pages/Perfil.jsx
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../assets/CSS/perfil.css";
import { getProfile, logout, updateProfile } from "../services/Auth";
import { listarPedidos } from "../services/pedidos";

function Perfil() {
  const [user, setUser] = useState(null);
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      getProfile(controller.signal),
      listarPedidos(controller.signal),
    ])
      .then(([perfil, historial]) => {
        if (controller.signal.aborted) return;
        setUser(perfil);
        setPedidos(historial.slice(0, 3));
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err.status === 401) {
          navigate("/login", { replace: true, state: { from: "/perfil" } });
        } else {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false);
      });

    return () => controller.abort();
  }, [navigate]);

  async function handleLogout() {
    try {
      await logout();
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
    }
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;

    const campos = new FormData(evento.currentTarget);
    setError("");
    setGuardando(true);

    try {
      const perfilActualizado = await updateProfile({
        first_name: campos.get("nombre").trim(),
        last_name: campos.get("apellido").trim(),
        address: campos.get("direccion").trim() || null,
      });
      setUser(perfilActualizado);
    } catch (err) {
      if (err.status === 401) {
        navigate("/login", { replace: true, state: { from: "/perfil" } });
      } else {
        setError(err.message);
      }
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <div className="perfil-container text-center py-5">
        <div className="spinner-border text-warning" role="status">
          <span className="visually-hidden">Cargando...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="perfil-container">
      <div className="perfil-layout">
        <div className="perfil-col">
          <div className="perfil-card">
            <div className="perfil-avatar">
              <i className="fa-solid fa-circle-user"></i>
            </div>

            <h4 className="perfil-nombre">
              {[user?.first_name, user?.last_name].filter(Boolean).join(" ")}
            </h4>
            <p className="perfil-email">{user?.email}</p>

            {error && <p role="alert">{error}</p>}

            {user && (
              <form className="vstack gap-2" onSubmit={guardar}>
                <label>
                  Primer nombre
                  <input
                    className="form-control"
                    name="nombre"
                    defaultValue={user.first_name}
                    maxLength={45}
                    required
                  />
                </label>

                <label>
                  Primer apellido
                  <input
                    className="form-control"
                    name="apellido"
                    defaultValue={user.last_name}
                    maxLength={45}
                    required
                  />
                </label>

                <p>Teléfono {user.phone || "—"}</p>

                <label>
                  Dirección
                  <input
                    className="form-control"
                    name="direccion"
                    defaultValue={user.address || ""}
                    maxLength={255}
                  />
                </label>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={guardando}
                >
                  {guardando ? "Guardando…" : "Guardar perfil"}
                </button>
              </form>
            )}

            <button
              type="button"
              className="btn-outline-custom w-100 mt-3"
              onClick={handleLogout}
            >
              <i className="fa-solid fa-right-from-bracket me-2"></i>
              Cerrar sesión
            </button>
          </div>
        </div>

        <div className="pedidos-col">
          <div className="pedidos-card">
            <h5 className="pedidos-titulo">
              <i
                className="fa-regular fa-clock me-2"
                style={{ color: "var(--secondary)" }}
              ></i>
              Mis Pedidos Recientes
            </h5>

            <div className="perfil-table-wrapper">
              <table className="perfil-table">
                <thead>
                  <tr>
                    <th>ID Pedido</th>
                    <th>Fecha</th>
                    <th>Total</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {pedidos.map((pedido) => (
                    <tr key={pedido.id}>
                      <td>
                        <strong>{pedido.id}</strong>
                      </td>
                      <td>{pedido.fecha}</td>
                      <td>${pedido.total.toLocaleString()}</td>
                      <td>{pedido.estado}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Link to="/pedidos" className="pedidos-ver-todos">
              Ver todos los pedidos{" "}
              <i className="fa-solid fa-arrow-right ms-1"></i>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Perfil;
