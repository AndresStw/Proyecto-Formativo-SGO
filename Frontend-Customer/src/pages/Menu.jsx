// src/pages/Menu.jsx

/*
    - Carga el menú desde la API y usa menuData.js como respaldo
    - Filtro por categoría, orden por precio y búsqueda por nombre/ingrediente
    - Carrito lateral con toggle (minimizar/expandir)
    - Agregar productos al carrito (solo usuarios logueados)
    - Persistencia del carrito en localStorage
*/

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import MenuResults from "../Components/MenuResults";
import {
  categorias,
  getProductosByCategoria,
  menuData,
} from "../Components/menuData";
import { listarCategorias, listarProductos } from "../services/catalogo";
import { vinculoPlato } from "../services/pedidos";
import { resolverImagen } from "../utils/imagenes";
import "../assets/CSS/menu.css";

function mapearProductoApi(producto) {
  const local = menuData.productos.find(
    (item) => item.nombre.toLowerCase() === producto.nombre.toLowerCase(),
  );

  return {
    ...producto,
    id: producto.id,
    id_plato: producto.id,
    imagen: resolverImagen(producto.imagen) || local?.imagen || "",
    disponible: producto.disponible !== false,
    pedidoDisponible: producto.disponible !== false,
  };
}

function filtrarLocales(categoria, busqueda, orden) {
  const termino = busqueda.trim().toLowerCase();

  const filtrados = getProductosByCategoria(categoria)
    .filter((producto) => {
      if (!termino) return true;

      const texto =
        `${producto.nombre} ${producto.descripcion || ""}`.toLowerCase();
      return texto.includes(termino);
    })
    .map((producto) => {
      const enlace = vinculoPlato(producto);

      return {
        ...producto,
        precio: enlace?.precio ?? producto.precio,
        pedidoDisponible: Boolean(enlace),
        disponible: true,
      };
    });

  return [...filtrados].sort((a, b) =>
    orden === "asc" ? a.precio - b.precio : b.precio - a.precio,
  );
}

