import type { DfFormSchema } from '@core/dynamic-forms';

/** The schema without the fields with these keys. */
export const withoutFields = (schema: DfFormSchema, ...keys: string[]): DfFormSchema => ({
  ...schema,
  fields: schema.fields.filter((f) => !('key' in f) || !keys.includes(f.key as string)),
});

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

/** The schema with the options (and, when given, the default) of the field with this key set from code: a JSON schema cannot know what only the screen knows. */
export const withOptions = (schema: DfFormSchema, key: string, options: readonly Option[], defaultValue?: string): DfFormSchema => ({
  ...schema,
  fields: schema.fields.map((f) => (!('key' in f) || f.key !== key ? f : { ...f, options: [...options], ...(defaultValue !== undefined ? { defaultValue } : {}) })),
});
