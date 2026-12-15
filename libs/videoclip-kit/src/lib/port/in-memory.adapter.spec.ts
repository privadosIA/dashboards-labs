import { firstValueFrom } from 'rxjs';

import { textsFor } from '../core/texts';
import { InMemoryVideoclip } from './in-memory.adapter';

const SONG = { project: 'lluvia', track: 't', variant: 0 };
const go = <T>(o: import('rxjs').Observable<T>) => firstValueFrom(o);
const png = new Blob(['x'], { type: 'image/png' });

async function ready(a: InMemoryVideoclip) {
  await go(a.chop(SONG, {}));
  await go(a.writeTreatment(SONG, 'a runner', {}));
  await go(a.saveTreatment(SONG, { logline: 'l', look: { palette: 'p' }, arc: 'a', cast: [{ name: 'Evan', description: 'd', singer: true }, { name: 'Mara', description: 'e', singer: false }], approved: true }));
}

describe('InMemoryVideoclip', () => {
  it('has nothing for a song that was not chopped, and refuses what needs a chop', async () => {
    const a = new InMemoryVideoclip();
    expect((await go(a.load(SONG))).chop).toBeNull();
    await expect(go(a.writeTreatment(SONG, '', {}))).rejects.toMatchObject({ kind: 'notFound' });
  });

  it('plans the cards of the owner\'s machine, follows the mode asked and leaves a held card out', async () => {
    const a = new InMemoryVideoclip();
    await expect(go(a.gpuPlan('nothing'))).resolves.toBeNull();
    await ready(a);
    await go(a.project(SONG, { id: 'clip', yaml: 'y', continuity: 'look' }, false));
    const auto = (await go(a.gpuPlan('clip')))!;
    expect(auto.mode).toBe('phase');
    expect(auto.animate).toEqual(['1']);
    expect(auto.cardStates.map((c) => c.busy)).toEqual([false, false]);
    const scene = (await go(a.gpuPlan('clip', 'scene')))!;
    expect(scene.mode).toBe('scene');
    expect(scene.warnings.length).toBe(1);
    expect((await go(a.gpuPlan('clip', 'single')))!.mode).toBe('single');
    await go(a.project(SONG, { id: 'busy-card', yaml: 'y', continuity: 'look' }, false));
    const held = (await go(a.gpuPlan('busy-card')))!;
    expect(held.mode).toBe('single');
    expect(held.cardStates[1].busy).toBe(true);
  });

  it('says in the project how it is made: the image model, the engine, the retouch model and the lyrics', async () => {
    const a = new InMemoryVideoclip();
    await go(a.chop(SONG, {}));
    await go(a.writeTreatment(SONG, '', {}));
    await go(a.drawReference(SONG, 'Evan'));
    await go(a.drawReference(SONG, 'Mara'));
    await go(a.approveCast(SONG));
    await go(a.project(SONG, { id: 'plain', yaml: 'y', continuity: 'look', lyrics: 'none' }, false));
    await go(a.project(SONG, { id: 'cast', yaml: 'y', continuity: 'cast', retouchEngine: 'ideogram', lyrics: 'karaoke' }, false));
    const plain = await go(a.scenes('plain'));
    expect(plain.imageModel).toContain('krea-2-turbo');
    expect(plain.animationEngine).toBe('ltx-2.3');
    expect(plain.animated).toBeGreaterThan(0);
    expect(plain.lyricsIn).toBeUndefined();
    expect(plain.retouchModel).toBeUndefined();
    const cast = await go(a.scenes('cast'));
    expect(cast.lyricsIn).toBe(true);
    expect(cast.retouchModel).toContain('ideogram');
  });

  it('lists nobody when the idea carries the sentence "no people" in either language, and the usual cast otherwise', async () => {
    const a = new InMemoryVideoclip();
    await go(a.chop(SONG, {}));
    const en = textsFor('en').treatment.noCastGuard;
    const es = textsFor('es').treatment.noCastGuard;
    expect((await go(a.writeTreatment(SONG, `melting clocks\n\n${en}`, {}))).treatment?.cast).toEqual([]);
    expect((await go(a.writeTreatment(SONG, es, {}))).treatment?.cast).toEqual([]);
    expect((await go(a.writeTreatment(SONG, 'a runner', {}))).treatment?.cast.map((m) => m.name)).toEqual(['Evan', 'Mara']);
  });

  it('trims the silent end by default and keeps it as an outro on request', async () => {
    const a = new InMemoryVideoclip();
    const trim = await go(a.chop(SONG, {}));
    expect(trim.silence?.trimmed).toBe(true);
    expect(trim.seconds).toBeLessThan(48);
    expect(trim.pieces.some((p) => p.outro)).toBe(false);
    const outro = await go(a.chop(SONG, { tail: 'outro' }));
    expect(outro.pieces.at(-1)?.outro).toBe(true);
    expect(outro.seconds).toBe(48);
    expect((await go(a.load(SONG))).chop?.pieces.at(-1)?.outro).toBe(true);
  });

  it('walks treatment, cast and prompts, refusing in the server words', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    await expect(go(a.approveCast(SONG))).rejects.toThrow('the cast member "Evan" has no reference picture yet: generate it or upload yours');
    await go(a.drawReference(SONG, 'Evan'));
    await go(a.uploadReference(SONG, 'Mara', png));
    const approved = await go(a.approveCast(SONG));
    expect(approved.treatment?.castApproved).toBe(true);
    const redrawn = await go(a.drawReference(SONG, 'Evan'));
    expect(redrawn.treatment?.castApproved).toBe(false);
    const kept = await go(a.saveTreatment(SONG, { logline: 'l', look: { palette: 'p' }, arc: 'a', cast: [{ name: 'Evan', description: 'd', singer: true }], approved: true }));
    expect(kept.treatment?.cast[0].reference).toBe('cast-evan.png');
    const d = await go(a.writePrompts(SONG, false, {}));
    expect(d.prompts.length).toBe((await go(a.load(SONG))).chop?.pieces.length);
    const edited = await go(a.editPrompts(SONG, 2, { imagePrompt: 'new' }));
    expect(edited.prompts[1]).toMatchObject({ imagePrompt: 'new', by: 'user' });
    await expect(go(a.editPrompts(SONG, 2, { imagePrompt: '' }))).rejects.toMatchObject({ kind: 'refused' });
    const again = await go(a.rewritePrompts(SONG, 3, 'darker', {}));
    expect(again.prompts[2].imagePrompt).toContain('darker');
    expect(a.referenceUrl(SONG, 'Evan', 2)).not.toBe(a.referenceUrl(SONG, 'Evan', 3));
  });

  it('refuses a treatment without a palette, and the prompts of a treatment not approved', async () => {
    const a = new InMemoryVideoclip();
    await go(a.chop(SONG, {}));
    await go(a.writeTreatment(SONG, '', {}));
    await expect(go(a.writePrompts(SONG, false, {}))).rejects.toThrow('the treatment is not approved yet');
    await expect(go(a.saveTreatment(SONG, { logline: 'l', look: { palette: '' }, arc: 'a', cast: [], approved: true }))).rejects.toThrow('a treatment needs a logline, a palette and an arc');
  });

  it('chains the continuous pieces from the last clip and starts a chain where the cast shows', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    await go(a.drawReference(SONG, 'Evan'));
    await go(a.drawReference(SONG, 'Mara'));
    await go(a.approveCast(SONG));
    const plan = await go(a.project(SONG, { yaml: 'y', continuity: 'continuous', chainClips: 20 }, true));
    const [p1, p2, p3, p4] = plan.pieces;
    expect(p1.cast).toBe('Evan');
    expect(p1.continues).toBeUndefined();
    expect(p2.continues).toBe(p1.scenes.at(-1));
    expect(p2.chainClips).toBe(p1.scenes.length + p2.scenes.length);
    expect(p3.continues).toBe(p2.scenes.at(-1));
    expect(p4.cast).toBe('Evan');
    expect(p4.continues).toBeUndefined();
    expect(plan.shots.length).toBeGreaterThan(plan.pieces.length);
  });

  it('refuses an engine of retouch it does not know and says that Ideogram does not refresh a chain', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    await go(a.drawReference(SONG, 'Evan'));
    await go(a.drawReference(SONG, 'Mara'));
    await go(a.approveCast(SONG));
    await expect(go(a.project(SONG, { yaml: 'y', continuity: 'cast', retouchEngine: 'flux' as never }, true))).rejects.toThrow('retouch_engine "flux" is not empty, ideogram or kontext');
    const ideogram = await go(a.project(SONG, { yaml: 'y', continuity: 'continuous', retouchEngine: 'ideogram' }, true));
    expect(ideogram.warnings.some((w) => /chained frames are not refreshed/.test(w))).toBe(true);
    const kontext = await go(a.project(SONG, { yaml: 'y', continuity: 'continuous', retouchEngine: 'kontext' }, true));
    expect(kontext.warnings.some((w) => /not refreshed/.test(w))).toBe(false);
  });

  it('without chain_clips a chain has 4 clips (the server default): the piece after it starts again from its own picture, and the plan says so', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    await go(a.drawReference(SONG, 'Evan'));
    await go(a.drawReference(SONG, 'Mara'));
    await go(a.approveCast(SONG));
    const plan = await go(a.project(SONG, { yaml: 'y', continuity: 'continuous' }, true));
    const [p1, p2] = plan.pieces;
    expect(p2.continues).toBe(p1.chainClips! < 4 ? p1.scenes.at(-1) : undefined);
    if (p1.chainClips! >= 4) expect(plan.warnings.some((w) => w.startsWith('piece 2 starts again from its own picture'))).toBe(true);
  });

  it('restarts a chain at the clips the person sets, and refuses a negative number naming chain_clips', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    await go(a.drawReference(SONG, 'Evan'));
    await go(a.drawReference(SONG, 'Mara'));
    await go(a.approveCast(SONG));
    const plan = await go(a.project(SONG, { yaml: 'y', continuity: 'continuous', chainClips: 1 }, true));
    expect(plan.pieces.every((p) => p.continues === undefined)).toBe(true);
    expect(plan.warnings.some((w) => /^piece \d+ starts again from its own picture: the chain before it had \d+ clips/.test(w))).toBe(true);
    await expect(go(a.project(SONG, { yaml: 'y', continuity: 'continuous', chainClips: -1 }, true))).rejects.toMatchObject({ status: 422, message: expect.stringContaining('chain_clips') });
  });

  it('plans key frames: every clip ends on the next clip\'s picture inside a section, none depends on another, and the last clip of a section ends on nothing', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    await go(a.drawReference(SONG, 'Evan'));
    await go(a.drawReference(SONG, 'Mara'));
    await go(a.approveCast(SONG));
    const plan = await go(a.project(SONG, { yaml: 'y', continuity: 'keyframes', chainClips: 2 }, false));
    expect(plan.pieces.every((p) => p.chainClips === undefined)).toBe(true);
    const linked = plan.pieces.filter((p) => p.endsOn);
    expect(linked.length).toBeGreaterThan(0);
    plan.pieces.forEach((p, i) => {
      if (p.endsOn) expect(plan.pieces[i + 1].continues).toBe(p.scenes.at(-1));
    });
    const scenes = (await go(a.scenes('project'))).scenes;
    expect(scenes.every((s) => !s.dependsOn)).toBe(true);
    const at = new Map(scenes.map((s, i) => [s.id, i]));
    for (const s of scenes) if (s.endFrom) expect(at.get(s.endFrom)!).toBeGreaterThan(at.get(s.id)!);
    const last = plan.pieces.filter((p) => p.kind === 'generated').at(-1)!;
    expect(scenes.find((s) => s.id === last.scenes.at(-1))?.endFrom).toBeUndefined();
  });

  it('refuses an unknown continuity with the server\'s words, and an end_from that breaks a rule, one line per scene', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    await expect(go(a.project(SONG, { yaml: 'y', continuity: 'slow' as never }, true))).rejects.toMatchObject({ status: 422, message: 'continuity "slow" is not look, cast, continuous or keyframes' });
    await go(a.project(SONG, { id: 'kf', yaml: 'y' }, false));
    await expect(go(a.saveScenes('kf', 'project: kf\nscenes:\n  - {id: a, animate: true, end_from: b}\n  - {id: b, animate: true}\n'))).resolves.toBeUndefined();
    await expect(go(a.saveScenes('kf', 'project: kf\nscenes:\n  - {id: b, animate: true}\n  - {id: a, animate: true, end_from: b}\n  - {id: c, animate: true, end_from: z}\n'))).rejects.toMatchObject({
      status: 422,
      message: 'config: scene "a": end_from "b" must be a scene after this one\nconfig: scene "c": end_from "z" is not a scene of the project',
    });
  });

  it('refuses cast and continuous without an approved cast, and clip_audio on another kind', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    await expect(go(a.project(SONG, { yaml: 'y', continuity: 'cast' }, true))).rejects.toThrow('has no reference picture yet');
    await go(a.drawReference(SONG, 'Evan'));
    await go(a.drawReference(SONG, 'Mara'));
    await expect(go(a.project(SONG, { yaml: 'y', continuity: 'cast' }, true))).rejects.toThrow('not approved yet');
    await expect(go(a.project(SONG, { yaml: 'y', pieces: { 1: { kind: 'picture', clipAudio: true } } }, true))).rejects.toThrow('clip_audio only applies');
    expect((await go(a.project(SONG, { yaml: 'y', id: 'x' }, false))).id).toBe('x');
  });

  it('frees the cache of a project and of all', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    await go(a.project(SONG, { yaml: 'y', id: 'clip' }, false));
    const part = await go(a.freeCache('clip', true));
    expect(part.cacheBytes).toBeGreaterThan(0);
    const all = await go(a.freeAllCache(false));
    expect(all.freedBytes).toBe(part.cacheBytes);
    expect(all.skipped).toEqual([]);
  });

  it('edits the cuts by hand, keeps the prompts of the pieces that did not move and refuses what cannot be done', async () => {
    const a = new InMemoryVideoclip();
    await expect(go(a.editChop(SONG, { op: 'join', piece: 1 }))).rejects.toMatchObject({ kind: 'notFound' });
    await ready(a);
    await go(a.writePrompts(SONG, false, {}));
    const before = (await go(a.load(SONG))).chop!;
    const edited = await go(a.editChop(SONG, { op: 'join', piece: before.pieces.length - 2 }));
    expect(edited.pieces.length).toBe(before.pieces.length - 1);
    expect(edited.edited).toBe(true);
    const clip = await go(a.load(SONG));
    expect(clip.chop?.pieces.length).toBe(edited.pieces.length);
    expect(clip.direction.prompts.length).toBe(edited.pieces.length - 1);
    expect(clip.direction.prompts.map((p) => p.n)).toEqual(edited.pieces.filter((p) => p.n !== before.pieces.length - 2).map((p) => p.n));
    await expect(go(a.editChop(SONG, { op: 'move', piece: 1, at: 1 }))).rejects.toMatchObject({ kind: 'refused', status: 422 });
    expect((await go(a.load(SONG))).chop?.pieces.length).toBe(edited.pieces.length);
  });

  it('corrects, deletes and adds the lines of a piece with the rules of the contract, and refuses what cannot be done', async () => {
    const a = new InMemoryVideoclip();
    await expect(go(a.editLines(SONG, { op: 'delete', piece: 1, line: 1 }))).rejects.toMatchObject({ kind: 'notFound' });
    await ready(a);
    const first = (await go(a.load(SONG))).chop!;
    const doubtful = first.pieces.find((p) => p.doubtful)!;
    expect(doubtful).toBeTruthy();
    const fixed = await go(a.editLines(SONG, { op: 'edit', piece: doubtful.n, line: 1, text: '  What   was sung ' }));
    const line = fixed.pieces[doubtful.n - 1].lines[0];
    expect(line).toMatchObject({ text: 'What was sung', start: doubtful.lines[0].start, end: doubtful.lines[0].end, heard: 'yes', edited: true });
    expect(fixed.pieces[doubtful.n - 1].doubtful).toBe(false);
    expect(fixed.linesEdited).toBe(true);
    expect(fixed.edited).toBeUndefined();
    expect((await go(a.load(SONG))).chop?.linesEdited).toBe(true);

    const gone = await go(a.editLines(SONG, { op: 'delete', piece: 1, line: 1 }));
    expect(gone.pieces[0].lines).toEqual([]);
    expect([gone.pieces[0].start, gone.pieces[0].end]).toEqual([first.pieces[0].start, first.pieces[0].end]);
    const added = await go(a.editLines(SONG, { op: 'add', piece: 1, after: 0, text: 'A new one', start: first.pieces[0].start + 1, end: first.pieces[0].start + 2 }));
    expect(added.pieces[0].lines).toEqual([{ text: 'A new one', start: first.pieces[0].start + 1, end: first.pieces[0].start + 2, heard: 'yes', edited: true }]);
    const gap = await go(a.editLines(SONG, { op: 'add', piece: 1, after: 1, text: 'In the gap' }));
    expect(gap.pieces[0].lines[1]).toMatchObject({ text: 'In the gap', start: first.pieces[0].start + 2, end: first.pieces[0].end });

    const refused = async (edit: Parameters<InMemoryVideoclip['editLines']>[1]): Promise<void> => {
      await expect(go(a.editLines(SONG, edit))).rejects.toMatchObject({ kind: 'refused', status: 422 });
    };
    await refused({ op: 'edit', piece: 99, line: 1, text: 'x' });
    await refused({ op: 'delete', piece: 1, line: 9 });
    await refused({ op: 'edit', piece: 1, line: 1, text: '   ' });
    await refused({ op: 'edit', piece: 1, line: 1, text: 'x'.repeat(301) });
    await refused({ op: 'add', piece: 1, after: 5, text: 'x' });
    await refused({ op: 'add', piece: 1, after: 0, text: 'x', start: -1, end: 1 });
    await refused({ op: 'add', piece: 1, after: 0, text: 'x', start: first.pieces[0].start + 3, end: first.pieces[0].start + 2 });
    expect((await go(a.load(SONG))).chop?.pieces[0].lines).toEqual(gap.pieces[0].lines);
  });

  it('refuses an added line with no times when the neighbours leave no room', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    const p = (await go(a.load(SONG))).chop!.pieces[0];
    await go(a.editLines(SONG, { op: 'add', piece: 1, after: 1, text: 'fills the rest', start: p.lines[0].end + 0.01, end: p.end }));
    await expect(go(a.editLines(SONG, { op: 'add', piece: 1, after: 1, text: 'no room' }))).rejects.toMatchObject({ status: 422, message: expect.stringContaining('give its start and its end') });
  });

  it('badges every fourth piece until the words are heard again, and the next chop has none', async () => {
    const a = new InMemoryVideoclip();
    await expect(go(a.hearWords(SONG))).rejects.toMatchObject({ kind: 'notFound', status: 0 });
    const first = await go(a.chop(SONG, { way: 'fixed', everySeconds: 4 }));
    expect(first.pieces.length).toBeGreaterThanOrEqual(8);
    expect(first.wordsPiece).toBe('memory-piece');
    const badged = first.pieces.filter((p) => p.doubtful).map((p) => p.n);
    expect(badged).toEqual(first.pieces.filter((p) => p.n % 4 === 0).map((p) => p.n));
    expect(first.pieces.find((p) => p.doubtful)?.lines[0].heard).toBe('doubtful');
    expect(await go(a.hearWords(SONG, { separate: false }))).toEqual({ piece: 'memory-piece', source: 'heard' });
    expect((await go(a.hearWords(SONG))).source).toBe('heard-voice');
    const second = await go(a.chop(SONG, { way: 'fixed', everySeconds: 4 }));
    expect(second.pieces.some((p) => p.doubtful)).toBe(false);
  });

  it('stands a tone for the sound of a piece, as long as the piece and a valid WAV', async () => {
    const a = new InMemoryVideoclip();
    const chop = await go(a.chop(SONG, {}));
    const audio = a.pieceAudio(SONG, chop.pieces[0])!;
    expect(audio.standIn).toBe(true);
    expect(audio.url.startsWith('data:audio/wav;base64,')).toBe(true);
    const bytes = Uint8Array.from(atob(audio.url.split(',')[1]), (c) => c.charCodeAt(0));
    expect(String.fromCharCode(...bytes.subarray(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...bytes.subarray(8, 12))).toBe('WAVE');
    const seconds = (bytes.length - 44) / 2 / 8000;
    expect(seconds).toBeCloseTo(Math.min(10, chop.pieces[0].seconds), 1);
    expect(Math.max(...[...bytes.subarray(44, 600)])).toBeGreaterThan(0);
  });

  it('answers the options the chop was made with, with the limits only for the automatic way', async () => {
    const a = new InMemoryVideoclip();
    expect((await go(a.chop(SONG, {}))).options).toEqual({ way: 'auto', minSeconds: 4, maxSeconds: 8, size: '1280x720', fps: 25, audio: 'aac', tail: 'trim' });
    expect((await go(a.chop(SONG, { way: 'fixed', everySeconds: 6, size: '1024x576', fps: 24, audio: 'pcm', tail: 'outro' }))).options).toEqual({ way: 'fixed', everySeconds: 6, size: '1024x576', fps: 24, audio: 'pcm', tail: 'outro' });
    expect((await go(a.chop(SONG, { way: 'line' }))).options).toEqual({ way: 'line', size: '1280x720', fps: 25, audio: 'aac', tail: 'trim' });
  });

  describe('the videoclips of a song', () => {
    const SONG = { project: 'p', track: 't', variant: 0 };

    it('starts with one piece, pages and searches the pieces, newest first', async () => {
      const port = new InMemoryVideoclip();
      const made = await firstValueFrom(port.makeVideoclip(SONG));
      expect(made.state).toBe('draft');
      const page = await firstValueFrom(port.videoclips(SONG, { limit: 1, offset: 0 }));
      expect(page.total).toBe(2);
      expect(page.items.map((p) => p.id)).toEqual([made.id]);
      const next = await firstValueFrom(port.videoclips(SONG, { limit: 1, offset: 1 }));
      expect(next.items.map((p) => p.id)).toEqual(['demo-piece']);
      const found = await firstValueFrom(port.videoclips(SONG, { limit: 10, offset: 0, q: 'demo' }));
      expect(found.total).toBe(1);
    });

    it('keeps the pieces of each song apart and deletes one without error twice', async () => {
      const port = new InMemoryVideoclip();
      await firstValueFrom(port.makeVideoclip(SONG));
      const other = await firstValueFrom(port.videoclips({ ...SONG, variant: 1 }, { limit: 10, offset: 0 }));
      expect(other.total).toBe(1);
      await firstValueFrom(port.deleteVideoclip('demo-piece'));
      await firstValueFrom(port.deleteVideoclip('demo-piece'));
      expect((await firstValueFrom(port.videoclips(SONG, { limit: 10, offset: 0 }))).total).toBe(1);
      expect(await firstValueFrom(port.piecesOf(SONG))).toHaveLength(1);
    });
  });

  it('draws like the server: the text replaces the description and is kept, an empty one forgets it, a model that cannot draw is refused', async () => {
    const a = new InMemoryVideoclip();
    await ready(a);
    const first = await go(a.drawReference(SONG, 'Evan', { prompt: 'an octopus in a sailor hat', model: 'flux-kontext-q4' }));
    expect(first.treatment?.cast[0]).toMatchObject({ referenceSource: 'generated', referenceModel: 'flux-kontext-q4', referencePrompt: 'an octopus in a sailor hat' });
    const again = await go(a.drawReference(SONG, 'Evan'));
    expect(again.treatment?.cast[0]).toMatchObject({ referenceModel: 'ideogram-4.6-q4', referencePrompt: 'an octopus in a sailor hat' });
    const forgotten = await go(a.drawReference(SONG, 'Evan', { prompt: '' }));
    expect(forgotten.treatment?.cast[0].referencePrompt).toBeNull();
    await expect(go(a.drawReference(SONG, 'Evan', { model: 'qwen-image-edit-q4' }))).rejects.toMatchObject({ kind: 'refused', status: 422 });
    await expect(go(a.drawReference(SONG, 'Evan', { model: 'nope' }))).rejects.toMatchObject({ kind: 'refused' });
    const kept = (await go(a.load(SONG))).direction.treatment?.cast[0];
    expect(kept).toMatchObject({ referenceModel: 'ideogram-4.6-q4', referencePrompt: null });
    const own = await go(a.uploadReference(SONG, 'Evan', new Blob(['x'], { type: 'image/png' })));
    expect(own.treatment?.cast[0]).toMatchObject({ referenceSource: 'own', referenceModel: null });
    expect((await go(a.castModels())).map((m) => m.id)).toEqual(['ideogram-4.6-q4', 'flux-kontext-q4', 'qwen-image-edit-q4']);
  });
});
