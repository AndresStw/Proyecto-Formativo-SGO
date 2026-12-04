import { demoMode } from "../../Frontend-Customer/src/demo/config";
import DemoNotice from "../../Frontend-Customer/src/demo/DemoNotice";
import { StrictMode, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import {
  FiBarChart2,
  FiCalendar,
  FiClipboard,
  FiCreditCard,
  FiGrid,
  FiPackage,
} from "react-icons/fi";
import {
  FaHome,
  FaList,
  FaSignOutAlt,
  FaUser,
  FaUtensils,
} from "react-icons/fa";
import { DesktopModules, MobileModules } from "./ModuleNavigation";
import {
  canServeTables,
  errorText,
  fullName,
  http,
  isAdmin,
  isCashier,
  isStaff,
  roleNames,
  seesOrders,
  storeToken,
  storedToken,
} from "./api";
import { Cashier, Dashboard, Orders, Reservations, Tables } from "./pages";
import {
  AccessHistory,
  AdminDashboard,
  Catalog,
  DailyMenu,
  Inventory,
  PaymentMethods,
  Reports,
  Users,
} from "./admin";
import logo from "./assets/LOGO.webp";
import favicon from "../../Frontend-Customer/public/LOGO.webp";
import "../../Frontend-Customer/src/assets/CSS/brand.css";
import "./styles.css";
import "./workspace.css";
import "./mobile-workspace.css";
import { OrdersRevision, useOrdersUpdates } from "./realtime";

const menu = [
  {
    href: "/",
    name: "Resumen",
    icon: FaHome,
    page: Dashboard,
    allowed: (role) => !isAdmin(role),
  },
  {
    href: "/admin",
    name: "Resumen",
    icon: FaHome,
    page: AdminDashboard,
    allowed: isAdmin,
  },
  {
    href: "/pedidos",
    name: "Pedidos",
    icon: FiClipboard,
    page: Orders,
    allowed: seesOrders,
  },
  {
    href: "/caja",
    name: "Caja",
    icon: FiCreditCard,
    page: Cashier,
    allowed: isCashier,
  },
  {
    href: "/mesas",
    name: "Mesas",
    icon: FiGrid,
    page: Tables,
    allowed: canServeTables,
  },
  {
    href: "/reservas",
    name: "Reservas",
    icon: FiCalendar,
    page: Reservations,
    allowed: canServeTables,
  },
  {
    href: "/catalogo",
    name: "Catálogo",
    icon: FaUtensils,
    page: Catalog,
    allowed: seesOrders,
  },
  {
    href: "/inventario",
    name: "Inventario",
    icon: FiPackage,
    page: Inventory,
    allowed: isAdmin,
  },
  {
    href: "/menu-diario",
    name: "Menú diario",
    icon: FiCalendar,
    page: DailyMenu,
    allowed: isAdmin,
  },
  {
    href: "/metodos-pago",
    name: "Métodos de pago",
    icon: FiCreditCard,
    page: PaymentMethods,
    allowed: isAdmin,
  },
  {
    href: "/usuarios",
    name: "Personal",
    icon: FaUser,
    page: Users,
    allowed: isAdmin,
  },
  {
    href: "/reportes",
    name: "Reportes",
    icon: FiBarChart2,
    page: Reports,
    allowed: isAdmin,
  },
  {
    href: "/auditoria",
    name: "Accesos",
    icon: FaList,
    page: AccessHistory,
    allowed: isAdmin,
  },
];

function Brand() {
  return (
    <div className="brand">
      <img src={logo} alt="Sabor Caleño" />
      <strong>SGO Management</strong>
    </div>
  );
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
      await signIn(demoMode ? undefined : {
        email: form.get("email").trim(),
        password: form.get("password"),
      });
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <section className="login-panel panel" aria-labelledby="login-title">
        <Brand />
        <form className="login-content" onSubmit={submit}>
          <h1 id="login-title">Inicia sesión</h1>
          <p>{demoMode ? "Explora el panel con una cuenta de administración de prueba." : "Ingresa con tu cuenta de personal."}</p>
          {(error || notice) && (
            <p className="error" role="alert">
              {error || notice}
            </p>
          )}
          {!demoMode && <>
            <label>
              Correo electrónico
              <input name="email" type="email" autoComplete="username" required />
            </label>
            <label>
              Contraseña
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
          </>}
          <button className="primary" disabled={busy}>
            {busy ? "Ingresando…" : demoMode ? "Entrar como administrador demo" : "Iniciar sesión"}
          </button>
        </form>
      </section>
    </main>
  );
}

