import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';
import type { FilmRequest, Score, ScoreChoice, Writer } from '@lab/story-kit';

import { LanguageService } from '../../core/language';
import { STORY_STUDIO_OPTIONS } from '../../core/options';
import { textsFor } from '../../core/texts';
import { AUTO, WriterPick, type WriterChoice } from '../../shared/writer-pick/writer-pick';
import { VoiceServiceLine } from '../../shared/voice-service/voice-service';
import { FailureCard } from '../failure-card/failure-card';
import { StoryStore } from '../story.store';
import type { FormModel } from '../treatment-step/treatment-rows';
import { usesCloned } from '../voices-step/voices-rows';
import enOptions from './dynamic/film-options.en.json';
import esOptions from './dynamic/film-options.es.json';
import enScore from './dynamic/film-score.en.json';
import esScore from './dynamic/film-score.es.json';
import { FilmSummary, type UsedRow } from './film-summary/film-summary';

type Schema = ReturnType<typeof pickSchema>;
type Option = { value: string; label: string };
/** A field of a schema as far as the options and the key go: the type of the forms library is a union of nodes that do not all have a key. */
type Loose = { key?: string; options?: Option[] };

const SEP = '|';
const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The song a score names, as the value of the song select (`project|track|variant`). */
export const songKey = (project: string, track: string, variant: number): string => [project, track, variant].join(SEP);

/** What the form says as the choice of music; `null` while it is not complete (no song chosen, no file named). */
export function scoreChoiceOf(m: FormModel): ScoreChoice | null {
  switch (m['kind']) {
    case 'generate':
      return { generate: true };
    case 'none':
      return { none: true };
    case 'file': {
      const file = text(m['file']).trim();
      return file ? { file } : null;
    }
    case 'song': {
      const [project, track, variant] = text(m['song']).split(SEP);
      return project && track ? { project, track, variant: Number(variant) || 0 } : null;
    }
    default:
      return null;
  }
}

/** What the form says as the request of the film: only what is not the server's own choice (the voices of the cast, the best installed model). */
export function requestOf(m: FormModel): FilmRequest {
  const model = m['speech'] === 'model';
  const image = text(m['image_model']);
  const retouch = text(m['retouch_engine']);
  return {
    ...(m['subtitles'] === true ? { subtitles: true } : {}),
    ...(model ? { speech: 'model' as const } : m['lipsync'] === true ? { lipsync: true } : {}),
    ...(image && image !== 'auto' ? { imageModel: image } : {}),
    ...(retouch && retouch !== 'auto' ? { retouchEngine: retouch } : {}),
  };
}

/** The animation engine the form chose, written in the project before the run: none when it left it to the project, and none when the video model speaks (the server then makes it LTX 2.3). */
export function engineOf(m: FormModel): string | undefined {
  const engine = text(m['animation_engine']);
  return m['speech'] === 'model' || !engine || engine === 'auto' ? undefined : engine;
}

const RETOUCH: Record<string, string> = { kontext: 'Kontext', qwen: 'Qwen', ideogram: 'Ideogram' };

/** What the form shows of a score the server holds, so the form starts with it. */
function seedOf(score: Score): FormModel {
  if (score.file) return { kind: 'file', file: score.file };
  if (score.generate) return { kind: 'generate' };
  if (score.project) return { kind: 'song', song: songKey(score.project, score.track, score.variant ?? 0) };
  return { kind: 'none' };
}

/**
 * The last step: the music, how the film is made and making it. *Check and make the film* asks the server for a dry run and shows what it would be in a window; Make sends it for real. The film made is an ordinary video
 * project, and the step offers sending it to the Run.
 */
