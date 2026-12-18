import { dump, load } from 'js-yaml';

/** Writes `value` at `field` (a dotted path such as `defaults.animate.engine`) of a project's YAML, keeping what else it says. It throws when the YAML is not a mapping. */
export function setYamlPath(yaml: string, field: string, value: string): string {
  const doc = yaml.trim() === '' ? null : load(yaml);
  if (doc !== null && doc !== undefined && (typeof doc !== 'object' || Array.isArray(doc))) throw new Error('the project is not a mapping');
  const root = (doc ?? {}) as Record<string, unknown>;
  const keys = field.split('.').filter(Boolean);
  let at = root;
  for (const key of keys.slice(0, -1)) {
    const next = at[key];
    if (next === null || typeof next !== 'object' || Array.isArray(next)) at[key] = {};
    at = at[key] as Record<string, unknown>;
  }
  at[keys[keys.length - 1]] = value;
  return dump(root, { lineWidth: -1 });
}
