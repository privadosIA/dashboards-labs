import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { SERVER_CONNECTION_LANG } from '../provide-server-connection';
import { connectionTexts, type ConnectionLang } from '../texts';
import { codeWords, saysWhole } from './code-words';
import { recalledLack } from './lack';

/** What failed; `detail` when the screen has already said it, and only the server's sentence is left to label. */
export type ServerErrorKind = 'run' | 'warning' | 'generation' | 'analysis' | 'movement' | 'request' | 'detail';

/**
 * Something the server says went wrong. With a code this knows, our sentence for it. Without one, our sentence for what failed
 * and the server's own below it as a detail: the server's English is never shown on its own.
 */
@Component({
  selector: 'lab-server-error',
  templateUrl: './server-error.html',
  styleUrl: './server-error.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServerError {
  /** The server's own sentence, or several. */
  readonly detail = input<string | readonly string[]>('');
  readonly what = input<ServerErrorKind>('run');
  readonly code = input<string>();
  readonly values = input<Readonly<Record<string, unknown>>>();
  /** The language of the screen around it, when it is not the dashboard's. */
  readonly lang = input<ConnectionLang>();

  private readonly own = inject(SERVER_CONNECTION_LANG, { optional: true }) ?? 'en';

  /** The code that came with the sentence, of a request refused for lack of something. */
  private readonly coded = computed(() => {
    const code = this.code();
    const detail = this.detail();
    if (code) return { code, values: this.values() };
    return typeof detail === 'string' ? recalledLack(detail) : undefined;
  });

  protected readonly said = computed(() => codeWords(this.coded()?.code, this.coded()?.values, this.lang() ?? this.own));
  /** The server's sentences under ours. A code said here leaves them out, unless ours does not say all they do. */
  protected readonly lines = computed(() => {
    const detail = this.detail();
    const all = (typeof detail === 'string' ? [detail] : detail).filter(Boolean);
    return this.said() === null || !saysWhole(this.coded()?.code, this.coded()?.values) ? all : [];
  });
  protected readonly lead = computed(() => {
    const t = connectionTexts(this.lang() ?? this.own).failure;
    const what = this.what();
    const sentence = this.said() ?? (what === 'detail' ? '' : t[what]);
    return [sentence, this.lines().length ? t.detail : ''].filter(Boolean).join(' ');
  });
}
