import { customerStorage } from "../api/storage";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { FaChevronDown, FaPalette, FaUser } from "react-icons/fa";
import { PiShoppingCartSimpleFill } from "react-icons/pi";
import { TbMessageChatbotFilled } from "react-icons/tb";
import { getUser, isAuthenticated, logout } from "../services/Auth";
import { mostrarError } from "../utils/customerFeedback";
import { menuData } from "./menuData";
import ThemeSelector from "./ThemeSelector";

export default function Header() {
  const navigate = useNavigate();
  const [desktopThemeOpen, setDesktopThemeOpen] = useState(false);
  const [accountPanel, setAccountPanel] = useState(null);
  const [signingOut, setSigningOut] = useState(false);
  const mobileAccount = useRef(null);
  const accountButton = useRef(null);
  const signedIn = isAuthenticated();
  const isCustomer = signedIn && getUser()?.role === "CLIENTE";

  const cart = JSON.parse(customerStorage.getItem("carrito") || "[]");
  const cartCount = cart.reduce(
    (total, item) => total + (item.cantidad || 1),
    0,
  );

  useEffect(() => {
    if (!accountPanel) return;

    if (accountPanel === "theme") {
      mobileAccount.current?.querySelector(".theme-close-btn")?.focus();
    }

    function closeOutside(event) {
      if (!mobileAccount.current?.contains(event.target)) setAccountPanel(null);
    }

    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [accountPanel]);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
      setAccountPanel(null);
      setDesktopThemeOpen(false);
      navigate("/", { replace: true });
    } catch (error) {
      void mostrarError(error.message);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <nav
      className="header-nav sgo-customer-header"
      aria-label="Navegación principal"
    >
      <Link to="/" className="header-logo" aria-label="Sabor Caleño, inicio">
        <img src={menuData.logo} alt="" />
        <span className="sgo-mobile-brand">Sabor Caleño</span>
      </Link>

      <div className="header-nav-links">
        <NavLink to="/" end>
          Inicio
        </NavLink>
        <NavLink to="/menu">Menú</NavLink>
        <NavLink to="/nosotros">Nosotros</NavLink>
        {isCustomer && (
          <>
            <NavLink to="/perfil">Perfil</NavLink>
            <NavLink to="/pedidos">Pedidos</NavLink>
          </>
        )}
      </div>

      <div className="header-actions sgo-desktop-actions">
        {signedIn ? (
          <>
            <div className="theme-wrapper">
              <button
                type="button"
                className="btn-theme-toggle"
                aria-label="Personalizar colores"
                aria-expanded={desktopThemeOpen}
                onClick={() => setDesktopThemeOpen((open) => !open)}
              >
                <FaPalette className="icon-accent" aria-hidden="true" />
              </button>
              {desktopThemeOpen && (
                <ThemeSelector onClose={() => setDesktopThemeOpen(false)} />
              )}
            </div>

            {isCustomer && (
              <>
                <NavLink to="/chat-pedido" aria-label="Chat de pedidos">
                  <TbMessageChatbotFilled
                    className="icon-accent"
                    aria-hidden="true"
                  />
                </NavLink>
                <NavLink
                  to="/carrito"
                  aria-label={`Carrito, ${cartCount} productos`}
                >
                  <PiShoppingCartSimpleFill
                    className="icon-accent"
                    aria-hidden="true"
                  />
                  {cartCount > 0 && (
                    <span
                      className="badge bg-danger rounded-pill"
                      aria-hidden="true"
                    >
                      {cartCount}
                    </span>
                  )}
                </NavLink>
              </>
            )}

            <button
              type="button"
              className="btn-logout-nav"
              disabled={signingOut}
              onClick={handleLogout}
            >
              Salir
            </button>
          </>
        ) : (
          <Link to="/login" className="btn-login-nav">
            Iniciar sesión
          </Link>
        )}
      </div>

      {signedIn && (
        <div
          className="sgo-mobile-account"
          ref={mobileAccount}
          onKeyDown={(event) => {
            if (event.key === "Escape" && accountPanel) {
              setAccountPanel(null);
              accountButton.current?.focus();
            }
          }}
        >
          <button
            type="button"
            className="sgo-account-toggle"
            ref={accountButton}
            aria-expanded={accountPanel !== null}
            onClick={() =>
              setAccountPanel((panel) => (panel ? null : "account"))
            }
          >
            <FaUser aria-hidden="true" />
            <span>Mi cuenta</span>
            <FaChevronDown aria-hidden="true" />
          </button>

          {accountPanel === "account" && (
            <div className="sgo-account-panel">
              {isCustomer && (
                <>
                  <NavLink to="/perfil" onClick={() => setAccountPanel(null)}>
                    Mi perfil
                  </NavLink>
                  <NavLink to="/reservas" onClick={() => setAccountPanel(null)}>
                    Reservas
                  </NavLink>
                </>
              )}
              <button type="button" onClick={() => setAccountPanel("theme")}>
                Color de iconos
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={handleLogout}
              >
                {signingOut ? "Cerrando sesión…" : "Cerrar sesión"}
              </button>
            </div>
          )}

          {accountPanel === "theme" && (
            <ThemeSelector
              onClose={() => {
                accountButton.current?.focus();
                setAccountPanel("account");
              }}
            />
          )}
        </div>
      )}
    </nav>
  );
}
