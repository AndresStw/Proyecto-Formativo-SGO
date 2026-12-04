import { demoMode } from "./config";
import "./notice.css";

export default function DemoNotice() {
  if (!demoMode) return null;

  return (
    <div className="sgo-demo-notice">
      <strong>Modo demo</strong>
      <span>Datos de prueba. Los cambios son locales a esta pestaña.</span>
    </div>
  );
}
