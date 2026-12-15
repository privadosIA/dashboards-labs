import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { BusyAbandoned, BusyScope } from '@lab/busy-ui';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { catchError, debounceTime, map, of, startWith, switchMap, type Observable } from 'rxjs';

import { engineOfYaml, setYamlPath, unsetYamlPath } from '../../core/base-yaml';
import { formatSeconds } from '../../core/format';
import { revealWhenSettled } from '../../core/reveal';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { withOptions, withoutFields } from '../../core/with-options';
import type { ChopPiece, Continuity, ImageModel, PieceChoice, PieceKind, PieceLyrics, PlannedPiece, ProjectChoices, ProjectPlan, RetouchEngine } from '../../port/model';
import { failure } from '../../port/server.adapter';
import { VideoclipStore } from '../videoclip.store';
import enPiece from './dynamic/piece-choice.en.json';
import esPiece from './dynamic/piece-choice.es.json';
import enModels from './dynamic/project-models.en.json';
import enProject from './dynamic/project-step.en.json';
import esModels from './dynamic/project-models.es.json';
import esProject from './dynamic/project-step.es.json';

export { engineOfYaml, setYamlPath, unsetYamlPath };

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
  const imageModel = text(top['imageModel']).trim(); // from the models card, merged with the top form
  return {
    ...(withId ? { id: text(top['id']).trim() } : {}),
    yaml: text(top['yaml']),
    lyrics: (text(top['lyrics']) || 'none') as PieceLyrics,
    ...(cross ? { crossfade: cross } : {}),
    ...(max ? { maxClipSeconds: max } : {}),
    ...(continuity ? { continuity } : {}),
    ...(continuity === 'continuous' && chain ? { chainClips: chain } : {}),
    ...(continuity && continuity !== 'look' && engine ? { retouchEngine: engine } : {}),
    ...(imageModel ? { imageModel } : {}),
    ...(text(top['provider']).trim() ? { provider: text(top['provider']).trim() } : {}),
    ...(text(top['model']).trim() ? { model: text(top['model']).trim() } : {}),
    ...(Object.keys(per).length ? { pieces: per } : {}),
  };
}

type Check = { state: 'checking' } | { state: 'stopped' } | { state: 'ok'; plan: ProjectPlan } | { state: 'refused'; message: string };

