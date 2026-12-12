export interface RecipeField {
  key: string;
  label: string;
  value: string;
}

/** The names of the settings a recipe usually carries, in words; any other primitive keeps its own name. */
function label(key: string): string {
  switch (key) {
    case 'engine':
      return $localize`:@@recipe.field.engine:Engine`;
    case 'model':
      return $localize`:@@recipe.field.model:Model`;
    case 'seed':
      return $localize`:@@recipe.field.seed:Seed`;
    case 'steps':
      return $localize`:@@recipe.field.steps:Steps`;
    case 'cfg':
      return $localize`:@@recipe.field.cfg:CFG scale`;
    case 'width':
      return $localize`:@@recipe.field.width:Width`;
    case 'height':
      return $localize`:@@recipe.field.height:Height`;
    case 'strength':
      return $localize`:@@recipe.field.strength:Strength`;
    default:
      return key;
  }
}

const primitive = (v: unknown): v is string | number | boolean => ['string', 'number', 'boolean'].includes(typeof v);

/**
 * The main fields of a recipe as a list: its engine and model, then the primitive values of its `settings` (seed, steps, size…). The recipe is a free
 * object in the contract, so what is not there is left out and what is not a primitive (a list, a nested object) is not guessed at.
 */
export function recipeFields(recipe: Record<string, unknown> | undefined): RecipeField[] {
  if (!recipe) return [];
  const fields: RecipeField[] = [];
  for (const key of ['engine', 'model']) {
    const value = recipe[key];
    if (primitive(value) && String(value) !== '') fields.push({ key, label: label(key), value: String(value) });
  }
  const settings = recipe['settings'];
  if (settings && typeof settings === 'object' && !Array.isArray(settings)) {
    for (const [key, value] of Object.entries(settings)) {
      if (primitive(value) && String(value) !== '') fields.push({ key, label: label(key), value: String(value) });
    }
  }
  return fields;
}
