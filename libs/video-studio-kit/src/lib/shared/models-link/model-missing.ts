import { ApiError } from '@lab/api-client';

/**
 * Whether a refusal of the server is "the model is not installed" (503 with `reason` `model_missing`), which is fixed by downloading it,
 * and not "it does not fit this machine", which is not.
 */
export const isModelMissing = (e: unknown): boolean => e instanceof ApiError && e.reason === 'model_missing';
