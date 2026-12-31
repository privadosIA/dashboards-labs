// The folders of the mock: where the models and the projects are kept (`GET /api/folders`), the look at a path (`POST /api/folders/check`), the change as a job that goes through
// its stages by the time that goes by (`/change`, `/job`, `/job/cancel`, `/job/resume`), the restart, the way back (`/revert`) and the removal of the old folder (`DELETE /old`).
// The path typed decides the answer of the check, so every state of the card can be seen without a server:
//   not absolute            -> not_absolute        "/"                -> root              "/etc/…", "/usr/…" -> system
//   "…readonly…"            -> not_writable        "…small…"          -> no_room           "…nas-off…"        -> not_mounted
//   "…foreign…"             -> warning foreign_files                  "…conflict…"         -> warning conflicting_files (a copy)
//   "…empty…" (use, media)  -> warning missing_projects               "…shared…"           -> warning in_use_by_other
//   "…fail…"                -> the copy fails at 40 %                 "…late-conflict…"    -> the copy stops with conflicting_files at 30 %
//   "…half…"              -> half of it is there already (needed_bytes is what is left, already_bytes the rest)        "…links…" (copy) -> warning not_copied
//   "…unreadable…" (copy)  -> problem unreadable
//   "…interrupt…"           -> the copy is interrupted at 50 % (resume goes on)
// MOCK_FOLDERS (comma list) sets the scene: `locked` (fixed from outside), `nas-off` (the projects folder is not mounted), `no-answer`, `container`, `manual` (a restart is done by hand),
// `choice` (folders-choice.json cannot be read: a fixed banner, and nothing writes until the folders are chosen again), `shared` (the old folder is used by another installation), `busy` (a run and a download are going for 25 s from the start), `low` (little space in the projects folder).
// `notes` (the start did not link a folder of the install: the four `link_note` reasons), `old-stays` (a change of one folder while the old folder of the other is still there: the warning `old_stays`).
// A check of the models folder carries `models_summary` (what its models do on this machine); a path with "empty" in it holds no model and has none.
// MOCK_FOLDERS_COPY_MS is how long a copy lasts (12 s by default); MOCK_FOLDERS_DELETE_MS how long the removal of an old folder lasts (4 s).
const err = (status, code, message, extra = {}) => [status, { error: { code, message, ...extra.error }, ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'error')) }];
const refused = (reason, message, extra = {}) => err(409, 'conflict', message, { error: { reason }, ...extra });

const ROLES = ['models', 'media'];
const GB = 1_000_000_000;
const START = { models: { dir: '/srv/veritmo/models', source: 'install', used: 120 * GB, total: 1000 * GB, free: 212 * GB, files: 1380 }, media: { dir: '/srv/demo/media', source: 'default', used: 14 * GB, total: 500 * GB, free: 86 * GB, files: 5210 } };
const STAGES = { checking: 500, waiting: 500, verifying: 2500, switching: 600 };

