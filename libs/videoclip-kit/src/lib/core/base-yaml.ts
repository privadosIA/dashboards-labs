import { dump, load } from 'js-yaml';

/** What a path of the base project is made of: `defaults.animate.llm` is the key `llm` of `animate` of `defaults`. */
const pathOf = (field: string): string[] => field.split('.').filter(Boolean);

/** Writes `value` at `field` (a dotted path) of the base project, keeping what else it says. It throws when the base is not valid YAML or is not a mapping. */
export function setYamlPath(yaml: string, field: string, value: string | number): string {
  const doc = yaml.trim() === '' ? null : load(yaml);
  if (doc !== null && doc !== undefined && (typeof doc !== 'object' || Array.isArray(doc))) throw new Error('the base project is not a mapping');
  const root = (doc ?? {}) as Record<string, unknown>;
  const keys = pathOf(field);
  let at = root;
  for (const key of keys.slice(0, -1)) {
    const next = at[key];
    if (next === null || typeof next !== 'object' || Array.isArray(next)) at[key] = {};
    at = at[key] as Record<string, unknown>;
  }
  at[keys[keys.length - 1]] = value;
  return dump(root, { lineWidth: -1 });
}

/** Takes `field` out of the base project again, with the mappings it leaves empty, so the server completes it once more. */
export function unsetYamlPath(yaml: string, field: string): string {
  if (yaml.trim() === '') return yaml;
  const doc = load(yaml);
  if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) return yaml;
  const root = doc as Record<string, unknown>;
  const keys = pathOf(field);
  const chain: Record<string, unknown>[] = [root];
  for (const key of keys.slice(0, -1)) {
    const next = chain[chain.length - 1][key];
    if (next === null || typeof next !== 'object' || Array.isArray(next)) return yaml;
    chain.push(next as Record<string, unknown>);
  }
  delete chain[chain.length - 1][keys[keys.length - 1]];
  for (let i = chain.length - 1; i > 0; i--) if (Object.keys(chain[i]).length === 0) delete chain[i - 1][keys[i - 1]];
  return dump(root, { lineWidth: -1 });
}

/** The animation engine the base project names (`defaults.animate.engine`), or empty when it names none or is not valid YAML. */
export function engineOfYaml(yaml: string): string {
  try {
    const doc = yaml.trim() === '' ? null : (load(yaml) as { defaults?: { animate?: { engine?: unknown } } } | null);
    const engine = doc?.defaults?.animate?.engine;
    return typeof engine === 'string' ? engine : '';
  } catch {
    return '';
  }
}
