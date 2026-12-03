import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";

const dialog = Swal.mixin({
  customClass: {
    container: "customer-dialog",
    popup: "customer-dialog-popup",
  },
  confirmButtonColor: "#2e7d32",
  cancelButtonColor: "#52645a",
  confirmButtonText: "Entendido",
  reverseButtons: true,
  heightAuto: false,
});

export function mostrarError(texto) {
  return dialog.fire({ icon: "error", title: "No se pudo completar", text: texto });
}

export async function invitarAEntrar() {
  const result = await dialog.fire({
    title: "Inicia sesión para pedir",
    text: "Entra a tu cuenta para agregar este plato al carrito.",
    showCancelButton: true,
    confirmButtonText: "Entrar",
    cancelButtonText: "Seguir viendo",
  });
  return result.isConfirmed;
}

export async function confirmarQuitarProducto(nombre) {
  const result = await dialog.fire({
    title: "Quitar del carrito",
    text: nombre,
    showCancelButton: true,
    confirmButtonText: "Quitar",
    cancelButtonText: "Conservar",
    focusCancel: true,
  });
  return result.isConfirmed;
}

export function mostrarCarritoVacio() {
  return dialog.fire({
    title: "Tu carrito está vacío",
    text: "Agrega un plato del menú para hacer tu pedido.",
  });
}

export function avisarProductoAgregado(nombre) {
  return Swal.fire({
    toast: true,
    position: "bottom",
    icon: "success",
    titleText: "Agregado al carrito",
    text: nombre,
    timer: 3000,
    showConfirmButton: false,
    showCloseButton: true,
    closeButtonAriaLabel: "Cerrar aviso",
    customClass: { container: "customer-toast", popup: "customer-dialog-popup" },
  });
}
