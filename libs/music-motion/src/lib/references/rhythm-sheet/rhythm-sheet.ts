import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Rhythm } from '@lab/animation-core';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { formatClock } from '../../shared/format';

const trim = (n: number): string => n.toFixed(1).replace(/\.0$/, '');
const percent = (share: number): string => `${Math.round(share * 100)} %`;

/** The counts of a map, the most common first (ties by name): `word 31 · letter 12`. */
const ranked = (counts: Readonly<Record<string, number>>, name: (key: string) => string): string =>
  Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a] || (a < b ? -1 : 1))
    .map((k) => `${name(k)} ${counts[k]}`)
    .join(' · ');

/** The numbers of a rhythm sheet as a list, in the language of the screen. What the reading adds is listed only when the shots were read. */
@Component({
  selector: 'app-rhythm-sheet',
  templateUrl: './rhythm-sheet.html',
  styleUrl: './rhythm-sheet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RhythmSheet {
  readonly rhythm = input.required<Rhythm>();

  protected readonly t = textsFor(inject(LanguageService).lang).references.breakdown;
  protected readonly rows = computed(() => {
    const r = this.rhythm();
    const l = this.t.labels;
    const rows: { id: string; label: string; value: string; note?: string }[] = [
      { id: 'cuts', label: l.cutsPerMinute, value: r.cutsPerMinute.map(trim).join(' · ') },
    ];
    if (r.firstCut !== undefined) rows.push({ id: 'first-cut', label: l.firstCut, value: `${trim(r.firstCut)} s` });
    if (r.burst) rows.push({ id: 'burst', label: l.burst, value: this.t.burstValue(formatClock(r.burst.start), formatClock(r.burst.end), r.burst.cuts) });
    if (r.hold) rows.push({ id: 'hold', label: l.hold, value: this.t.holdValue(trim(r.hold.end - r.hold.start), formatClock(r.hold.start)) });
    rows.push({ id: 'median', label: l.medianShot, value: `${trim(r.medianShot)} s` });
    rows.push({ id: 'median-thirds', label: l.medianByThird, value: r.medianShotByThird.map((v) => `${trim(v)} s`).join(' · ') });
    rows.push({ id: 'longest', label: l.longestShot, value: `${trim(r.longestShot)} s` });
    if (r.beatCutShare !== undefined) rows.push({ id: 'beat-share', label: l.beatCutShare, value: percent(r.beatCutShare), note: l.beatCutNote });
    rows.push({ id: 'static', label: l.staticShare, value: percent(r.staticShare) });
    if (r.textLedShare !== undefined) rows.push({ id: 'text-led', label: l.textLedShare, value: percent(r.textLedShare) });
    if (r.entrances && Object.keys(r.entrances).length) rows.push({ id: 'entrances', label: l.entrances, value: ranked(r.entrances, (k) => this.t.entrance[k as keyof typeof this.t.entrance] ?? k) });
    if (r.subjects && Object.keys(r.subjects).length) rows.push({ id: 'subjects', label: l.subjects, value: ranked(r.subjects, (k) => this.t.subject[k as keyof typeof this.t.subject] ?? k) });
    return rows;
  });
}
