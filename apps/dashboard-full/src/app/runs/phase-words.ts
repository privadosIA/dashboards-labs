import { CachePhaseState } from '../core/api.models';

/** The name of a phase of a run for the person reading (a phase the server adds later keeps its own name until it has words here). */
export function phaseWord(phase: string): string {
  switch (phase) {
    case 'tts':
      return $localize`:@@phase.tts:voice`;
    case 'probe':
      return $localize`:@@phase.probe:measure`;
    case 'render':
      return $localize`:@@phase.render:picture`;
    case 'animate':
      return $localize`:@@phase.animate:animation`;
    case 'clip':
      return $localize`:@@phase.clip:clip`;
    case 'motion':
      return $localize`:@@phase.motion:motion graphic`;
    case 'export':
      return $localize`:@@phase.export:export`;
    case 'compose':
      return $localize`:@@phase.compose:compose`;
    case 'synth':
      return $localize`:@@phase.synth:synthesis`;
    case 'cover':
      return $localize`:@@phase.cover:cover`;
    case 'concat':
      return $localize`:@@phase.concat:join`;
    case 'mix':
      return $localize`:@@phase.mix:mix`;
    case 'bgm':
      return $localize`:@@phase.bgm:background music`;
    case 'lyrics':
      return $localize`:@@phase.lyrics:lyrics`;
    case 'vocals':
      return $localize`:@@phase.vocals:sung voice`;
    case 'grade':
      return $localize`:@@phase.grade:colour grade`;
    case 'track':
      return $localize`:@@phase.track:track`;
    case 'stack':
      return $localize`:@@phase.stack:layers`;
    case 'model3d':
      return $localize`:@@phase.model3d:3D model`;
    default:
      return phase;
  }
}

/** What the cache says the next run does with a phase of a scene. */
export function cacheWord(state: CachePhaseState | undefined): string {
  switch (state) {
    case 'hit':
      return $localize`:@@cache.hit:kept`;
    case 'run':
      return $localize`:@@cache.run:redone`;
    case 'always':
      return $localize`:@@cache.always:always`;
    default:
      return $localize`:@@cache.na:does not apply`;
  }
}
