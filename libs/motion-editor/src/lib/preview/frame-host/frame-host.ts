import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';

import type { PreviewVideoItem } from '@lab/animation-core';

import { gapText } from '../../gap-text';
import { MOTION_EDITOR_LANG } from '../../provide-motion-editor';
import { motionEditorTexts } from '../../texts';
import type { ScenePage } from '../page-source';
import { planVideo, type ScrimStrip, type VideoLayer } from '../video-track-clock';
import { planFrames, type Slots } from './frame-plan';

/**
 * The canvas of the preview: two sandboxed frames, the scene being shown and the one that comes next, loaded before the cut so that the cut
 * does not flash. Seeking at song time `T` shows the scene that holds `T` and posts `{type: 'seek', t: T - start}` to its frame. The page is
 * laid out at its own size and scaled to fit, keeping the aspect. The frames have no `allow-same-origin`: a fragment cannot reach the dashboard.
 */
@Component({
  selector: 'lab-preview-frame-host',
  templateUrl: './frame-host.html',
  styleUrl: './frame-host.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FrameHost {
  /** The pages of the piece, in script order. */
  readonly pages = input.required<readonly ScenePage[]>();
  /** The song time to show, in seconds. */
  readonly time = input.required<number>();
  /** Where the 3D pieces are (song seconds): they have no page, and the preview says so instead of saying there is nothing to draw. */
  readonly sceneSpans = input<readonly { readonly start: number; readonly end: number }[]>([]);
  /** The video track as the server's preview lists it: it plays under the pages, with the server's mapping of the file's time. */
  readonly video = input<readonly PreviewVideoItem[]>([]);
  /** Whether the clock runs: the video plays with it, and is seeked exactly when it does not. */
  readonly playing = input(false);
  /** The design's background colour at this time (shows in a gap and, at the item's scrim, over the video). */
  readonly background = input('');

  protected readonly t = motionEditorTexts(inject(MOTION_EDITOR_LANG));
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly frame0 = viewChild.required<ElementRef<HTMLIFrameElement>>('frame0');
  private readonly frame1 = viewChild.required<ElementRef<HTMLIFrameElement>>('frame1');
  private readonly video0 = viewChild.required<ElementRef<HTMLVideoElement>>('video0');
  private readonly video1 = viewChild.required<ElementRef<HTMLVideoElement>>('video1');
  /** The opacity of each of the two video elements, and of the design's colour laid over them. */
  protected readonly videoOpacity = signal<readonly [number, number]>([0, 0]);
  protected readonly scrim = signal(0);
  /** The strips of the design's colour the server lays over the band of the verse (`local_scrims`), each with the opacity of the layer it belongs to. */
  protected readonly strips = signal<readonly (ScrimStrip & { readonly key: string; readonly opacity: number })[]>([]);
  /** A video is playing under the page (the approximation note), or one that cannot be shown (the missing note). */
  protected readonly videoShown = signal(false);
  protected readonly videoMissing = signal(false);
  private readonly videoIds: [string | null, string | null] = [null, null];
  private readonly videoFailed = new Set<string>();

  protected readonly visible = signal<0 | 1>(0);
  protected readonly current = signal(-1);
  /** The opacity of the frame that is not the current one, while a crossfade runs. */
  protected readonly blend = signal(0);
  protected readonly scale = signal(1);
  protected readonly size = computed(() => {
    const p = this.pages();
    return { width: p[0]?.width ?? 1280, height: p[0]?.height ?? 720 };
  });
  /** The time falls inside a 3D piece. */
  protected readonly onScene = computed(() => this.current() < 0 && this.sceneSpans().some((s) => this.time() >= s.start - 1e-9 && this.time() < s.end - 1e-9));
  protected readonly badge = computed(() => {
    const page = this.pages()[this.current()];
    return page && page.fidelity === 'approximate' ? { label: this.t.approximate, gaps: page.gaps.map((g) => gapText(this.t, g)) } : null;
  });

  private slots: Slots = [null, null];
  private readonly html: [string | null, string | null] = [null, null];
  private readonly ready: [boolean, boolean] = [false, false];
  private readonly posted: [number, number] = [Number.NaN, Number.NaN];

  constructor() {
    effect(() => {
      const pages = this.pages();
      const time = this.time();
      untracked(() => this.sync(pages, time));
    });
    effect(() => {
      const video = this.video();
      const time = this.time();
      const playing = this.playing();
      untracked(() => this.syncVideo(video, time, playing));
    });
    effect((onCleanup) => {
      const el = this.stage().nativeElement;
      const fit = (): void => this.scale.set(el.clientWidth > 0 ? el.clientWidth / this.size().width : 1);
      fit();
      if (typeof ResizeObserver === 'undefined') return;
      const watcher = new ResizeObserver(fit);
      watcher.observe(el);
      onCleanup(() => watcher.disconnect());
    });
    inject(DestroyRef).onDestroy(() => {
      this.html[0] = this.html[1] = null;
    });
  }

  protected loaded(k: 0 | 1): void {
    // A frame says it loaded the blank page it starts with, before it has been given anything: that is not a page of the piece.
    if (this.html[k] === null) return;
    this.ready[k] = true;
    this.posted[k] = Number.NaN;
    this.sync(this.pages(), this.time());
  }

  /** The gradient of a strip: nothing at its edges, `scrim` of the design's colour over the rows of the verse, a linear fade between. */
  protected stripBackground(s: ScrimStrip): string | null {
    const colour = this.background();
    if (!colour) return null;
    const flat = `color-mix(in srgb, ${colour} ${Math.round(s.scrim * 1000) / 10}%, transparent)`;
    return `linear-gradient(to bottom, transparent 0%, ${flat} ${Math.round(s.from * 1000) / 10}%, ${flat} ${Math.round(s.to * 1000) / 10}%, transparent 100%)`;
  }

  protected videoError(k: 0 | 1): void {
    const id = this.videoIds[k];
    if (id) this.videoFailed.add(id);
    this.videoMissing.set(true);
  }

  private videoOf(k: 0 | 1): HTMLVideoElement {
    return (k === 0 ? this.video0() : this.video1()).nativeElement;
  }

  /**
   * Puts the video track under the pages at song time `time`: the item that holds it (and the one before during a crossfade) in the two video elements, the scrim over them, and the design's
   * colour alone in a gap. While the clock runs the video plays at the item's speed and is seeked only when it drifts; paused or seeking, it is set exactly.
   */
  private syncVideo(video: readonly PreviewVideoItem[], time: number, playing: boolean): void {
    if (video.length === 0) {
      for (const k of [0, 1] as const) this.stopVideo(k);
      this.scrim.set(0);
      this.strips.set([]);
      this.videoOpacity.set([0, 0]);
      this.videoShown.set(false);
      this.videoMissing.set(false);
      return;
    }
    const plan = planVideo(video, time);
    // A layer keeps the element that already holds its clip; one that is new takes a free one.
    const layers: (VideoLayer | null)[] = [null, null];
    const fresh: VideoLayer[] = [];
    for (const layer of plan.layers) {
      const held = this.videoIds.indexOf(layer.item.id);
      if (held === 0 || held === 1) layers[held] = layer;
      else fresh.push(layer);
    }
    for (const layer of fresh) layers[layers[0] === null ? 0 : 1] = layer;
    const opacity: [number, number] = [0, 0];
    let missing = false;
    for (const k of [0, 1] as const) {
      const layer = layers[k];
      if (!layer) {
        this.stopVideo(k);
        continue;
      }
      const el = this.videoOf(k);
      const item = layer.item;
      if (this.videoIds[k] !== item.id) {
        this.videoIds[k] = item.id;
        if (item.url && !this.videoFailed.has(item.id)) el.src = item.url;
        else el.removeAttribute('src');
      }
      if (!item.url || this.videoFailed.has(item.id)) {
        missing = true;
        continue;
      }
      opacity[k] = layer.opacity;
      // The clip's own sound is never wanted (the song is the only soundtrack): an element made from a template does not always start muted.
      el.muted = true;
      el.playbackRate = Math.min(16, Math.max(0.0625, item.speed));
      const drift = Math.abs((el.currentTime || 0) - layer.time);
      if (!playing) {
        el.pause?.();
        if (drift > 0.02) el.currentTime = layer.time;
      } else {
        if (drift > 0.25) el.currentTime = layer.time;
        if (el.paused) void Promise.resolve(el.play?.()).catch((e: unknown) => console.warn('video-track: play() was refused', e));
      }
    }
    this.videoOpacity.set(opacity);
    this.scrim.set(plan.scrim);
    this.strips.set(plan.layers.flatMap((l) => l.strips.map((st) => ({ ...st, key: `${l.item.id}:${st.band}`, opacity: l.opacity }))));
    this.videoShown.set(plan.layers.length > 0 && !missing);
    this.videoMissing.set(missing);
  }

  private stopVideo(k: 0 | 1): void {
    if (this.videoIds[k] === null) return;
    this.videoIds[k] = null;
    const el = this.videoOf(k);
    el.pause?.();
    el.removeAttribute('src');
    el.load?.();
  }

  private frameOf(k: 0 | 1): HTMLIFrameElement {
    return (k === 0 ? this.frame0() : this.frame1()).nativeElement;
  }

  private sync(pages: readonly ScenePage[], time: number): void {
    const plan = planFrames(pages, time, this.slots);
    this.slots = plan.slots;
    this.visible.set(plan.visible);
    this.blend.set(plan.blend);
    this.current.set(plan.current);
    for (const k of [0, 1] as const) {
      const id = plan.slots[k];
      const page = id === null ? undefined : pages.find((p) => p.id === id);
      const next = page?.html ?? null;
      if (this.html[k] !== next) {
        this.html[k] = next;
        this.ready[k] = false;
        this.posted[k] = Number.NaN;
        this.frameOf(k).srcdoc = next ?? '';
      }
      if (!page || !this.ready[k]) continue;
      const local = k === plan.visible ? plan.local : 0; // the next page shows its first frame while it fades in
      if (this.posted[k] !== local) {
        this.posted[k] = local;
        // nosemgrep: javascript.browser.security.wildcard-postmessage-configuration.wildcard-postmessage-configuration -- the frames are sandboxed without allow-same-origin: their origin is opaque, '*' is the only target, and the message holds a second
        this.frameOf(k).contentWindow?.postMessage({ type: 'seek', t: local }, '*'); // NOSONAR: opaque origin, see above
      }
    }
  }
}