/** The fifth step: what each piece shows, the continuity, and a dry run that decides when the project can be made. */
@Component({
  selector: 'lab-project-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, BusyScope, ConfirmDelete, MatIconModule, MatTooltip],
  templateUrl: './project-step.html',
  styleUrl: './project-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectStep {
  protected readonly store = inject(VideoclipStore);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly format = formatSeconds;

  private readonly baseModels = pickSchema('project-models', { en: enModels, es: esModels }, this.lang);
  private readonly baseTop = withoutFields(pickSchema('project-step', { en: enProject, es: esProject }, this.lang), 'yaml');
  private readonly basePiece = pickSchema('piece-choice', { en: enPiece, es: esPiece }, this.lang);

  protected readonly pieces = computed(() => this.store.chop()?.pieces ?? []);
  protected readonly castApproved = computed(() => this.store.treatment()?.castApproved === true);
  /** There is a treatment and it names no characters: the continuities that keep a face have nothing to keep. */
  protected readonly treatmentHasNoCast = computed(() => {
    const t = this.store.treatment();
    return t !== null && t.cast.length === 0;
  });
  protected readonly top = signal<FormModel>({ id: '', continuity: 'look', lyrics: 'none', crossfade: 0 });
  /** The models the project is made with: what draws the pictures and what makes the clips. Empty is what the base or the server decides. */
  protected readonly models = signal<FormModel>({ imageModel: '', animationEngine: engineOfYaml(DEFAULT_BASE), retouchEngine: '' });
  /** The engine the combo and the base project agree on: a change of the combo is written in the base once. */
  private lastEngine = engineOfYaml(DEFAULT_BASE);
  /** The base project the new one is made like, in the Advanced block (closed unless the person opens it); the server completes what it leaves out. */
  protected readonly yaml = signal(DEFAULT_BASE);
  protected readonly yamlValid = computed(() => this.yaml().trim() !== '');
  /** The base as it goes to the server: the form's choices with the YAML of the Advanced block. */
  private readonly withYaml = computed<FormModel>(() => ({ ...this.top(), ...this.models(), yaml: this.yaml() }));
  protected readonly topValid = signal(false);
  protected readonly rows = signal<Readonly<Record<number, FormModel>>>({});

  /** The models that draw, as the last dry run said: kept while the next one runs, so the list does not blink away under the person's hand. */
  protected readonly imageModels = signal<readonly ImageModel[]>([]);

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

  /** The models card: the engine and the image model, each with what it takes in time on this machine. The models come from the server (the engines from its generation options, the image models from the dry run); the one that does not fit is listed but cannot be chosen. */
  protected readonly modelsSchema = computed(() => {
    const labels = this.t.project;
    const engines = this.store.animationEngines();
    const named = engineOfYaml(this.yaml());
    const listed = engines.some((e) => e.id === named) || !named ? engines : [...engines, { id: named, name: named, available: true, clipSeconds: 0, audio: false, completed: true }];
    const withEngine = withOptions(this.baseModels, 'animationEngine', listed.length ? listed.map((e) => ({ value: e.id, label: labels.engineOption(e, this.scenes()), disabled: !e.available || (!e.completed && e.id !== named) })) : [{ value: engineOfYaml(DEFAULT_BASE), label: engineOfYaml(DEFAULT_BASE) }]);
    const withImage = withOptions(withEngine, 'imageModel', [{ value: '', label: labels.imageModelAuto }, ...this.imageModels().map((m) => ({ value: m.id, label: labels.imageModelOption(m, this.scenes()), disabled: !m.fits }))]);
    // The model that redraws the cast is only there when the continuity uses the cast.
    return this.continuity() === 'look' ? withoutFields(withImage, 'retouchEngine') : withImage;
  });
  /** Black is for the silent end only. */
  protected readonly normalSchema = withOptions(this.basePiece, 'kind', (this.basePiece.fields.find((f) => 'key' in f && f.key === 'kind') as { options: { value: string; label: string }[] }).options.filter((o) => o.value !== 'black'));
  protected readonly outroSchema = this.basePiece;

  private readonly rowsKey = computed(() => this.pieces().map((p) => `${p.n}${p.outro ? 'o' : ''}`).join(','));
  protected readonly choices = computed(() => choicesOf(this.withYaml(), this.rows(), this.pieces(), false));
  protected readonly continuity = computed(() => text(this.top()['continuity']) || 'look');
  protected readonly retouchEngine = computed(() => text(this.models()['retouchEngine']) as RetouchEngine);
  /** Something in a clip piece is missing, which the dry run cannot know yet. */
  protected readonly clipsNamed = computed(() => this.pieces().every((p) => choiceOf(this.rows()[p.n] ?? startingRow(p), p).kind !== 'clip' || (choiceOf(this.rows()[p.n] ?? startingRow(p), p).clip ?? '') !== ''));

  /** The part of the screen the check veils: what the check fills in (the pieces, the warnings and the verdict), not the form of the top, so the name can still be typed. */
  private readonly checkScope = viewChild(BusyScope);

  /** The row with the verdict and the button that makes the project: the page goes down to it when a check ends and it is below what is on screen. */
  private readonly verdictEnd = viewChild<ElementRef<HTMLElement>>('verdictEnd');

  /** The server's answer to the project as it is now (a dry run, a moment after the last change). */
  private readonly checks$: Observable<Check> = toObservable(this.choices).pipe(
    debounceTime(250),
    switchMap(
      (choices): Observable<Check> =>
        this.store.dryRun(choices, this.checkScope()).pipe(
          map((plan): Check => ({ state: 'ok', plan })),
          catchError((e: unknown) => of<Check>(e instanceof BusyAbandoned ? { state: 'stopped' } : { state: 'refused', message: failure(e).message })),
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
  /** How many pictures and clips the project makes (one of each per scene of a generated piece), as the last dry run said: it is what the times are multiplied by. */
  protected readonly scenes = signal(0);

  /** What the project costs in time with the models chosen: the pictures and the clips, said in one line. */
  protected readonly timeLine = computed(() => {
    const n = this.scenes();
    const all = this.imageModels();
    const chosen = text(this.models()['imageModel']);
    const image = all.find((m) => m.id === chosen) ?? all.find((m) => m.current) ?? all.find((m) => m.isDefault);
    const engine = this.store.animationEngines().find((x) => x.id === text(this.models()['animationEngine']));
    if (!n || image?.secondsPerPicture === undefined || engine?.secondsFrom === undefined) return '';
    const span = (s: number) => (s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);
    const clips = engine.secondsFrom === (engine.secondsTo ?? engine.secondsFrom) ? span(engine.secondsFrom * n) : `${span(engine.secondsFrom * n)}–${span((engine.secondsTo ?? engine.secondsFrom) * n)}`;
    return this.t.project.timeEstimate(span(image.secondsPerPicture * n), clips, n);
  });

  /** What the engine chosen takes and gives on this machine. */
  protected readonly engineInfo = computed(() => {
    const e = this.store.animationEngines().find((x) => x.id === text(this.models()['animationEngine']));
    return e ? this.t.project.engineInfo(e, this.scenes()) : '';
  });

  /** What choosing the image model means on this machine: the one chosen, or the one the project has (or the server's default) when the choice is automatic. */
  protected readonly imageInfo = computed(() => {
    const all = this.imageModels();
    const chosen = text(this.models()['imageModel']);
    const model = all.find((m) => m.id === chosen) ?? (chosen ? undefined : (all.find((m) => m.current) ?? all.find((m) => m.isDefault)));
    return model ? this.t.project.imageModelInfo(model, this.scenes()) : '';
  });
  protected readonly warned = computed(() => completedByServer(this.plan()?.warnings ?? []));
  /** Why the base project could not take the change of engine (it is not valid YAML), or empty. */
  protected readonly baseProblem = signal('');
  /** What the server completed, to be read: the files it will use. `output.file` is left out (it is the project's own name) and the image model is chosen in its own combo above. */
  protected readonly completedRows = computed(() => this.warned().completed.filter((c) => c.field !== 'output.file'));
  protected readonly refusal = computed(() => {
    const c = this.check();
    return c.state === 'refused' ? c.message : '';
  });
  protected readonly canMake = computed(() => this.check().state === 'ok' && this.topValid() && this.yamlValid() && this.clipsNamed() && this.store.busy() === null);
  protected readonly making = computed(() => this.store.busy() === 'project');
  protected readonly made = this.store.made;

  constructor() {
    this.store.loadAnimationEngines();
    // A change of the engine in the combo is written in the base project.
    effect(() => {
      const chosen = text(this.models()['animationEngine']);
      untracked(() => {
        if (chosen && chosen !== this.lastEngine) {
          this.lastEngine = chosen;
          this.applyEngine(chosen);
        }
      });
    });
    // The screen is long: when a check ends and the project is complete (it has its name and the server accepts it), the page goes down to the button that makes it, if it is out of sight. With the name still to give (a project opened as it was) it stays where it is.
    let wasChecking = true;
    effect(() => {
      const checking = this.check().state === 'checking';
      const ended = wasChecking && !checking;
      wasChecking = checking;
      if (ended) untracked(() => revealWhenSettled(() => this.verdictEnd()?.nativeElement, () => this.canMake()));
    });
    effect(() => {
      const planned = this.plan();
      if (planned) untracked(() => this.scenes.set(planned.pieces.filter((p) => p.kind === 'generated').reduce((n, p) => n + p.scenes.length, 0)));
    });
    effect(() => {
      const models = this.plan()?.imageModels;
      if (models?.length) untracked(() => this.imageModels.set(models));
    });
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

  /** What the question before deleting the made project says: what goes with it and, apart, what stays of the song. */
  protected readonly deleteRequest = computed<ConfirmRequest>(() => ({
    thing: this.made()?.id ?? '',
    noun: this.t.project.deleteNoun,
    lost: [this.t.project.lostScenes, this.t.project.lostMade],
    kept: [this.t.project.keptSong],
  }));

  protected deleteMade(): void {
    this.store.deleteMadeProject();
  }

  /** The person chose another animation engine: it is written in the base project (the Advanced block), the server completes the files of the new engine when the base names none, and the project is checked again. */
  private applyEngine(id: string): void {
    try {
      this.yaml.set(setYamlPath(this.yaml(), 'defaults.animate.engine', id));
      this.baseProblem.set('');
    } catch (e) {
      this.baseProblem.set(e instanceof Error ? e.message : String(e));
    }
  }

  /** The base project was written by hand: the engine combo follows what it says. */
  protected onYaml(value: string): void {
    this.yaml.set(value);
    const engine = engineOfYaml(value);
    if (engine) {
      this.lastEngine = engine;
      this.models.update((m) => ({ ...m, animationEngine: engine }));
    }
  }

  protected make(): void {
    if (this.canMake()) this.store.makeProject(choicesOf(this.withYaml(), this.rows(), this.pieces(), true));
  }
}