export function folderHandlers({ db, save, scenarios = process.env.MOCK_FOLDERS ?? '', copyMs = Number(process.env.MOCK_FOLDERS_COPY_MS) || 12000, deleteMs = Number(process.env.MOCK_FOLDERS_DELETE_MS) || 4000, manualMs = 8000, downMs = 2500 } = {}) {
  const scene = new Set(scenarios.split(',').map((s) => s.trim()).filter(Boolean));
  const startedAt = Date.now();
  db.folders ??= { roles: structuredClone(START), job: null, down: null, manualAt: null };
  const state = () => db.folders;
  const container = scene.has('docker') ? 'docker' : scene.has('container') ? 'lxc' : undefined;
  // the demo has its folders fixed, and the setting that fixes them is not the visitor's business
  const fixed = scene.has('locked') || scene.has('demo');
  /** `folders-choice.json` cannot be read, until the person chooses the folders again. */
  const choiceBroken = () => scene.has('choice') && !state().choiceFixed;
  const fixedBy = scene.has('locked') ? { locked_by: 'VERITMO_FOLDERS_LOCK=1' } : {};
  const NOTES = [
    { code: 'link_note', message: 'projects/library stays in the install: it holds files that /mnt/nas/projects/_library does not.', detail: { reason: 'not_whole', folder: '/opt/veritmo/library', target: '/mnt/nas/projects/_library', first_missing: 'voices/ana.onnx' } },
    { code: 'link_note', message: 'models/voices is a real folder where the link goes: left as it is.', detail: { reason: 'real_folder', folder: '/opt/veritmo/voices', target: '/mnt/nas/models/voices' } },
    { code: 'link_note', message: 'hyperframes leads elsewhere: left as it is.', detail: { reason: 'leads_elsewhere', folder: '/opt/veritmo/hyperframes', target: '/mnt/nas/projects/_library/hyperframes', current: '/home/ana/hyperframes' } },
    { code: 'link_note', message: 'music-kits could not be linked: permission denied.', detail: { reason: 'error', folder: '/opt/veritmo/music-kits' } },
  ];
  const missingProjects = () => Object.keys(db.projects ?? {}).slice(0, 2);

  // ---- the job ---------------------------------------------------------------------------------------------------------------------------------------------------------------
  const copyingOf = (job) => (job.mode === 'copy' ? copyMs : 0);
  const waitingOf = (job) => (job.mode === 'copy' ? STAGES.waiting : 0);
  const verifyingOf = (job) => (job.mode === 'copy' ? STAGES.verifying : 0);
  /** What the job is by the time that went by: stage, how far, and what it says. */
  function jobView() {
    const job = state().job;
    if (!job) return null;
    const mine = state().roles[job.role];
    const now = job.cancelledAt ?? Date.now();
    const t = now - job.startedAt - job.shift;
    const copy = copyingOf(job);
    const base = { id: job.id, role: job.role, from: job.from, to: job.to, mode: job.mode, verified: false, started_at: new Date(job.startedAt).toISOString(), ...(job.notCopied ? { not_copied: job.notCopied } : {}) };
    const progress = (fraction) => {
      const total = job.mode === 'copy' ? job.bytes : 0;
      const files = job.mode === 'copy' ? mine.files : 0;
      const done = Math.floor(total * fraction);
      const rate = copy > 0 ? Math.floor(total / (copy / 1000)) : 0;
      return {
        files_total: files,
        files_done: Math.floor(files * fraction),
        bytes_total: total,
        bytes_done: done,
        ...(rate && fraction < 1 ? { rate_bytes_per_second: rate, eta_seconds: Math.ceil(((1 - fraction) * copy) / 1000) } : {}),
        ...(fraction > 0 && fraction < 1 ? { current_file: `${job.role === 'models' ? 'sd/model' : 'demo/clip'}-${Math.floor(files * fraction)}.bin` } : {}),
      };
    };
    // the way the job goes wrong, by what the typed path says
    const stopAt = job.to.includes('late-conflict') ? 0.3 : job.to.includes('fail') ? 0.4 : job.to.includes('interrupt') ? 0.5 : null;
    const copyStart = STAGES.checking + waitingOf(job);
    const fraction = copy > 0 ? Math.min(1, Math.max(0, (t - copyStart) / copy)) : 0;
    if (job.reverted) return { ...base, state: 'cancelled', ...progress(fraction), can_resume: false, writes_blocked: false };
    if (job.cancelledAt) return { ...base, state: 'cancelled', ...progress(fraction), can_resume: true, writes_blocked: false };
    if (stopAt !== null && !job.resumed && copy > 0 && fraction >= stopAt) {
      const frozen = progress(stopAt);
      if (job.to.includes('interrupt')) return { ...base, state: 'interrupted', ...frozen, can_resume: true, writes_blocked: false };
      if (job.to.includes('late-conflict')) {
        return { ...base, state: 'failed', ...frozen, can_resume: false, writes_blocked: false, error: { code: 'conflicting_files', message: 'Files of the destination have the name of one that is copied and other content.' }, conflicts: ['sd/base.safetensors', 'lora/anime.safetensors', 'config.json'] };
      }
      return { ...base, state: 'failed', ...frozen, can_resume: true, writes_blocked: false, error: { code: 'copy_failed', message: 'A file could not be read: input/output error.' } };
    }
    const missing = job.mode === 'use' && job.role === 'media' && job.to.includes('empty') ? { missing_projects: missingProjects() } : {};
    if (t < STAGES.checking) return { ...base, state: 'checking', ...progress(0), ...missing };
    if (t < copyStart) return { ...base, state: 'waiting', ...progress(0), ...missing };
    if (t < copyStart + copy) return { ...base, state: 'copying', writes_blocked: job.role === 'media', can_resume: false, ...progress(fraction), ...missing };
    if (t < copyStart + copy + verifyingOf(job)) return { ...base, state: 'verifying', writes_blocked: job.role === 'media', ...progress(1), ...missing };
    if (t < copyStart + copy + verifyingOf(job) + STAGES.switching) return { ...base, state: 'switching', writes_blocked: job.role === 'media', verified: job.mode === 'copy', ...progress(1), ...missing };
    if (job.applied) return { ...base, state: 'done', verified: job.mode === 'copy', writes_blocked: false, ...progress(1), ...missing };
    return { ...base, state: 'restart-pending', verified: job.mode === 'copy', writes_blocked: true, ...progress(1), ...missing };
  }
  const pending = () => jobView()?.state === 'restart-pending';

  /** The server comes back: the choice is applied. */
  function apply() {
    const s = state();
    const job = s.job;
    if (!job || job.applied) return;
    job.applied = true;
    const mine = s.roles[job.role];
    if (job.mode === 'copy') {
      const shared = scene.has('shared');
      mine.old = {
        dir: job.from,
        bytes: mine.used,
        files: mine.files,
        verified: true,
        can_delete: !shared,
        ...(shared ? { blockers: ['shared'], shared_by: [{ host: 'nas-backup', install_dir: '/opt/veritmo', last_seen: new Date(startedAt).toISOString() }] } : { blockers: [] }),
      };
    }
    mine.dir = job.to;
    mine.source = 'choice';
    mine.previous = job.from;
    save();
  }
  /** What the clock does to a restart: when the server is "off" and when it is back. */
  function tick() {
    const s = state();
    finishRemoval();
    if (s.manualAt && Date.now() >= s.manualAt) {
      s.down = { until: s.manualAt + downMs };
      s.manualAt = null;
    }
    if (s.down && Date.now() >= s.down.until) {
      s.down = null;
      apply();
    }
  }

  // ---- the folders as the server says them ---------------------------------------------------------------------------------------------------------------------------------
  const restart = () => {
    const how = scene.has('manual') ? 'manual' : 'automatic';
    const isPending = pending();
    return {
      pending: isPending,
      how: isPending ? how : 'none',
      ...(isPending && how === 'manual' ? { text: { es: 'Para y arranca de nuevo el servidor: sin eso la carpeta nueva no se usa.', en: 'Stop the server and start it again: the new folder is not used until you do.' }, command: 'sudo systemctl restart veritmo' } : {}),
      ...(isPending && how === 'automatic' ? { text: { es: 'El servidor se reinicia solo: tarda unos segundos.', en: 'The server restarts by itself: it takes a few seconds.' } } : {}),
    };
  };
  /** The deletion of an old folder, a job in the background: it reads each file against its copy first, then deletes; it can be cut and goes on when asked again. */
  const removalJob = () => state().removalJob ?? null;
  const removalFraction = (d) => (d.cutAt ? d.fraction : Math.min(1, d.fraction0 + (Date.now() - d.startedAt) / deleteMs));
  function removalView() {
    const d = removalJob();
    if (!d) return null;
    const fraction = removalFraction(d);
    const base = { role: d.role, files_total: d.files, bytes_total: d.bytes, left: ['notes.txt', 'lost+found'], left_more: 0, started_at: new Date(d.firstAt).toISOString() };
    const part = (f) => (f < 0.5 ? f * 2 : (f - 0.5) * 2);
    const done = fraction >= 1;
    const removed = Math.floor(d.files * (fraction < 0.5 ? 0 : part(fraction)));
    const numbers = { files_done: Math.floor(d.files * part(fraction)), bytes_done: Math.floor(d.bytes * part(fraction)), removed_files: done ? d.files : removed, removed_bytes: done ? d.bytes : Math.floor(d.bytes * (removed / d.files)) };
    if (d.cutAt) return { ...base, ...numbers, state: d.interrupted ? 'interrupted' : 'cancelled', can_resume: true };
    if (done) return { ...base, ...numbers, files_done: d.files, bytes_done: d.bytes, state: 'done', can_resume: false };
    return { ...base, ...numbers, state: 'running', phase: fraction < 0.5 ? 'checking' : 'deleting', current_file: `sd/model-${numbers.files_done}.bin`, can_resume: false };
  }
  /** What the clock does to a deletion: when it reaches the end, the old folder is gone. */
  function finishRemoval() {
    const d = removalJob();
    if (d && !d.cutAt && !d.finished && removalFraction(d) >= 1) {
      d.finished = true;
      delete state().roles[d.role].old;
      save();
    }
  }
  const folderView = (role) => {
    const mine = state().roles[role];
    const off = role === 'media' && (scene.has('nas-off') || scene.has('no-answer'));
    const isPending = pending();
    const locked = fixed;
    return {
      role,
      dir: mine.dir,
      source: locked ? 'env' : mine.source,
      locked,
      ...fixedBy,
      ...(role === 'media' ? { layout: 'links' } : {}),
      available: !off,
      ...(off ? { problem: scene.has('no-answer') ? 'The folder did not answer in time.' : 'The disk is not mounted.', problem_code: scene.has('no-answer') ? 'no_answer' : 'not_mounted' } : {}),
      network: role === 'media' && (off || /nas/.test(mine.dir)),
      ...(off ? {} : { free_bytes: role === 'media' && scene.has('low') ? 3 * GB : mine.free, total_bytes: mine.total }),
      used_bytes: mine.used,
      ...(isPending && state().job.role === role ? { previous: state().job.from } : mine.previous ? { previous: mine.previous } : {}),
      ...(mine.old ? { old_folder: removalJob()?.role === role && removalView()?.state === 'running' ? { ...mine.old, blockers: [...(mine.old.blockers ?? []), 'removing'], can_delete: false, removal: removalView() } : mine.old } : {}),
    };
  };
  const view = () => {
    tick();
    const job = jobView();
    return { folders: ROLES.map(folderView), locked: fixed, ...fixedBy, ...(job ? { job } : {}), restart: restart(), ...(container ? { container } : {}), ...(removalView() ? { removal: removalView() } : {}), ...(scene.has('notes') ? { notes: NOTES } : {}), ...(choiceBroken() ? { choice_problem: { code: 'choice_unreadable', message: 'folders-choice.json cannot be read.', detail: { path: '/srv/veritmo/folders-choice.json' } } } : {}) };
  };

  return {
    /** Called before a request is routed: `'drop'` while the server is "off" (the connection dies), a refusal for what writes in the projects when they are stopped, null otherwise. */
    gate(method, pathname) {
      tick();
      if (state().down) return 'drop';
      if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) || /^\/api\/(folders|auth|settings|estimate)/.test(pathname)) return null;
      if (choiceBroken()) return refused('folders_busy', 'The file with the folders you chose cannot be read: nothing is written until you choose them again.');
      const view = jobView();
      const blocked = view?.state === 'restart-pending' ? view.role === 'media' : view?.writes_blocked;
      if (blocked && /^\/api\/(projects|import|library|music)/.test(pathname)) {
        return refused('folders_busy', 'The projects folder is being changed: nothing writes in the projects until the server has restarted.');
      }
      return null;
    },
    handlers: {
      'GET /api/folders': () => [200, view()],
    },
  };
}
