import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { ConfirmService } from '@lab/confirm-ui';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';
import type { VoiceDownload, VoiceInstall, VoiceMember } from '@lab/story-kit';

import { LanguageService } from '../../core/language';
import { VoiceServiceLine } from '../../shared/voice-service/voice-service';
import { textsFor } from '../../core/texts';
import { FailureCard } from '../failure-card/failure-card';
import { StoryStore } from '../story.store';
import type { FormModel } from '../treatment-step/treatment-rows';
import enPick from './dynamic/voice-pick.en.json';
import esPick from './dynamic/voice-pick.es.json';
import { chosen, currentOf, installable, mapWith, needing, optionsOf, sizeOf, speakers, usesCloned } from './voices-rows';

type Schema = ReturnType<typeof pickSchema>;
type Loose = { key?: string; options?: { value: string; label: string }[] };

/** The fifth step: a voice for each person who speaks, to listen to and to change, and the voices to install when the language has none. */
@Component({
  selector: 'lab-voices-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, FailureCard, MatIconModule, VoiceServiceLine],
  templateUrl: './voices-step.html',
  styleUrl: './voices-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VoicesStep {
  protected readonly store = inject(StoryStore);
  private readonly confirmService = inject(ConfirmService);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  private readonly pickBase = pickSchema('voice-pick', { en: enPick, es: esPick }, this.lang);

  protected readonly voices = this.store.voices;
  protected readonly members = computed(() => this.voices()?.members ?? []);
  protected readonly canAct = computed(() => this.store.canWrite() && this.store.story()?.plan?.approved === true);
  protected readonly given = computed(() => {
    const v = this.voices();
    return v ? chosen(v) : false;
  });
  protected readonly toInstall = computed<VoiceInstall[]>(() => {
    const v = this.voices();
    return v ? installable(v) : [];
  });
  protected readonly anyVoice = computed(() => this.members().some((m) => m.voice !== null));
  protected readonly language = computed(() => this.voices()?.language ?? '');
  protected readonly missingNames = computed(() => {
    const v = this.voices();
    return v ? needing(v).join(', ') : '';
  });
  protected readonly missingCloned = computed(() => this.store.missingVoices().join(', '));
  /** A member has a cloned voice: the voice service has to run for the film, so the step says what state it is in. */
  protected readonly clonedInUse = computed(() => {
    const v = this.voices();
    return v ? usesCloned(v) : false;
  });
  /** The prompts the story already has: a change of voices may take some away. */
  private readonly prompted = computed(() => Object.keys(this.store.story()?.prompts ?? {}).length);

  constructor() {
    // The step opens by reading the voices: the story's answer does not hold them.
    effect(() => {
      const project = this.store.project();
      if (project) untracked(() => this.store.loadVoices());
    });
  }

  protected canChange(m: VoiceMember): boolean {
    return m.speaks && this.canAct();
  }

  /** The select of each card: the voices of its gender first, then the others, and no choice at the head while none was made. Built once for each read of the voices, so the form is not drawn again. */
  private readonly cards = computed(() => {
    const v = this.voices();
    const cards = new Map<string, { schema: Schema; model: FormModel; options: number }>();
    if (!v) return cards;
    for (const m of v.members) {
      const options = optionsOf(v, m.gender, this.t.voices.groups);
      const fields = (this.pickBase.fields as unknown as Loose[]).map((f) => (f.key === 'voice' ? { ...f, options: [{ value: '', label: this.t.voices.choose }, ...options] } : f));
      cards.set(m.name, { schema: { ...this.pickBase, fields } as unknown as Schema, model: { voice: currentOf(m) }, options: options.length });
    }
    return cards;
  });

  protected schemaOf(m: VoiceMember): Schema {
    return this.cards().get(m.name)!.schema;
  }

  protected modelOf(m: VoiceMember): FormModel {
    return this.cards().get(m.name)!.model;
  }

  protected hasOptions(m: VoiceMember): boolean {
    return (this.cards().get(m.name)?.options ?? 0) > 0;
  }

  protected genderOf(m: VoiceMember): string {
    return m.gender === 'female' ? this.t.voices.gender.female : m.gender === 'male' ? this.t.voices.gender.male : this.t.voices.gender.none;
  }

  /** Warns, when there are prompts, that a change of voices may take some away. */
  private async mayChange(): Promise<boolean> {
    const count = this.prompted();
    if (count === 0) return true;
    const { confirmed } = await this.confirmService.ask({ question: this.t.voices.replace.question, confirmLabel: this.t.voices.replace.confirm, detail: this.t.voices.replace.detail(count) });
    return confirmed;
  }

  protected async pick(m: VoiceMember, model: FormModel): Promise<void> {
    const v = this.voices();
    const key = typeof model['voice'] === 'string' ? model['voice'] : '';
    if (!v || !this.canChange(m) || key === currentOf(m)) return;
    if (!(await this.mayChange())) {
      // The select shows the value it was given: the voices are read again so the card says what the server holds.
      this.store.loadVoices();
      return;
    }
    this.store.saveVoices(mapWith(v, m.name, key));
  }

  protected async give(): Promise<void> {
    if (!this.canAct() || !(await this.mayChange())) return;
    this.store.giveVoices();
  }

  protected listen(m: VoiceMember): void {
    if (!m.voice || !m.sample) return;
    if (this.store.listening() === m.name) {
      this.store.stopListening();
      return;
    }
    this.store.listen(m.name, m.sample, m.voice.voice, m.voice.speaker);
  }


  protected failedListening(name: string): string {
    const f = this.store.listenFailure();
    return f?.member === name ? f.text : '';
  }

  protected install(v: VoiceInstall): void {
    const state = this.store.installs()[v.id]?.state;
    if (state === 'starting' || state === 'queued' || state === 'running') return;
    this.store.installVoice(v.id);
  }

  protected installState(id: string): (VoiceDownload | { state: 'starting' }) | null {
    return this.store.installs()[id] ?? null;
  }

  protected installing(id: string): boolean {
    const s = this.installState(id)?.state;
    return s === 'starting' || s === 'queued' || s === 'running';
  }

  /** What an install says about itself: where the download is, or why it ended without a voice. */
  protected installText(id: string): string {
    const s = this.installState(id);
    if (!s) return '';
    const i = this.t.voices.install;
    if (s.state === 'starting') return i.starting;
    const d = s as VoiceDownload;
    if (d.state === 'queued') return i.queued;
    if (d.state === 'running') return d.total > 0 ? i.running(sizeOf(d.bytes), sizeOf(d.total)) : i.runningUnknown(sizeOf(d.bytes));
    if (d.state === 'cancelled') return i.cancelled;
    return d.state === 'failed' ? i.failed(d.error || '—') : '';
  }

  protected readonly speakersCount = computed(() => {
    const v = this.voices();
    return v ? speakers(v).length : 0;
  });
}