function Menu() {
  const [productos, setProductos] = useState([]);
  const [categoriasApi, setCategoriasApi] = useState(null);
  const [categoriaActiva, setCategoriaActiva] = useState("todos");
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [usandoRespaldo, setUsandoRespaldo] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [orden, setOrden] = useState("asc");
  const [carrito, setCarrito] = useState([]);
  const [total, setTotal] = useState(0);
  const [cartMinimized, setCartMinimized] = useState(false);
  const navigate = useNavigate();
  const consulta = JSON.stringify([categoriaActiva, busqueda.trim(), orden]);
  const [consultaLista, setConsultaLista] = useState("");
  const listaCategorias = usandoRespaldo ? categorias : categoriasApi || categorias;
  const categoriaVisible = listaCategorias.find((cat) => cat.id === categoriaActiva);

  useEffect(() => {
    const token = localStorage.getItem("token");
    setIsLoggedIn(!!token);
  }, []);

  useEffect(() => {
    if (isLoggedIn) {
      const carritoGuardado = JSON.parse(
        localStorage.getItem("carrito") || "[]",
      );
      setCarrito(carritoGuardado);
      calcularTotal(carritoGuardado);
    } else {
      setCarrito([]);
      setTotal(0);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    const controller = new AbortController();
    listarCategorias(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setCategoriasApi([
            { id: "todos", label: "Todos" },
            ...data.map((item) => ({
              id: item.categoria,
              label: item.nombre,
            })),
          ]);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const retraso = busqueda ? 300 : 0;

    const temporizador = setTimeout(() => {
      listarProductos({
        menuDelDia: true,
        categoria: categoriaActiva,
        busqueda: busqueda.trim(),
        orden,
        signal: controller.signal,
      })
        .then((data) => {
          if (controller.signal.aborted) return;

          setProductos(data.map(mapearProductoApi));
          setUsandoRespaldo(false);
        })
        .catch((error) => {
          if (controller.signal.aborted || error.code === "ERR_CANCELED") {
            return;
          }

          setProductos(filtrarLocales(categoriaActiva, busqueda, orden));
          setUsandoRespaldo(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setConsultaLista(consulta);
            setCargando(false);
          }
        });
    }, retraso);

    return () => {
      clearTimeout(temporizador);
      controller.abort();
    };
  }, [categoriaActiva, busqueda, orden, consulta]);

  const calcularTotal = (items) => {
    const totalCalculado = items.reduce((acc, item) => {
      return acc + item.precio * (item.cantidad || 1);
    }, 0);
    setTotal(totalCalculado);
  };

  const handleFiltrar = (categoria) => {
    setCategoriaActiva(categoria);
  };

  const handleOrdenar = () => {
    setOrden(orden === "asc" ? "desc" : "asc");
  };

  const toggleCart = () => {
    setCartMinimized(!cartMinimized);
  };

  const handleAgregar = (producto) => {
    if (!isLoggedIn) {
      alert("Debes iniciar sesión para agregar productos al carrito");
      navigate("/login");
      return;
    }

    if (producto.disponible === false) return;

    const carritoActual = JSON.parse(localStorage.getItem("carrito") || "[]");
    const existe = carritoActual.find((item) => item.id === producto.id);

    let nuevoCarrito;
    if (existe) {
      nuevoCarrito = carritoActual.map((item) =>
        item.id === producto.id
          ? { ...item, cantidad: (item.cantidad || 1) + 1 }
          : item,
      );
    } else {
      nuevoCarrito = [...carritoActual, { ...producto, cantidad: 1 }];
    }

    localStorage.setItem("carrito", JSON.stringify(nuevoCarrito));
    setCarrito(nuevoCarrito);
    calcularTotal(nuevoCarrito);
    alert(`${producto.nombre} agregado al carrito`);
  };

  const handleEliminar = (id) => {
    const nuevoCarrito = carrito.filter((item) => item.id !== id);
    localStorage.setItem("carrito", JSON.stringify(nuevoCarrito));
    setCarrito(nuevoCarrito);
    calcularTotal(nuevoCarrito);
  };

  const handleActualizarCantidad = (id, nuevaCantidad) => {
    if (nuevaCantidad < 1) {
      handleEliminar(id);
      return;
    }

    const nuevoCarrito = carrito.map((item) =>
      item.id === id ? { ...item, cantidad: nuevaCantidad } : item,
    );
    localStorage.setItem("carrito", JSON.stringify(nuevoCarrito));
    setCarrito(nuevoCarrito);
    calcularTotal(nuevoCarrito);
  };

  if (cargando) {
    return (
      <div className="container text-center py-5 menu-loading">
        <div className="spinner-border text-warning" role="status">
          <span className="visually-hidden">Cargando...</span>
        </div>
        <p className="mt-2 text-muted">Cargando nuestro delicioso menú...</p>
      </div>
    );
  }

  return (
    <div
      className={`menu-layout ${isLoggedIn ? "with-cart" : "without-cart"} ${cartMinimized ? "cart-minimized" : ""}`}
    >
      <div className="menu-layout-container">
        <div className="menu-productos">
          <div className="menu-header">
            <h2 className="menu-title">Nuestro Menú</h2>
            <p className="menu-subtitle">Elige tus platos favoritos</p>
          </div>

          <div className="menu-controls">
            <div className="menu-busqueda">
              <i
                className="fa-solid fa-magnifying-glass"
                aria-hidden="true"
              ></i>
              <input
                type="search"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                placeholder="Buscar por nombre o ingrediente..."
                aria-label="Buscar platos por nombre o ingrediente"
              />
            </div>

            <label className="menu-category-picker">
              Categoría
              <select
                value={categoriaActiva}
                onChange={(event) => {
                  const category = listaCategorias.find(
                    (item) => String(item.id) === event.target.value,
                  );
                  if (category) handleFiltrar(category.id);
                }}
              >
                {listaCategorias.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.label}</option>
                ))}
              </select>
            </label>

            <div className="menu-filtros">
              {listaCategorias.map(
                (cat) => (
                  <button
                    key={cat.id}
                    className={`btn-filter ${categoriaActiva === cat.id ? "active" : ""}`}
                    aria-pressed={categoriaActiva === cat.id}
                    onClick={() => handleFiltrar(cat.id)}
                  >
                    {cat.label}
                  </button>
                ),
              )}
            </div>

            <div className="menu-orden">
              <button className="btn-orden" onClick={handleOrdenar}>
                <i className="fa-solid fa-arrow-up-wide-short me-1"></i>
                Precio: {orden === "asc" ? "Menor a mayor" : "Mayor a menor"}
              </button>
            </div>
          </div>

          {usandoRespaldo && (
            <div className="alert alert-warning py-2 px-3 small" role="status">
              La API no respondió. Mostrando el menú local de respaldo.
            </div>
          )}

          <MenuResults
            key={consulta}
            products={productos}
            categoryLabel={categoriaVisible?.label ?? "Platos"}
            loading={consulta !== consultaLista}
            isLoggedIn={isLoggedIn}
            onAdd={handleAgregar}
          />
        </div>

        {isLoggedIn && (
          <div className="menu-carrito">
            <div className="carrito-sidebar">
              <div className="carrito-sidebar-header">
                <h3 className="carrito-sidebar-title">
                  <i className="fa-solid fa-basket-shopping me-2"></i>
                  Tu Pedido
                </h3>
                <button className="btn-toggle-cart" onClick={toggleCart}>
                  <i
                    className={`fa-solid ${cartMinimized ? "fa-chevron-down" : "fa-chevron-up"}`}
                  ></i>
                </button>
              </div>

              {!cartMinimized && (
                <>
                  {carrito.length === 0 ? (
                    <div className="carrito-vacio-sidebar">
                      <i className="fa-regular fa-cart-plus"></i>
                      <p>No hay productos</p>
                      <span className="text-muted small">
                        Agrega platos del menú
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="carrito-items-sidebar">
                        {carrito.map((item) => (
                          <div key={item.id} className="carrito-item-sidebar">
                            <div className="carrito-item-info">
                              <h5 className="carrito-item-nombre">
                                {item.nombre}
                              </h5>
                              <div className="carrito-item-controls">
                                <button
                                  className="btn-qty"
                                  onClick={() =>
                                    handleActualizarCantidad(
                                      item.id,
                                      (item.cantidad || 1) - 1,
                                    )
                                  }
                                >
                                  −
                                </button>
                                <span className="qty-number">
                                  {item.cantidad || 1}
                                </span>
                                <button
                                  className="btn-qty"
                                  onClick={() =>
                                    handleActualizarCantidad(
                                      item.id,
                                      (item.cantidad || 1) + 1,
                                    )
                                  }
                                >
                                  +
                                </button>
                                <span className="carrito-item-precio">
                                  ${item.precio}
                                </span>
                                <button
                                  className="btn-remove"
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        `¿Eliminar "${item.nombre}" del carrito?`,
                                      )
                                    ) {
                                      handleEliminar(item.id);
                                    }
                                  }}
                                >
                                  <i className="fa-solid fa-trash-can"></i>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="carrito-sidebar-footer">
                        <div className="carrito-total-sidebar">
                          <span className="total-label">Total:</span>
                          <span className="total-amount">
                            ${total.toLocaleString()}
                          </span>
                        </div>
                        <button
                          className="btn-checkout"
                          onClick={() => navigate("/placing-order")}
                          disabled={carrito.length === 0}
                        >
                          <i className="fa-solid fa-credit-card me-2"></i>
                          Proceder al Pago
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}

              {cartMinimized && (
                <div className="carrito-minimizado-info">
                  <span className="minimizado-total">
                    ${total.toLocaleString()}
                  </span>
                  <span className="minimizado-items">
                    {carrito.length} items
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Menu;