@Component({
  selector: 'lab-film-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, FailureCard, FilmSummary, MatIconModule, RouterLink, VoiceServiceLine, WriterPick],
  templateUrl: './film-step.html',
  styleUrl: './film-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilmStep {
  protected readonly store = inject(StoryStore);
  private readonly lang = inject(LanguageService).lang;
  private readonly options = inject(STORY_STUDIO_OPTIONS);
  protected readonly t = textsFor(this.lang);
  private readonly scoreBase = pickSchema('film-score', { en: enScore, es: esScore }, this.lang);
  private readonly optionsBase = pickSchema('film-options', { en: enOptions, es: esOptions }, this.lang);

  protected readonly scoreModel = signal<FormModel>({ kind: 'generate', song: '', file: '' });
  protected readonly optionsModel = signal<FormModel>({ subtitles: false, speech: 'voices', lipsync: false, image_model: 'auto', retouch_engine: 'auto' });
  /** Who writes the prompt of a generated song. */
  protected readonly writer = signal<WriterChoice>(AUTO);

  protected readonly score = computed(() => this.store.story()?.score ?? null);
  protected readonly choice = computed(() => scoreChoiceOf(this.scoreModel()));
  protected readonly generating = computed(() => this.scoreModel()['kind'] === 'generate');
  protected readonly speaksByModel = computed(() => this.optionsModel()['speech'] === 'model');
  protected readonly canAct = computed(() => this.store.canWrite());
  protected readonly canScore = computed(() => this.canAct() && this.choice() !== null);
  /** A cloned voice is used and the voice service is stopped: the film with the voices of the cast cannot be made. */
  protected readonly needService = computed(() => {
    const v = this.store.voices();
    return !this.speaksByModel() && v !== null && usesCloned(v) && this.store.voiceService()?.available !== true;
  });
  protected readonly clonedInUse = computed(() => {
    const v = this.store.voices();
    return v !== null && usesCloned(v);
  });
  protected readonly canMake = computed(() => this.canAct() && !this.needService());
  protected readonly request = computed(() => requestOf(this.optionsModel()));
  protected readonly engine = computed(() => engineOf(this.optionsModel()));
  /** Everything the film uses, said in words for the summary: the models of the pictures, of the retouch and of the animation, the voices and the music. */
  protected readonly used = computed<UsedRow[]>(() => {
    const v = this.t.film.summary.values;
    const r = this.t.film.summary.rows;
    const m = this.optionsModel();
    const story = this.store.story();
    const modelSays = m['speech'] === 'model';
    const cast = story?.treatment?.cast ?? [];
    const pictured = cast.filter((c) => c.reference);
    const costumes = (story?.treatment?.costumes ?? []).filter((c) => c.reference).length;
    const castModels = [...new Set(pictured.map((c) => c.referenceModel).filter(Boolean))].join(', ');
    const image = this.store.imageModels().find((x) => x.id === text(m['image_model']))?.name ?? '';
    const retouch = RETOUCH[text(m['retouch_engine'])] ?? '';
    const engine = this.store.animationEngines().find((e) => e.id === this.engine());
    const members = this.store.voices()?.members.filter((x) => x.speaks && x.voice) ?? [];
    const score = story?.score ?? null;
    const file = this.store.filmCheck()?.score ?? '';
    const left = this.store.filmCheck()?.scoreLeftOut || score?.left || '';
    const source = score?.generate ? this.t.film.summary.source.generate : score?.file ? this.t.film.summary.source.file : score?.project ? this.t.film.summary.source.song(score.track) : '';
    return [
      { id: 'cast', label: r.cast, value: pictured.length ? v.cast(pictured.length, costumes, castModels) : v.noCast },
      { id: 'shots', label: r.shots, value: image || v.best },
      { id: 'retouch', label: r.retouch, value: retouch || v.best },
      { id: 'animation', label: r.animation, value: modelSays ? v.animationModel : engine ? v.engine(engine.name, engine.audio) : v.animationOwn },
      { id: 'voices', label: r.voices, value: modelSays ? v.modelSpeaks : v.voices(members.map((x) => `${x.name}: ${x.label || x.voice?.voice}`).join(' · ') || '—') },
      { id: 'subtitles', label: r.subtitles, value: m['subtitles'] === true ? v.on : v.off },
      ...(modelSays ? [] : [{ id: 'lipsync', label: r.lipsync, value: m['lipsync'] === true ? v.on : v.off }]),
      { id: 'music', label: r.music, value: file ? v.musicFile(file, source) : left ? v.musicLeft(left) : v.musicNone },
    ];
  });
  protected readonly runHref = computed(() => {
    const id = this.store.runId();
    return id && this.options.runLink ? this.options.runLink(id) : null;
  });
  /** The run that makes the generated song, linked when the host says where runs are seen. */
  protected readonly scoreRunHref = computed(() => {
    const id = this.score()?.runId;
    return id && this.options.runLink ? this.options.runLink(id) : null;
  });

  /** The song select lists the songs of the library (and the one the story holds, if the library does not have it). */
  protected readonly scoreSchema = computed<Schema>(() => {
    const held = this.score();
    const songs = this.store.songs().map((s) => ({ value: songKey(s.project, s.track, s.variant), label: `${s.title} · ${s.project}` }));
    if (held?.project && held.track && !songs.some((s) => s.value === songKey(held.project, held.track, held.variant ?? 0))) {
      songs.unshift({ value: songKey(held.project, held.track, held.variant ?? 0), label: `${held.track} · ${held.project}` });
    }
    const fields = (this.scoreBase.fields as unknown as Loose[]).map((f) => (f.key === 'song' ? { ...f, options: songs } : f));
    return { ...this.scoreBase, fields } as unknown as Schema;
  });
  /** The select of the image model lists the ones that are installed. */
  protected readonly optionsSchema = computed<Schema>(() => {
    const models = this.store.imageModels().filter((m) => m.available).map((m) => ({ value: m.id, label: m.name }));
    // Only the engines the server completes by itself (LTX 2.3, MiniMax H3) and that can be used now: with the others the model files would have to be written in the project.
    const engines = this.store.animationEngines().filter((e) => e.completed && e.available).map((e) => ({ value: e.id, label: e.audio ? this.t.film.summary.values.engine(e.name, true) : e.name }));
    const fields = (this.optionsBase.fields as unknown as Loose[]).map((f) =>
      f.key === 'image_model' ? { ...f, options: [...(f.options ?? []).slice(0, 1), ...models] } : f.key === 'animation_engine' ? { ...f, options: [...(f.options ?? []).slice(0, 1), ...engines] } : f,
    );
    return { ...this.optionsBase, fields } as unknown as Schema;
  });

  /** What the form was last filled with from the server, so a read that brings the same score does not overwrite what the person is choosing. */
  private seeded = '';

  constructor() {
    this.store.loadWriters();
    this.store.loadSongs();
    this.store.readImageModels();
    this.store.loadAnimationEngines();
    // The step opens by reading the voices (to know whether a cloned one is used), as the step Voices does: the story's answer does not hold them.
    effect(() => {
      if (this.store.project() && untracked(() => this.store.voices() === null)) untracked(() => this.store.loadVoices());
    });
    // The score the server holds is what the form starts with.
    effect(() => {
      const score = this.score();
      const key = JSON.stringify(score);
      untracked(() => {
        if (key === this.seeded) return;
        this.seeded = key;
        if (score && !score.left) this.scoreModel.update((m) => ({ ...m, ...seedOf(score) }));
      });
    });
  }

  private writerOf(): Writer | undefined {
    const { provider, model } = this.writer();
    return provider || model ? { ...(provider ? { provider } : {}), ...(model ? { model } : {}) } : undefined;
  }

  protected applyScore(): void {
    const choice = this.choice();
    if (!choice || !this.canAct()) return;
    this.store.chooseScore(choice, 'generate' in choice ? this.writerOf() : undefined);
  }

  protected check(): void {
    if (!this.canMake()) return;
    this.store.checkFilm(this.request());
  }

  /** The summary was accepted: the film is made and sent to the Run. */
  protected make(): void {
    this.store.makeAndSend(this.request(), this.engine());
  }

  /** The film is made but the run did not start: send it again. */
  protected send(): void {
    if (this.canAct()) this.store.sendToRun(this.engine());
  }
}
