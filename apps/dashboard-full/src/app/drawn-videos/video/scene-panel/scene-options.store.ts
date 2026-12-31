import { Injectable, WritableSignal, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { DfOption } from '@core/dynamic-forms';

import { OptionSourceRegistry } from '../../../shared/dynamic/option-sources';
/** The fields of the panel whose choices change with the scene. */
export type SceneField = 'set' | 'light' | 'shot' | 'word';
export type SceneOptions = Record<SceneField, DfOption[]>;

/** The choices of the scene being changed, for the form of the panel: its schema asks for them by name (`drawn:set`…). */
@Injectable({ providedIn: 'root' })
export class SceneOptionsStore {
  private readonly fields: Record<SceneField, WritableSignal<DfOption[]>> = {
    set: signal([]),
    light: signal([]),
    shot: signal([]),
    word: signal([]),
  };

  constructor() {
    const registry = inject(OptionSourceRegistry);
    for (const [name, field] of Object.entries(this.fields)) {
      const options$ = toObservable(field);
      registry.register(`drawn:${name}`, () => options$);
    }
  }

  offer(options: SceneOptions): void {
    for (const [name, list] of Object.entries(options)) this.fields[name as SceneField].set(list);
  }
}
