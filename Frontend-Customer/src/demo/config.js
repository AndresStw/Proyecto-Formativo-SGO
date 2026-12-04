export const demoMode = import.meta.env.VITE_DEMO_MODE === "true";

export function demoAdapter(app) {
  return async (config) => {
    const { dispatchDemo } = await import("./dispatch.js");
    return dispatchDemo(app, config);
  };
}
