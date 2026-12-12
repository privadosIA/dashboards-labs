/**
 * The name this dashboard gives itself to the server on every generation and retouch it asks for (`client` in the
 * API; the form is `^[a-z0-9-]{1,32}$`). The server groups its statistics and metrics by it, so the host gives its own
 * (`client` of the options); this is only what the studio says when the host gives none.
 */
export const STUDIO_CLIENT = 'dashboard';

/**
 * The client a read of the history asks for: the host's own, or the studio's when it gave none or gave a name the server would refuse (`400`).
 * A history lists what its dashboard made, so it is read with the same name the dashboard makes things with.
 */
export const historyClient = (client?: string): string => (client !== undefined && /^[a-z0-9-]{1,32}$/.test(client) ? client : STUDIO_CLIENT);
