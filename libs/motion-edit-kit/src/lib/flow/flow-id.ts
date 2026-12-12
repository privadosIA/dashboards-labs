/** A random word of letters and digits (six characters) from the browser's generator, which is there in a page served over plain http too. */
export const randomSuffix = (): string => crypto.getRandomValues(new Uint32Array(1))[0].toString(36).padStart(7, '0').slice(0, 6);

/** The id of a new flow: when it was made, and a random suffix so two made in the same millisecond differ. */
export const flowId = (now: number): string => `flow-${now.toString(36)}-${randomSuffix()}`;
