import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { restablecerClave, solicitarClave } from "../services/Auth";

export default function RecuperarClave({ restablecer = false }) {
  const [params] = useSearchParams();
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const token = params.get("token");

  async function enviar(evento) {
    evento.preventDefault();
    const campos = new FormData(evento.currentTarget);
    const email = campos.get("email").trim();
    setMensaje("");
    setError("");
    setEnviando(true);

    try {
      setMensaje(
        restablecer
          ? await restablecerClave({
              email,
              token,
              password: campos.get("password"),
              password_confirmation: campos.get("confirmacion"),
            })
          : await solicitarClave(email),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="container py-4">
      <h2>{restablecer ? "Restablecer contraseña" : "Recuperar contraseña"}</h2>
      {restablecer && !token && (
        <p role="alert">Abre el enlace de recuperación del backend.</p>
      )}
      <form className="vstack gap-3 my-3" onSubmit={enviar}>
        <label>
          Correo
          <input
            className="form-control"
            name="email"
            type="email"
            required
            defaultValue={params.get("email") || ""}
          />
        </label>
        {restablecer && (
          <>
            <label>
              Contraseña nueva
              <input
                className="form-control"
                name="password"
                type="password"
                minLength={6}
                maxLength={128}
                required
              />
            </label>
            <label>
              Confirmar contraseña
              <input
                className="form-control"
                name="confirmacion"
                type="password"
                minLength={6}
                maxLength={128}
                required
              />
            </label>
          </>
        )}
        <button
          className="btn btn-primary"
          disabled={enviando || (restablecer && !token)}
        >
          {enviando
            ? "Enviando…"
            : restablecer
              ? "Cambiar contraseña"
              : "Solicitar enlace"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {mensaje && <p role="status">{mensaje}</p>}
      <Link to="/login">Volver a iniciar sesión</Link>
    </main>
  );
}
