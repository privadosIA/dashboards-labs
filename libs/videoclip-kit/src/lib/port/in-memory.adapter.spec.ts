import { firstValueFrom } from 'rxjs';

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
});