function App() {
  const [auth, setAuth] = useState({
    user: null,
    busy: Boolean(storedToken()),
    notice: "",
  });
  const [logout, setLogout] = useState({ busy: false, error: "" });
  const clear = useCallback((notice = "") => {
    storeToken(null);
    setLogout({ busy: false, error: "" });
    setAuth({ user: null, busy: false, notice });
  }, []);

  const request = useCallback(
    async (method, url, data, signal) => {
      const token = storedToken();
      if (!token) throw new Error("Inicia sesión para continuar.");
      try {
        const response = await http.request({
          method,
          url,
          data,
          signal,
          headers: { Authorization: `Bearer ${token}` },
        });
        return response.data;
      } catch (error) {
        if (error.response?.status === 401 && storedToken() === token)
          clear("Tu sesión terminó. Inicia sesión nuevamente.");
        throw error;
      }
    },
    [clear],
  );

  useEffect(() => {
    if (!storedToken()) return;
    const controller = new AbortController();
    request("GET", "/auth/me", undefined, controller.signal)
      .then((user) => {
        if (controller.signal.aborted) return;
        if (isStaff(user)) setAuth({ user, busy: false, notice: "" });
        else clear("Esta aplicación requiere una cuenta activa de personal.");
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.response?.status !== 401)
          clear(errorText(error));
      });
    return () => controller.abort();
  }, [clear, request]);

  async function signIn(credentials) {
    const { data } = await http.post(demoMode ? "/auth/demo" : "/auth/login", credentials);
    if (!isStaff(data.user)) {
      if (data.access_token) {
        try {
          await http.post("/auth/logout", undefined, {
            headers: { Authorization: `Bearer ${data.access_token}` },
          });
        } catch {
          /* La app no inicia una sesión para este usuario. */
        }
      }
      throw new Error(
        "Esta aplicación requiere una cuenta activa de personal.",
      );
    }
    if (!data.access_token)
      throw new Error("FastAPI devolvió una sesión incompleta.");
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

  const endSession = useCallback(
    () => clear("Tu sesión terminó. Inicia sesión nuevamente."),
    [clear],
  );
  const updates = useOrdersUpdates(auth.user, endSession);

  if (auth.busy)
    return (
      <main className="center" role="status">
        Verificando sesión…
      </main>
    );
  if (!auth.user) return <Login signIn={signIn} notice={auth.notice} />;

  const user = auth.user;
  const links = menu.filter(({ allowed }) => !allowed || allowed(user.role));
  return (
    <OrdersRevision.Provider value={updates.revision}>
      <div className="shell">
        <a className="skip-link" href="#contenido">
          Ir al contenido
        </a>
        <header className="topbar">
          <Brand />
          <div className="account">
            <div>
              <strong>{fullName(user)}</strong>
              <small>{roleNames[user.role]}</small>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              onClick={signOut}
              disabled={logout.busy}
            >
              <FaSignOutAlt aria-hidden="true" />
            </button>
          </div>
        </header>
        <DesktopModules links={links} role={user.role} count={updates.count} />
        <main className="page" id="contenido" tabIndex={-1}>
          {updates.notice && (
            <p className="notice" role="status">
              {updates.notice}
            </p>
          )}
          {logout.error && (
            <p className="error" role="alert">
              {logout.error}
            </p>
          )}
          <Routes>
            {links.map(({ href, page: Page }) => (
              <Route
                key={href}
                path={href}
                element={<Page user={user} request={request} />}
              />
            ))}
            <Route
              path="*"
              element={
                <Navigate to={isAdmin(user.role) ? "/admin" : "/"} replace />
              }
            />
          </Routes>
        </main>
        <MobileModules links={links} role={user.role} count={updates.count} />
      </div>
    </OrdersRevision.Provider>
  );
}

document.querySelector('link[rel="icon"]').href = favicon;

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <DemoNotice />
      <App />
    </BrowserRouter>
  </StrictMode>,
);
