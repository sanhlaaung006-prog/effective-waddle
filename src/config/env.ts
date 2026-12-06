/** Build-time public configuration. Never put private provider credentials here. */
export const GATEWAY_URL = String(import.meta.env.VITE_TUTORTWIN_GATEWAY_URL ?? "").replace(/\/$/, "");
export const gatewayAvailable = Boolean(GATEWAY_URL);
