import { ChangeDetectionStrategy, Component, LOCALE_ID, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DfFormSchema, DfOption, DynamicFormComponent } from '@core/dynamic-forms';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { Lang } from '../../../../core/language';
import { schemaFor } from '../../../../shared/dynamic/schema-loader';
import { LookChoice, LookDetail } from '../../../drawn-videos.types';
import { FIGURE, MAX_OTHERS, SceneChoice, pieceOf } from '../../scene-rules';
import actEn from './dynamic/forms.en.json';
import actEs from './dynamic/forms.es.json';
import addEn from './add/dynamic/forms.en.json';
import addEs from './add/dynamic/forms.es.json';

interface Row {
  name: string;
  title: string;
  /** `null` for a thing with no movements to choose. */
  schema: DfFormSchema | null;
  model: { act: string };
  upLabel: string;
  offLabel: string;
  canUp: boolean;
  canTakeOff: boolean;
}

/** The things of a scene, one by row with what it does: the first is the main one. */
@Component({
  selector: 'app-drawn-things',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, DynamicFormComponent, MatButtonModule, MatIconModule],
  templateUrl: './things.component.html',
  styleUrl: './things.component.scss',
})
export class ThingsComponent {
  private readonly lang: Lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';
  protected readonly figure = FIGURE;

  readonly look = input.required<LookDetail>();
  readonly choice = input.required<SceneChoice>();
  /** The person's movements, offered on top. */
  readonly mine = input<LookChoice[]>([]);
  readonly canWrite = input(false);
  readonly picked = output<Partial<SceneChoice>>();
  readonly write = output<void>();

  /** The same schema for the same choices, so that a form is not built again under the person's hands. */
  private readonly schemas = new Map<string, DfFormSchema>();
  private readonly names = computed(() => [this.choice().main, ...this.choice().others].filter(Boolean));

  protected readonly rows = computed<Row[]>(() => {
    const names = this.names();
    const { does, acts, main } = this.choice();
    return names.map((name, i) => {
      const piece = pieceOf(this.look(), name);
      const title = piece?.title[this.lang] ?? name;
      let options: DfOption[] = [];
      if (name === FIGURE) {
        options = [...this.mine(), ...this.look().gestures].map((c) => this.option(c));
      } else if (piece?.acts?.length) {
        options = [{ value: '', label: $localize`:@@drawn.things.automatic:Automatic` }, ...piece.acts.map((c) => this.option(c))];
      }
      return {
        name,
        title,
        schema: options.length ? this.filled(actEs, actEn, title, options) : null,
        model: { act: name === FIGURE ? does : (acts[name] ?? '') },
        upLabel: $localize`:@@drawn.things.up:Move “${title}:piece:” up`,
        offLabel: $localize`:@@drawn.things.remove:Take “${title}:piece:” off`,
        // the figure is the main thing where it is
        canUp: i > 0 && !(i === 1 && main === FIGURE),
        canTakeOff: names.length > 1 || name !== FIGURE,
      };
    });
  });

  protected readonly full = computed(() => this.names().length > MAX_OTHERS);
  protected readonly addSchema = computed(() => {
    const there = this.names();
    const options = this.look()
      .pieces.filter((p) => !there.includes(p.name))
      .map((c) => this.option(c));
    return options.length && !this.full() ? this.filled(addEs, addEn, null, options) : null;
  });

  private option(c: LookChoice): DfOption {
    return { value: c.name, label: c.title[this.lang] };
  }

  /** The schema of the file with the options of the server, and a name for a label when it is the thing's. */
  private filled(es: unknown, en: unknown, label: string | null, options: DfOption[]): DfFormSchema {
    const base = schemaFor({ es, en });
    const key = JSON.stringify([base.id, label, options]);
    let schema = this.schemas.get(key);
    if (!schema) {
      schema = { ...base, fields: base.fields.map((f) => ({ ...f, ...(label ? { label } : {}), options })) } as DfFormSchema;
      this.schemas.set(key, schema);
    }
    return schema;
  }

  protected moved(name: string, next: Record<string, unknown>): void {
    const act = String(next['act'] ?? '');
    if (name === FIGURE) {
      if (act && act !== this.choice().does) this.picked.emit({ does: act });
      return;
    }
    if (act === (this.choice().acts[name] ?? '')) return;
    const acts = { ...this.choice().acts, [name]: act };
    if (!act) delete acts[name];
    this.picked.emit({ acts });
  }

  protected up(index: number): void {
    const names = [...this.names()];
    [names[index - 1], names[index]] = [names[index], names[index - 1]];
    this.put(names);
  }

  /** Off the scene, not deleted: the change is applied, or not, with the others. */
  protected takeOff(index: number): void {
    this.put(this.names().filter((_, i) => i !== index));
  }

  protected add(next: Record<string, unknown>): void {
    const name = String(next['add'] ?? '');
    if (!name || this.names().includes(name)) return;
    this.put(name === FIGURE ? [FIGURE, ...this.names()] : [...this.names(), name]);
  }

  /** With nothing left, the figure, that goes anywhere. */
  private put(names: string[]): void {
    const acts = Object.fromEntries(Object.entries(this.choice().acts).filter(([piece]) => names.includes(piece)));
    this.picked.emit({ main: names[0] ?? FIGURE, others: names.slice(1), acts });
  }
}
