import { demoMode } from "../demo/config";

const demoStorage = {
  getItem(key) {
    return sessionStorage.getItem("sgo-demo-customer:" + key);
  },
  setItem(key, value) {
    sessionStorage.setItem("sgo-demo-customer:" + key, value);
  },
  removeItem(key) {
    sessionStorage.removeItem("sgo-demo-customer:" + key);
  },
};

export const customerStorage = demoMode ? demoStorage : localStorage;
