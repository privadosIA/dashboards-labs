import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { catchError, debounceTime, map, of, startWith, switchMap, type Observable } from 'rxjs';

import { formatSeconds } from '../../core/format';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { withOptions, withoutFields } from '../../core/with-options';
import type { ChopPiece, Continuity, PieceChoice, PieceKind, PieceLyrics, PlannedPiece, ProjectChoices, ProjectPlan, RetouchEngine } from '../../port/model';
import { failure } from '../../port/server.adapter';
import { VideoclipStore } from '../videoclip.store';
import enPiece from './dynamic/piece-choice.en.json';
import esPiece from './dynamic/piece-choice.es.json';
import enProject from './dynamic/project-step.en.json';
import esProject from './dynamic/project-step.es.json';

type FormModel = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | undefined => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));

/** The base project a new videoclip is made like: the output, the resolution and the animation engine. The scenes, the soundtrack and the subtitles are replaced. */
export const DEFAULT_BASE = 'project: videoclip\noutput:\n  mode: video\ndefaults:\n  resolution: 768x416\n  animate:\n    engine: ltx-2.3\n';

/** What a piece starts with: an outro is black, anything else is generated, and the lyrics follow the default. */
export const startingRow = (piece: Pick<ChopPiece, 'outro'>): FormModel => ({ kind: piece.outro ? 'black' : 'generated', lyrics: '', clip: '', clipStart: 0, clipAudio: false });

/** What the person chose for one piece, in the server's words; nothing that kind does not take is sent. */
export function choiceOf(row: FormModel, piece: Pick<ChopPiece, 'outro'>): PieceChoice {
  const kind = (text(row['kind']) || (piece.outro ? 'black' : 'generated')) as PieceKind;
  const lyrics = text(row['lyrics']) as PieceLyrics | '';
  const choice: PieceChoice = { kind };
  if (lyrics) choice.lyrics = lyrics;
  if (kind === 'clip') {
    choice.clip = text(row['clip']).trim();
    const start = num(row['clipStart']);
    if (start !== undefined) choice.clipStart = start;
    if (row['clipAudio'] === true) choice.clipAudio = true;
  }
  return choice;
}

/** A field the server filled in when the base project left it out: the warning is `<field> was not set: <value>`. */
export interface Completed {
  field: string;
  value: string;
}

const COMPLETED = /^(\S+) was not set: (.*)$/s;

/** The warnings that say the server completed a field of the base, apart from the other warnings (those that are not of that form stay warnings, whatever they hold). */
export function completedByServer(warnings: readonly string[]): { completed: Completed[]; others: string[] } {
  const completed: Completed[] = [];
  const others: string[] = [];
  for (const w of warnings) {
    const m = COMPLETED.exec(w.trim());
    if (m) completed.push({ field: m[1], value: m[2].trim() });
    else others.push(w);
  }
  return { completed, others };
}

/** The project's choices from the top form and the rows. Only what differs from the server's defaults is sent per piece. */
export function choicesOf(top: FormModel, rows: Readonly<Record<number, FormModel>>, pieces: readonly ChopPiece[], withId: boolean): ProjectChoices {
  const per: Record<number, PieceChoice> = {};
  for (const p of pieces) {
    const c = choiceOf(rows[p.n] ?? startingRow(p), p);
    const plain = c.kind === (p.outro ? 'black' : 'generated') && c.lyrics === undefined;
    if (!plain) per[p.n] = c;
  }
  const cross = num(top['crossfade']);
  const max = num(top['maxClipSeconds']);
  const chain = num(top['chainClips']);
  const continuity = text(top['continuity']) as Continuity | '';
  const engine = text(top['retouchEngine']) as RetouchEngine;
  return {
    ...(withId ? { id: text(top['id']).trim() } : {}),
    yaml: text(top['yaml']),
    lyrics: (text(top['lyrics']) || 'none') as PieceLyrics,
    ...(cross ? { crossfade: cross } : {}),
    ...(max ? { maxClipSeconds: max } : {}),
    ...(continuity ? { continuity } : {}),
    ...(continuity === 'continuous' && chain ? { chainClips: chain } : {}),
    ...(continuity && continuity !== 'look' && engine ? { retouchEngine: engine } : {}),
    ...(text(top['provider']).trim() ? { provider: text(top['provider']).trim() } : {}),
    ...(text(top['model']).trim() ? { model: text(top['model']).trim() } : {}),
    ...(Object.keys(per).length ? { pieces: per } : {}),
  };
}

type Check = { state: 'checking' } | { state: 'ok'; plan: ProjectPlan } | { state: 'refused'; message: string };

