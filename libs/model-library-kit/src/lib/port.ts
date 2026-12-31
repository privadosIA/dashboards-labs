import { InjectionToken } from '@angular/core';
import type { Observable } from 'rxjs';

/** A pack of 3D models: one of the server's list or one the person imported. */
export interface ModelPack {
  readonly id: string;
  readonly name: string;
  readonly author: string;
  readonly licence: string;
  /** Whether the licence asks for the author to be named. */
  readonly attribution: boolean;
  readonly source: 'catalog' | 'user' | 'generated';
  /** The page the pack comes from, when it has one (a Kenney pack's page asks for donations). */
  readonly page?: string;
  readonly version?: string;
  readonly size_bytes: number;
  readonly description?: string;
  readonly tags: readonly string[];
  readonly state: 'available' | 'installing' | 'installed' | 'failed';
  /** Why a pack is `failed`, in the server's words. */
  readonly error?: string;
  /** Only while the pack is `installing`: the bytes of the zip downloaded so far and its size. */
  readonly progress?: { readonly done: number; readonly total: number };
  /** How many models it has when installed. */
  readonly models: number;
  readonly skipped?: readonly { readonly file?: string; readonly reason?: string }[];
}

/** A model of the catalog (an installed pack's). `id` is `<pack>/<name>`, what `from` takes. */
export interface LibraryModel {
  readonly id: string;
  readonly pack: string;
  readonly name: string;
  readonly tags: readonly string[];
  readonly clips: readonly string[];
  readonly triangles: number;
  readonly needs: readonly string[];
  /** For a generated model, its engine's licence. */
  readonly licence: string;
  readonly author: string;
  readonly attribution: boolean;
  /** Where it comes from. */
  readonly source?: ModelSource;
  /** Only for a generated model: the text it was made from (or the name of the picture). */
  readonly prompt?: string;
  readonly engine?: string;
  readonly engine_version?: string;
  readonly generated_at?: string;
  /** Only for a generated model made by a project or a generation: which one, and the name the entry gave it. */
  readonly project?: string;
  readonly entry?: string;
  /** Only for a generated model that was asked for as adult content. */
  readonly adult?: boolean;
}

export type ModelSource = 'catalog' | 'user' | 'generated';

/** What the catalog is asked for; every field is optional. */
export interface CatalogQuery {
  readonly q?: string;
  readonly pack?: string;
  readonly tag?: string;
  readonly hasClips?: boolean;
  readonly source?: ModelSource;
  readonly engine?: string;
  readonly project?: string;
  readonly limit?: number;
  readonly offset?: number;
}

export interface CatalogPage {
  readonly models: readonly LibraryModel[];
  readonly total: number;
}

/** What copying a model into a place answers: the file's name there and the pictures it brought, and whether anything was written (`false` when it was already there). */
export interface ModelCopy {
  readonly name: string;
  readonly pictures: readonly string[];
  readonly added: boolean;
}

/** A file of a place (a project's sources or a piece): a model with what was read of it, or a picture a model names. */
export interface PlacedFile {
  readonly name: string;
  readonly kind: 'model' | 'picture';
  readonly size: number;
  readonly clips?: readonly string[];
  readonly triangles?: number;
  readonly needs?: readonly string[];
}

/** How far the download of a model's file has got: the bytes that arrived, the size when the server said it, and the file itself in the last step. */
export interface ModelFileStep {
  readonly loaded: number;
  readonly total: number | null;
  readonly bytes?: ArrayBuffer;
}

/** Why an operation was refused: the status the server answered with and the words it gave (the views turn it into their own sentence). */
export class LibraryFailed extends Error {
  constructor(
    readonly status: number,
    /** The server's own words when it gave any. */
    readonly said = '',
    /** The server's code for why (`reason`) when it gave one: an engine that cannot be used says which part is missing. */
    readonly reason = '',
  ) {
    super(said || `status ${status}`);
    this.name = 'LibraryFailed';
  }
}

/** What the catalog, the viewer and the picker need from the server. Every operation refuses with `LibraryFailed`. */
export interface ModelLibraryPort {
  /** The installed and known packs, for the filters of the catalog. */
  packs(): Observable<ModelPack[]>;
  catalog(query: CatalogQuery): Observable<CatalogPage>;
  /** The picture of a model (a `503` is a `LibraryFailed`: the pack has no preview and Blender is missing). */
  thumbnail(pack: string, name: string): Observable<Blob>;

  /**
   * The model's `.glb` (`GET .../file`), step by step; unsubscribing cancels the download. A server that does not serve it yet answers `404`, which is a `LibraryFailed` with status 404
   * (the viewer then keeps the thumbnail and says so).
   */
  file(pack: string, name: string): Observable<ModelFileStep>;

  /** The engines that make models, by id; `null` when the server has no 3D service (503): nothing about making models is then offered. */
  engines(): Observable<Readonly<Record<string, unknown>> | null>;
}

/**
 * Where models are kept and used: a project's sources, or a piece. A host gives one bound to the place it is showing; a host with no place (a request that has no project) gives none, and nothing of models is offered.
 */
export interface ModelPlacePort {
  /** Whether the server can keep models here at all (a server older than the library cannot): a host that is not sure yet says `false`, and nothing of models is offered until it says `true`. Absent means always. */
  readonly available?: () => boolean;
  list(): Observable<PlacedFile[]>;
  /** Uploads a `.glb` or a picture a model names (`409` for a name that exists, `400` for a file that is not usable). */
  upload(name: string, file: Blob): Observable<void>;
  remove(name: string): Observable<void>;
  /** Copies `from` (`<pack>/<model>`) with the pictures it needs. */
  add(from: string, name?: string): Observable<ModelCopy>;
}

export const MODEL_LIBRARY_PORT = new InjectionToken<ModelLibraryPort>('MODEL_LIBRARY_PORT');
export const MODEL_PLACE_PORT = new InjectionToken<ModelPlacePort>('MODEL_PLACE_PORT');
