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
    <main className="recovery-page">
      <section className="recovery-card" aria-labelledby="recovery-title">
        <header className="recovery-header">
          <h1 id="recovery-title">
            {restablecer ? "Restablecer contraseña" : "Recuperar contraseña"}
          </h1>
          <p>
            {restablecer
              ? "Elige una contraseña nueva para tu cuenta."
              : "Ingresa tu correo para solicitar un enlace."}
          </p>
        </header>

        {restablecer && !token && (
          <p className="alert alert-warning py-2" role="alert">
            Abre el enlace de recuperación que recibiste por correo.
          </p>
        )}

        <form className="recovery-form" onSubmit={enviar}>
          <label>
            Correo electrónico
            <input
              className="form-control"
              name="email"
              type="email"
              autoComplete="email"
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
                  autoComplete="new-password"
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
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={128}
                  required
                />
              </label>
            </>
          )}

          <button
            type="submit"
            className="btn recovery-submit"
            disabled={enviando || (restablecer && !token)}
          >
            {enviando
              ? "Enviando…"
              : restablecer
                ? "Cambiar contraseña"
                : "Solicitar enlace"}
          </button>
        </form>

        {error && (
          <p className="alert alert-danger mt-3 mb-0 py-2" role="alert">
            {error}
          </p>
        )}
        {mensaje && (
          <p className="alert alert-success mt-3 mb-0 py-2" role="status">
            {mensaje}
          </p>
        )}

        <Link className="recovery-back" to="/login">
          Volver a iniciar sesión
        </Link>
      </section>
    </main>
  );
}
