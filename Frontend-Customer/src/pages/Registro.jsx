import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../services/Auth";
import logo from "../assets/Img/logos/LOGO.webp";
import { BiSolidRename } from "react-icons/bi";
import { BsFillPhoneFill } from "react-icons/bs";
import { MdMarkEmailUnread } from "react-icons/md";
import { PiPasswordFill } from "react-icons/pi";

import "../assets/CSS/global.css";
import "../assets/CSS/registro.css";

function Registro() {
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [telefono, setTelefono] = useState("");
  const [error, setError] = useState("");
  const [exito, setExito] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres");
      return;
    }

    setCargando(true);

    try {
      // Guardamos la respuesta del servicio para poder leer el token
      const data = await register({
        primerNombre: nombre.trim(),
        primerApellido: apellido.trim(),
        email: email.trim(),
        password,
        telefono: telefono.trim(),
      });

      // json-server-auth devuelve { accessToken, user }
      const token = data?.accessToken || data?.token;
      if (token) {
        localStorage.setItem("token", token);
      }

      setPassword("");
      setExito(true);

      // Una sola redirección: al menú si quedó logueado, si no al login
      setTimeout(() => {
        navigate(token ? "/menu" : "/login", { replace: true });
      }, 1200);
    } catch (err) {
      setError(err.message || "No fue posible crear la cuenta");
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="registro-page">
      <div className="registro-container">
        <div className="registro-card">
          <div className="registro-header">
            <img src={logo} alt="Sabor Caleño" className="registro-logo" />
            <h2 className="registro-title">Crear Cuenta</h2>
            <p className="registro-subtitle">
              Regístrate para disfrutar de la mejor sazón valluna
            </p>
          </div>

          {error && (
            <div className="registro-error" role="alert">
              <i className="fa-solid fa-circle-exclamation me-2"></i>
              {error}
            </div>
          )}

          {exito && (
            <div className="registro-exito" role="status">
              <i className="fa-solid fa-circle-check me-2"></i>
              ¡Cuenta creada con éxito! Redirigiendo...
            </div>
          )}

          <form onSubmit={handleSubmit} className="registro-form">
            {/* Nombre */}
            <div className="form-group">
              <div className="input-capsule">
                <div className="icon-circle">
                  <BiSolidRename />
                </div>
                <input
                  type="text"
                  className="capsule-input"
                  placeholder="Primer nombre"
                  aria-label="Primer nombre"
                  autoComplete="given-name"
                  maxLength={45}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Apellido */}
            <div className="form-group">
              <div className="input-capsule">
                <div className="icon-circle">
                  <BiSolidRename />
                </div>
                <input
                  type="text"
                  className="capsule-input"
                  placeholder="Primer apellido"
                  aria-label="Primer apellido"
                  autoComplete="family-name"
                  maxLength={45}
                  value={apellido}
                  onChange={(e) => setApellido(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Teléfono */}
            <div className="form-group">
              <div className="input-capsule">
                <div className="icon-circle">
                  <BsFillPhoneFill />
                </div>
                <input
                  type="tel"
                  inputMode="tel"
                  className="capsule-input"
                  placeholder="Teléfono"
                  aria-label="Teléfono"
                  autoComplete="tel"
                  maxLength={15}
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Email */}
            <div className="form-group">
              <div className="input-capsule">
                <div className="icon-circle">
                  <MdMarkEmailUnread />
                </div>
                <input
                  type="email"
                  className="capsule-input"
                  placeholder="Correo electrónico"
                  aria-label="Correo electrónico"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="form-group">
              <div className="input-capsule">
                <div className="icon-circle">
                  <PiPasswordFill />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  className="capsule-input"
                  placeholder="Contraseña (mín. 6 caracteres)"
                  aria-label="Contraseña"
                  autoComplete="new-password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="icon-circle toggle-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                >
                  <i
                    className={`fa-solid ${
                      showPassword ? "fa-eye-slash" : "fa-eye"
                    }`}
                  ></i>
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-registro"
              disabled={cargando || exito}
            >
              {cargando ? "Registrando..." : exito ? "¡Listo!" : "Registrarme"}
            </button>
          </form>

          <div className="registro-footer">
            <p>
              ¿Ya tienes cuenta?{" "}
              <Link to="/login" className="registro-link">
                Inicia sesión aquí
              </Link>
            </p>
            <Link to="/" className="back-link">
              <i className="fa-solid fa-arrow-left me-1"></i> Volver al Inicio
            </Link>
          </div>
        </div>

        <div className="registro-decoration">
          <div className="decoration-content">
            <h3>Sabor Caleño</h3>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Registro;
