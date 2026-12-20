import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { type DfFormSchema, DynamicFormComponent } from '@core/dynamic-forms';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { firstValueFrom } from 'rxjs';

import type { ChatboxLibrary, ChatboxVoice } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { EnginesStore } from '../../core/engines.store';
import { activeLang } from '../../core/language';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { PanelComponent } from '../../shared/panel/panel.component';
import en from './dynamic/forms.en.json';
import es from './dynamic/forms.es.json';
import { MAX_CLIP_BYTES, type VoiceForm, bodyOf, canSend, emptyForm, idFrom, sizeOf } from './voices-library';

/** How often the library is read again while the voice service starts, and for how long. */
export const SERVICE_POLL_MS = 3000;
export const SERVICE_POLL_MAX = 20;

/**
 * The reference voices: the clips the person gives (3 to 30 seconds of one voice, with its consent) from which Chatterbox and Qwen3-TTS speak a film. The page reads the library,
 * adds, replaces and deletes a voice, and says what the service and its engines are. The clip is sent as it is and never shown back: the server judges it and its words are shown.
 */
@Component({
  selector: 'app-voices-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeaderComponent, PanelComponent, DynamicFormComponent, ConfirmDelete, AutoAnimateDirective, MatButtonModule, MatIconModule, MatProgressBarModule, RouterLink],
  templateUrl: './voices-page.component.html',
  styleUrl: './voices-page.component.scss',
})
export class VoicesPageComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly engineStore = inject(EnginesStore);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly schema = pickSchema('voice-add', { en, es }, activeLang()) as DfFormSchema;
  protected readonly library = signal<ChatboxLibrary | null>(null);
  protected readonly loading = signal(false);
  /** Why the library could not be read, in the server's words. */
  protected readonly readError = signal('');
  protected readonly form = signal<VoiceForm>(emptyForm());
  protected readonly clip = signal<File | null>(null);
  protected readonly sending = signal(false);
  /** What the server said about the last voice sent: its refusal as written. */
  protected readonly sendError = signal('');
  /** The refusal said the service is stopped (`503`, `reason: not_running`): a start is offered next to it. */
  protected readonly sendNeedsStart = signal(false);
  /** `added` or `replaced`, with the voice, after a send. */
  protected readonly done = signal<{ kind: 'added' | 'replaced'; name: string } | null>(null);
  protected readonly deleteError = signal('');

  protected readonly voices = computed(() => this.library()?.voices ?? []);
  protected readonly engines = computed(() => this.library()?.engines ?? []);
  /** The service as the engines list gives it (the server never starts it by itself: it is started and stopped from here and from the Environment), or as the library says it when the list is not read yet. */
  protected readonly service = computed(() => this.engineStore.data()?.['chatbox'] ?? this.library()?.service ?? null);
  protected readonly container = computed(() => this.service()?.container ?? null);
  protected readonly onProcessor = computed(() => this.container()?.state === 'running' && this.container()?.gpu === -1);
  /** The service runs: the server answers a voice sent or listened to with 503 while it is stopped. */
  protected readonly running = computed(() => this.service()?.available === true || this.container()?.state === 'running');
  protected readonly canSend = computed(() => !this.sending() && this.running() && canSend(this.form(), this.clip()));
  /** The id typed is one of the library: sending it replaces that voice. */
  protected readonly replacing = computed(() => this.voices().some((v) => v.id === this.form().id.trim()));
  protected readonly tooBig = signal(false);

  private polls = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.stopPolling());
    void this.load();
  }

  /** Starts the voice service (`202`, it takes seconds: the state is read until it can speak) or stops it. */
  protected async startService(): Promise<void> {
    this.polls = 0;
    await this.engineStore.start('chatbox');
    await this.load();
  }

  protected async stopService(): Promise<void> {
    await this.engineStore.stop('chatbox');
    await this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.readError.set('');
    try {
      await this.engineStore.refresh(true);
      this.library.set(await firstValueFrom(this.api.chatboxLibrary()));
      this.pollWhileStarting();
    } catch (e) {
      this.readError.set(this.wordsOf(e));
    } finally {
      this.loading.set(false);
    }
  }

  /** While the service starts the library is read again every few seconds, up to a minute. */
  private pollWhileStarting(): void {
    this.stopPolling();
    if (this.container()?.state !== 'starting' || this.polls >= SERVICE_POLL_MAX) {
      if (this.container()?.state !== 'starting') this.polls = 0;
      return;
    }
    this.polls++;
    this.timer = setTimeout(() => void this.load(), SERVICE_POLL_MS);
  }

  private stopPolling(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  /** What stops the service from being started: it is not installed or an engine lacks its models (a start would be refused). */
  protected readonly canStart = computed(() => {
    const s = this.service();
    return !!s && (s.available || !s.reason || s.reason === 'not_running');
  });

  /** The text of a failure as the server wrote it, or what the browser knows. */
  private wordsOf(e: unknown): string {
    const err = e as HttpErrorResponse;
    const said = (err?.error as { error?: { message?: string } } | undefined)?.error?.message;
    if (said) return said;
    if (err?.status === 413) return $localize`:@@voices.tooBig:The clip is over 32 MB.`;
    return err?.message || String(e);
  }

  protected onModel(m: VoiceForm): void {
    const before = this.form();
    // the id follows the name until the person writes their own
    const follows = before.id === '' || before.id === idFrom(before.name);
    this.form.set({ ...m, id: follows && m.id === before.id ? idFrom(m.name ?? '') : String(m.id ?? ''), consent: m.consent === true, name: String(m.name ?? ''), transcript: String(m.transcript ?? ''), language: String(m.language ?? ''), engine: String(m.engine ?? 'chatterbox') });
    this.sendError.set('');
  }

  protected pickClip(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.item(0) ?? null;
    this.sendError.set('');
    this.done.set(null);
    this.tooBig.set(file !== null && file.size > MAX_CLIP_BYTES);
    this.clip.set(file !== null && file.size <= MAX_CLIP_BYTES ? file : null);
    input.value = '';
  }

  protected clipText(): string {
    const f = this.clip();
    return f ? `${f.name} (${sizeOf(f.size)})` : '';
  }

  /** A voice of the library goes into the form to be replaced: its fields, a new clip, and the consent asked again. */
  protected replace(v: ChatboxVoice): void {
    this.form.set({ id: v.id, name: v.name, language: v.language, engine: v.engine, transcript: '', consent: false });
    this.clip.set(null);
    this.done.set(null);
    this.sendError.set('');
    document.getElementById('voices-add')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  protected async send(): Promise<void> {
    const clip = this.clip();
    const form = this.form();
    if (!clip || !this.canSend()) return;
    this.sending.set(true);
    this.sendError.set('');
    this.sendNeedsStart.set(false);
    this.done.set(null);
    try {
      const res = await firstValueFrom(this.api.putChatboxVoice(form.id.trim(), bodyOf({ ...form, id: form.id.trim() }, clip)));
      this.done.set({ kind: res.created ? 'added' : 'replaced', name: res.voice.name });
      this.form.set(emptyForm());
      this.clip.set(null);
      await this.load();
    } catch (e) {
      // the server's own words: a clip that is too short, no consent, no engine with its models
      this.sendError.set(this.wordsOf(e));
      this.sendNeedsStart.set((e as HttpErrorResponse)?.status === 503 && ((e as HttpErrorResponse).error as { error?: { reason?: string } } | undefined)?.error?.reason === 'not_running');
      if (this.sendNeedsStart()) void this.load();
    } finally {
      this.sending.set(false);
    }
  }

  protected removeRequest(v: ChatboxVoice): ConfirmRequest {
    return { thing: v.name, noun: $localize`:@@voices.noun:voice` };
  }

  protected async remove(v: ChatboxVoice): Promise<void> {
    this.deleteError.set('');
    try {
      await firstValueFrom(this.api.deleteChatboxVoice(v.id));
      await this.load();
    } catch (e) {
      this.deleteError.set(this.wordsOf(e));
    }
  }

  protected engineName(name: string): string {
    return name === 'qwen3' ? 'Qwen3-TTS' : name === 'chatterbox' ? 'Chatterbox' : name;
  }

  protected consentDay(v: ChatboxVoice): string {
    return v.consent_at ? v.consent_at.slice(0, 10) : '';
  }

  /** The state of the service in a word: running, starting, stopped, or why it cannot speak. */
  protected serviceState(): 'running' | 'starting' | 'stopped' | 'blocked' {
    const s = this.service();
    if (!s) return 'stopped';
    if (s.container?.state === 'running') return 'running';
    if (s.container?.state === 'starting') return 'starting';
    return s.reason && s.reason !== 'not_running' ? 'blocked' : 'stopped';
  }
}
