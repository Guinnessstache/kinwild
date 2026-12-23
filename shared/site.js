// Where the city stands: [x, z]. The server picks a spot with no player buildings on it, once, and remembers it (see server/site.js);
// browsers get the server's choice from this same address. The value here is only used by tools that run without a server.
export const SITE = globalThis.KW_SITE || [300, 40];
