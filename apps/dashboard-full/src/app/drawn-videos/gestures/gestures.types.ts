// The shapes of the written movements: names for what the generated client declares.
import type { components, paths } from '@lab/api-client';

type Schemas = components['schemas'];

/** A movement the person wrote and kept. */
export type Gesture = Schemas['MusicGesture'];
/** A request for a movement and how it goes. */
export type GestureJob = Schemas['MusicGestureJob'];
export type GestureAttempt = Schemas['MusicGestureAttempt'];
/** The body of `POST /music-motion/gestures`. */
export type GestureRequest = NonNullable<paths['/api/music-motion/gestures']['post']['requestBody']>['content']['application/json'];

const ENDED: readonly GestureJob['state'][] = ['done', 'failed', 'cancelled'];

export const isWorking = (job: GestureJob | null | undefined): boolean => !!job && !ENDED.includes(job.state);