/** The fifth step: what each piece shows, the continuity, and a dry run that decides when the project can be made. */
@Component({
  selector: 'lab-project-step',
  imports: [DynamicFormComponent, AutoAnimateDirective],
  templateUrl: './project-step.html',
  styleUrl: './project-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectStep {
  protected readonly store = inject(VideoclipStore);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly format = formatSeconds;

  private readonly baseTop = withoutFields(pickSchema('project-step', { en: enProject, es: esProject }, this.lang), 'yaml');
  private readonly basePiece = pickSchema('piece-choice', { en: enPiece, es: esPiece }, this.lang);

  protected readonly pieces = computed(() => this.store.chop()?.pieces ?? []);
  protected readonly castApproved = computed(() => this.store.treatment()?.castApproved === true);
  protected readonly top = signal<FormModel>({ id: '', continuity: 'look', lyrics: 'none', crossfade: 0 });
  /** The base project the new one is made like, in the Advanced block (closed unless the person opens it); the server completes what it leaves out. */
  protected readonly yaml = signal(DEFAULT_BASE);
  protected readonly yamlValid = computed(() => this.yaml().trim() !== '');
  /** The base as it goes to the server: the form's choices with the YAML of the Advanced block. */
  private readonly withYaml = computed<FormModel>(() => ({ ...this.top(), yaml: this.yaml() }));
  protected readonly topValid = signal(false);
  protected readonly rows = signal<Readonly<Record<number, FormModel>>>({});

  /** Cast, Continuous and Key frames are offered only with the cast approved. */
  protected readonly topSchema = computed(() => {
    const labels = this.t.project;
    return withOptions(this.baseTop, 'continuity', [
      { value: 'look', label: labels.continuityLook },
      { value: 'cast', label: labels.continuityCast, disabled: !this.castApproved() },
      { value: 'continuous', label: labels.continuityContinuous, disabled: !this.castApproved() },
      { value: 'keyframes', label: labels.continuityKeyframes, disabled: !this.castApproved() },
    ]);
  });
  /** Black is for the silent end only. */
  protected readonly normalSchema = withOptions(this.basePiece, 'kind', (this.basePiece.fields.find((f) => 'key' in f && f.key === 'kind') as { options: { value: string; label: string }[] }).options.filter((o) => o.value !== 'black'));
  protected readonly outroSchema = this.basePiece;

  private readonly rowsKey = computed(() => this.pieces().map((p) => `${p.n}${p.outro ? 'o' : ''}`).join(','));
  protected readonly choices = computed(() => choicesOf(this.withYaml(), this.rows(), this.pieces(), false));
  protected readonly continuity = computed(() => text(this.top()['continuity']) || 'look');
  protected readonly retouchEngine = computed(() => text(this.top()['retouchEngine']) as RetouchEngine);
  /** Something in a clip piece is missing, which the dry run cannot know yet. */
  protected readonly clipsNamed = computed(() => this.pieces().every((p) => choiceOf(this.rows()[p.n] ?? startingRow(p), p).kind !== 'clip' || (choiceOf(this.rows()[p.n] ?? startingRow(p), p).clip ?? '') !== ''));

  /** The server's answer to the project as it is now (a dry run, a moment after the last change). */
  private readonly checks$: Observable<Check> = toObservable(this.choices).pipe(
    debounceTime(250),
    switchMap(
      (choices): Observable<Check> =>
        this.store.dryRun(choices).pipe(
          map((plan): Check => ({ state: 'ok', plan })),
          catchError((e: unknown) => of<Check>({ state: 'refused', message: failure(e).message })),
          startWith<Check>({ state: 'checking' }),
        ),
    ),
  );
  protected readonly check = toSignal(this.checks$, { initialValue: { state: 'checking' } as Check });
  protected readonly plan = computed(() => {
    const c = this.check();
    return c.state === 'ok' ? c.plan : null;
  });
  /** What the server completed in the base, and the warnings that are about something else. */
  protected readonly warned = computed(() => completedByServer(this.plan()?.warnings ?? []));
  protected readonly refusal = computed(() => {
    const c = this.check();
    return c.state === 'refused' ? c.message : '';
  });
  protected readonly canMake = computed(() => this.check().state === 'ok' && this.topValid() && this.yamlValid() && this.clipsNamed() && this.store.busy() === null);
  protected readonly making = computed(() => this.store.busy() === 'project');
  protected readonly made = this.store.made;

  constructor() {
    // A different chop means different pieces: every piece starts again from what the server says about it.
    effect(() => {
      this.rowsKey();
      untracked(() => this.rows.set(Object.fromEntries(this.pieces().map((p) => [p.n, startingRow(p)]))));
    });
  }

  protected schemaFor(p: ChopPiece) {
    return p.outro ? this.outroSchema : this.normalSchema;
  }

  protected changeRow(piece: ChopPiece, model: FormModel): void {
    const before = this.rows()[piece.n] ?? startingRow(piece);
    let next = model;
    // A motion piece already shows its lines in the typography: it starts with no lyrics on top.
    if (model['kind'] === 'motion' && before['kind'] !== 'motion' && !model['lyrics']) next = { ...model, lyrics: 'none' };
    this.rows.update((rows) => ({ ...rows, [piece.n]: next }));
  }

  protected rowOf(p: ChopPiece): FormModel {
    return this.rows()[p.n] ?? startingRow(p);
  }

  protected kindOf(p: ChopPiece): string {
    return text(this.rowOf(p)['kind']);
  }

  /** What the dry run planned for a piece, if it did. */
  protected plannedOf(n: number): PlannedPiece | undefined {
    return this.plan()?.pieces.find((q) => q.n === n);
  }

  protected shotsOf(n: number) {
    return this.plan()?.shots.filter((s) => s.piece === n) ?? [];
  }

  protected make(): void {
    if (this.canMake()) this.store.makeProject(choicesOf(this.withYaml(), this.rows(), this.pieces(), true));
  }
}
