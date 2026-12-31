// The shapes of the section: names for what the generated client declares, nothing written by hand.
import type { components, paths } from '@lab/api-client';


type Schemas = components['schemas'];

export type Look = Schemas['MusicLook'];
export type LookChoice = Schemas['MusicLookChoice'];
export type LookPiece = LookChoice;
export type LookDetail = Schemas['MusicLookDetail'];
export type FilmScene = Schemas['MusicFilmScene'];
/** A scene proposed from the person's words, and what was asked that the look cannot show. Nothing of it is saved. */
export type SceneSuggestion = Schemas['MusicFilmSuggestion'];
export type FilmPlan = Schemas['MusicFilmPlan'];
export type FilmPlanAnswer = Schemas['MusicFilmPlanAnswer'];
export type Lettering = Schemas['MusicLettering'];
export type LookLetters = Schemas['MusicLookLetters'];
/** How the letter of the whole film is: whether it has one and how it looks. */
export type PlanLetter = Pick<FilmPlan, 'letter' | 'lettering'>;
export type Film = Schemas['MusicFilm'];
export type FilmStep = Film['step'];
export type DrawnPiece = Schemas['MusicPiece'];

/** The body of `POST /music-motion/pieces/{id}/film`. */
export type FilmRequest = NonNullable<paths['/api/music-motion/pieces/{id}/film']['post']['requestBody']>['content']['application/json'];

/** The body of `POST /music-motion/pieces/{id}/version`: the whole film in the other format, or the part from `from` to `to`. */
export type VersionRequest = NonNullable<paths['/api/music-motion/pieces/{id}/version']['post']['requestBody']>['content']['application/json'];
export type Excerpts = paths['/api/music-motion/pieces/{id}/excerpts']['get']['responses'][200]['content']['application/json'];
export type Excerpt = Excerpts['excerpts'][number];

/** `look` filters the list: the name of a look, or `any` for every piece made in one. */
export type DrawnQuery = NonNullable<paths['/api/music-motion/pieces']['get']['parameters']['query']>;
