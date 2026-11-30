import { StrictMode, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes } from "react-router-dom";
import {
  FiBookOpen, FiClipboard, FiCoffee, FiGrid, FiHome,
  FiLogOut, FiShield, FiUsers, FiCalendar,
} from "react-icons/fi";
import { errorText, fullName, http, isAdmin, isStaff, roleNames, seesOrders, storeToken, storedToken } from "./api";
import { Catalog, Dashboard, Orders, Reservations, Tables, Users } from "./pages";
import "./styles.css";

const menu = [
  { href: "/", name: "Resumen", icon: FiHome, page: Dashboard },
  { href: "/pedidos", name: "Pedidos", icon: FiClipboard, page: Orders, allowed: seesOrders },
  { href: "/mesas", name: "Mesas", icon: FiGrid, page: Tables },
  { href: "/reservas", name: "Reservas", icon: FiCalendar, page: Reservations },
  { href: "/catalogo", name: "Catálogo", icon: FiBookOpen, page: Catalog },
  { href: "/usuarios", name: "Usuarios", icon: FiUsers, page: Users, allowed: isAdmin },
];

function Brand() {
  return <div className="brand"><span className="brand-icon"><FiCoffee /></span><div><strong>Sabor Caleño</strong><small>SGO Management</small></div></div>;
}

function Login({ signIn, notice }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    const form = new FormData(event.currentTarget);
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      await signIn({ email: form.get("email").trim(), password: form.get("password") });
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return <main className="login">
    <section className="login-brand"><Brand /><div><h1>Panel del personal</h1><p>Pedidos, mesas y reservas de Sabor Caleño.</p></div></section>
    <section className="login-content"><form onSubmit={submit}>
      <FiShield className="login-shield" aria-hidden="true" />
      <h2>Acceso del personal</h2><p>Ingresa con tu cuenta de empleado.</p>
      {(error || notice) && <p className="error" role="alert">{error || notice}</p>}
      <label>Correo electrónico<input name="email" type="email" autoComplete="username" required /></label>
      <label>Contraseña<input name="password" type="password" autoComplete="current-password" required /></label>
      <button className="primary" disabled={busy}>{busy ? "Ingresando…" : "Iniciar sesión"}</button>
    </form></section>
  </main>;
}

function App() {
  const [auth, setAuth] = useState({ user: null, busy: Boolean(storedToken()), notice: "" });
  const [logout, setLogout] = useState({ busy: false, error: "" });
  const clear = useCallback((notice = "") => {
    storeToken(null);
    setLogout({ busy: false, error: "" });
    setAuth({ user: null, busy: false, notice });
  }, []);

  const request = useCallback(async (method, url, data, signal) => {
    const token = storedToken();
    if (!token) throw new Error("Inicia sesión para continuar.");
    try {
      const response = await http.request({ method, url, data, signal, headers: { Authorization: `Bearer ${token}` } });
      return response.data;
    } catch (error) {
      if (error.response?.status === 401 && storedToken() === token) clear("Tu sesión terminó. Inicia sesión nuevamente.");
      throw error;
    }
  }, [clear]);

  useEffect(() => {
    if (!storedToken()) return;
    const controller = new AbortController();
    request("GET", "/auth/me", undefined, controller.signal).then((user) => {
      if (controller.signal.aborted) return;
      if (isStaff(user)) setAuth({ user, busy: false, notice: "" });
      else clear("Esta aplicación requiere una cuenta activa de personal.");
    }).catch((error) => {
      if (!controller.signal.aborted && error.response?.status !== 401) clear(errorText(error));
    });
    return () => controller.abort();
  }, [clear, request]);

  async function signIn(credentials) {
    const { data } = await http.post("/auth/login", credentials);
    if (!isStaff(data.user)) {
      if (data.access_token) {
        try {
          await http.post("/auth/logout", undefined, { headers: { Authorization: `Bearer ${data.access_token}` } });
        } catch { /* La app no inicia una sesión para este usuario. */ }
      }
      throw new Error("Esta aplicación requiere una cuenta activa de personal.");
    }
    if (!data.access_token) throw new Error("FastAPI devolvió una sesión incompleta.");
    storeToken(data.access_token);
    setAuth({ user: data.user, busy: false, notice: "" });
  }

  async function signOut() {
    setLogout({ busy: true, error: "" });
    try {
      await request("POST", "/auth/logout");
      clear();
    } catch (error) {
      if (storedToken()) setLogout({ busy: false, error: errorText(error) });
    }
  }

  if (auth.busy) return <main className="center" role="status">Verificando sesión…</main>;
  if (!auth.user) return <Login signIn={signIn} notice={auth.notice} />;

  const user = auth.user;
  const links = menu.filter(({ allowed }) => !allowed || allowed(user.role));
  return <div className="shell">
    <aside className="sidebar">
      <Brand />
      <span className="nav-label">Restaurante</span>
      <nav aria-label="Módulos del personal">
        {links.map(({ href, name, icon: Icon }) => <NavLink key={href} to={href} end={href === "/"}><Icon aria-hidden="true" />{name}</NavLink>)}
      </nav>
      <footer><span className="status-dot" /> Sesión de personal</footer>
    </aside>
    <div className="content">
      <header className="topbar">
        <Link to="/" className="top-label">Panel de operaciones</Link>
        <div className="account"><div><strong>{fullName(user)}</strong><small>{roleNames[user.role]}</small></div>
          <button className="icon-button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={signOut} disabled={logout.busy}><FiLogOut /></button>
        </div>
      </header>
      <main className="page">
        {logout.error && <p className="error" role="alert">{logout.error}</p>}
        <Routes>
          {menu.map(({ href, page: Page, allowed }) => <Route key={href} path={href}
            element={!allowed || allowed(user.role) ? <Page user={user} request={request} /> : <Navigate to="/" replace />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById("root")).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
