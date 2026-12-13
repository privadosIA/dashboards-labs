/** The hosts a file may always be downloaded from, which the server allows without being asked. */
export const FIXED_HOSTS: readonly string[] = ['huggingface.co', 'hf.co', 'civitai.com', 'github.com'];

/** A host name as the server takes it: lowercase labels of letters, digits and hyphens joined by dots, with no scheme, port, path, user or spaces. */
const HOST_NAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

export const normalizeHost = (text: string): string => text.trim().toLowerCase();

export const isHostName = (text: string): boolean => HOST_NAME.test(normalizeHost(text));

/** The list with `text` added (lowercase, once); the same list when it is already there. */
export function withHost(hosts: readonly string[], text: string): string[] {
  const host = normalizeHost(text);
  return hosts.includes(host) ? [...hosts] : [...hosts, host];
}

export const withoutHost = (hosts: readonly string[], host: string): string[] => hosts.filter((h) => h !== host);
