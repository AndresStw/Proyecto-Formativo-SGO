import { demoMode } from "../../Frontend-Customer/src/demo/config";
import { createContext, useEffect, useState } from "react";
import { storedToken, streamOrders } from "./api";

export const OrdersRevision = createContext(0);

export function useOrdersUpdates(user, onEndSession) {
  const [updates, setUpdates] = useState({
    revision: 0,
    count: 0,
    notice: "",
    token: null,
  });
  const role = user?.role;

  useEffect(() => {
    if (!role || demoMode) return;
    const controller = new AbortController();
    const token = storedToken();
    let previous;
    let timer;

    function onUpdate(orders) {
      const count = orders.length;
      const ids = new Set(orders.map((order) => order.id));
      const receivesAlerts = role === "MESERO" || role === "CAJERO";
      const newOrders =
        previous && receivesAlerts
          ? orders.filter((order) => !previous.has(order.id))
          : [];
      setUpdates((state) => ({
        revision: state.revision + 1,
        token,
        count,
        notice: newOrders.length
          ? `Hay ${newOrders.length} pedido(s) ${role === "MESERO" ? "por servir" : "por cobrar"}.`
          : "",
      }));
      previous = ids;
    }

    async function open() {
      try {
        await streamOrders(token, controller.signal, onUpdate, () => {
          if (!controller.signal.aborted && storedToken() === token)
            onEndSession();
        });
      } catch {
        // Reintenta conexiones interrumpidas sin descartar la sesión del usuario.
      }
      if (!controller.signal.aborted && storedToken() === token)
        timer = setTimeout(open, 2000);
    }

    open();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [role, onEndSession]);

  return updates.token === storedToken()
    ? updates
    : { revision: 0, count: 0, notice: "" };
}
