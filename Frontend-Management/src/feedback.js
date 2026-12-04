import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";

const dialog = Swal.mixin({
  customClass: { popup: "management-dialog" },
  confirmButtonColor: "#2e7d32",
  cancelButtonColor: "#52645a",
  heightAuto: false,
});

export async function confirmAction(text, confirmButtonText = "Confirmar") {
  const result = await dialog.fire({
    title: "Confirma la acción",
    text,
    icon: "warning",
    showCancelButton: true,
    cancelButtonText: "Volver",
    confirmButtonText,
    target: document.querySelector(".mobile-editor[open]") || document.body,
    focusCancel: true,
    reverseButtons: true,
  });
  return result.isConfirmed;
}

export function showErrorReport(message) {
  return dialog.fire({
    title: "Detalle del problema",
    text: "Puedes copiar el mensaje para reportarlo. Si falló una operación, comprueba su estado antes de reintentar.",
    input: "textarea",
    inputLabel: "Mensaje",
    inputValue: message,
    inputAttributes: { readonly: "" },
    confirmButtonText: "Cerrar",
  });
}
