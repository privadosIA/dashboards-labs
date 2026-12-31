import { activeLang } from '../../core/language';
import { BytesPipe } from '../../shared/pipes/bytes.pipe';
import { FolderJobState, FolderProblem, FolderProblemDetail, FolderProblemCode, ModelFitStatus, FolderRefusal, FolderRole, FolderSource, OldFolder } from '../../core/api.models';

/**
 * What the card says in the person's words about what the server answers. The server answers with codes and a sentence in English; the card says the code in both languages and shows the server's
 * own sentence only for a code it does not know. Commands and the texts of a restart are the server's, as it gives them.
 */

export function roleLabel(role: FolderRole): string {
  return role === 'models' ? $localize`:@@folders.role.models:Models folder` : $localize`:@@folders.role.media:Projects folder`;
}

export function roleIcon(role: FolderRole): string {
  return role === 'models' ? 'deployed_code' : 'folder_special';
}

/**
 * Where the folder comes from. «Fixed» is only for a folder that cannot be changed from here (`locked`): one set by a start option, the environment or a file of the server's user
 * can still be changed here when nothing locks it, and then it only says when it was set.
 */
export function sourceText(source: FolderSource, locked = false): string {
  switch (source) {
    case 'choice':
      return $localize`:@@folders.source.choice:chosen here`;
    case 'flag':
      return locked ? $localize`:@@folders.source.flag:fixed by a start option of the server` : $localize`:@@folders.source.setAtStart:set when installing or starting the server`;
    case 'env':
      return locked ? $localize`:@@folders.source.env:fixed by the environment of the server` : $localize`:@@folders.source.setAtStart:set when installing or starting the server`;
    case 'user-file':
      return locked ? $localize`:@@folders.source.userFile:fixed by a file of the server's user` : $localize`:@@folders.source.userFileFree:set by a file of the server's user`;
    case 'install':
      return $localize`:@@folders.source.install:inside the installation (nothing chosen)`;
    default:
      return $localize`:@@folders.source.default:the default one`;
  }
}

/** A folder that is not there, by the kind of fault the server found. */
export function unavailableText(code: FolderProblemCode | undefined, role: FolderRole): string {
  switch (code) {
    case 'not_mounted':
      return role === 'media'
        ? $localize`:@@folders.off.notMountedMedia:The disk of the projects folder is not mounted (a network disk that is off?). Switch it on or mount it: until then no run starts and nothing is saved there.`
        : $localize`:@@folders.off.notMountedModels:The disk of the models folder is not mounted (a network disk that is off?). Switch it on or mount it: until then nothing can be installed.`;
    case 'no_answer':
      return $localize`:@@folders.off.noAnswer:The folder does not answer in time (a network disk that is slow or asleep?). Wait for it or check the connection to it.`;
    case 'not_found':
      return $localize`:@@folders.off.notFound:The folder does not exist any more. Create it again or choose another one.`;
    case 'not_a_folder':
      return $localize`:@@folders.off.notAFolder:The path is a file, not a folder. Choose another one.`;
    case 'not_writable':
      return $localize`:@@folders.off.notWritable:The folder cannot be written by the server. Fix its permissions or choose another one.`;
    default:
      return $localize`:@@folders.off.unknown:The folder is not available.`;
  }
}

/** The state of a change, in a word. */
export function stateText(state: FolderJobState): string {
  switch (state) {
    case 'checking':
      return $localize`:@@folders.state.checking:Checking the folder`;
    case 'waiting':
      return $localize`:@@folders.state.waiting:Getting ready`;
    case 'copying':
      return $localize`:@@folders.state.copying:Copying`;
    case 'verifying':
      return $localize`:@@folders.state.verifying:Checking the copy`;
    case 'switching':
      return $localize`:@@folders.state.switching:Switching to the new folder`;
    case 'restart-pending':
      return $localize`:@@folders.state.restartPending:Waiting for the restart`;
    case 'done':
      return $localize`:@@folders.state.done:Done`;
    case 'failed':
      return $localize`:@@folders.state.failed:Failed`;
    case 'cancelled':
      return $localize`:@@folders.state.cancelled:Cancelled`;
    default:
      return $localize`:@@folders.state.interrupted:Interrupted`;
  }
}

/** A problem or a warning of the check, by its code. An unknown code shows the server's sentence. */
export function problemText(p: FolderProblem): string {
  const count = p.detail?.count ?? 0;
  switch (p.code) {
    case 'not_absolute':
      return $localize`:@@folders.problem.notAbsolute:The path has to be absolute: it starts with “/”.`;
    case 'root':
      return $localize`:@@folders.problem.root:The root of a disk cannot be the folder.`;
    case 'system':
      return $localize`:@@folders.problem.system:A folder of the system cannot be used.`;
    case 'nested':
      return $localize`:@@folders.problem.nested:That folder is inside the other one that Veritmo uses (${p.detail?.other ?? ''}:OTHER:). Choose one outside it.`;
    case 'program':
      return $localize`:@@folders.problem.program:That folder is the program's own: choose another one.`;
    case 'not_writable':
      return $localize`:@@folders.problem.notWritable:The server cannot write in that folder.`;
    case 'no_room':
      return $localize`:@@folders.problem.noRoom:There is not room there for what is to be copied.`;
    case 'not_mounted':
      return $localize`:@@folders.problem.notMounted:That disk is not mounted (a network disk that is off?).`;
    case 'no_links':
      return $localize`:@@folders.problem.noLinks:That disk cannot hold links, which the projects need.`;
    case 'not_found':
      return $localize`:@@folders.problem.notFound:That folder does not exist.`;
    case 'not_a_folder':
      return $localize`:@@folders.problem.notAFolder:That path is a file, not a folder.`;
    case 'same':
      return $localize`:@@folders.problem.same:That is the folder in use now.`;
    case 'no_answer':
      return $localize`:@@folders.problem.noAnswer:That folder does not answer in time.`;
    case 'container_disk':
      return $localize`:@@folders.problem.containerDisk:That folder is on the container's own disk: it goes with the container if you delete it.`;
    case 'not_visible_in_container':
      return $localize`:@@folders.problem.notVisible:The server runs in a container and cannot see that folder. Mount it in the container first.`;
    case 'in_use_by_other':
      return $localize`:@@folders.problem.inUseByOther:Another installation of Veritmo uses that folder. Changing it here can affect it.`;
    case 'foreign_files':
      return $localize`:@@folders.problem.foreignFiles:The folder already holds ${count}:COUNT: files that are not Veritmo's. Nothing of them is touched.`;
    case 'missing_projects':
      return $localize`:@@folders.problem.missingProjects:${count}:COUNT: projects that Veritmo knows are not in that folder: it starts from zero without them and they stay in the folder of before.`;
    case 'created_since':
      return $localize`:@@folders.problem.createdSince:${count}:COUNT: files were made since the copy began: they are not in the new folder.`;
    case 'references':
      return $localize`:@@folders.problem.references:${count}:COUNT: places still point into the old folder.`;
    case 'conflicting_files':
      return $localize`:@@folders.problem.conflictingFiles:${count}:COUNT: files of that folder have the name of one that is copied and other content. Nothing is overwritten: the file that was there stays beside the copy, with “.replaced-by-veritmo” at the end of its name.`;
    case 'not_copied':
      return $localize`:@@folders.problem.notCopied:${count}:COUNT: links lead nowhere, so they are not copied. They stay in the folder of before.`;
    case 'unreadable':
      return $localize`:@@folders.problem.unreadable:${count}:COUNT: files cannot be read, so they cannot be copied. Nothing can be accepted here: fix them or choose another folder.`;
    case 'old_stays': {
      const size = new BytesPipe().transform(p.detail?.bytes);
      const files = p.detail?.files ?? 0;
      const where = p.detail?.other ?? '';
      return p.detail?.role === 'models'
        ? $localize`:@@folders.problem.oldStaysModels:The old folder of the models (${where}:OTHER:, ${size}:SIZE:, ${files}:COUNT: files) stays where it is. Veritmo will no longer offer to delete it: it has to be deleted by hand.`
        : $localize`:@@folders.problem.oldStaysMedia:The old folder of the projects (${where}:OTHER:, ${size}:SIZE:, ${files}:COUNT: files) stays where it is. Veritmo will no longer offer to delete it: it has to be deleted by hand.`;
    }
    case 'choice_unreadable':
      return $localize`:@@folders.problem.choiceUnreadable:The file where the server keeps the folders you chose cannot be read, so it does not know which ones you chose.`;
    default:
      return p.message;
  }
}

/**
 * A warning in words. Until the server gives the folder that is seen but is on the container's own disk a code of its own (`container_disk`), it comes as the warning
 * `not_visible_in_container`, which as a problem means the opposite (the folder is not seen): as a warning it is said as the former.
 */
export function warningText(w: FolderProblem): string {
  return problemText(w.code === 'not_visible_in_container' ? { ...w, code: 'container_disk' } : w);
}

/** Why the server refused a change, a restart or a deletion (the `reason` of a 409). */
export function reasonText(refusal: FolderRefusal | null | undefined): string {
  switch (refusal?.error.reason) {
    case 'busy':
      return $localize`:@@folders.reason.busy:Something is running that uses the folders. Wait for it to end:`;
    case 'locked':
      return $localize`:@@folders.reason.locked:The folders are fixed by whoever manages the server: they cannot be changed from here.`;
    case 'job_running':
      return $localize`:@@folders.reason.jobRunning:Another change is in progress.`;
    case 'folders_busy':
      return $localize`:@@folders.reason.foldersBusy:A change of folder waits for the restart: until then nothing is written in the projects.`;
    case 'not_verified':
      return $localize`:@@folders.reason.notVerified:The copy was not checked: the old folder cannot be deleted.`;
    case 'shared':
      return $localize`:@@folders.reason.shared:Another installation uses the old folder.`;
    case 'references':
      return $localize`:@@folders.reason.references:Projects or settings still point into the old folder.`;
    case 'in_use':
      return $localize`:@@folders.reason.inUse:The folder is in use.`;
    case 'nothing_to_revert':
      return $localize`:@@folders.reason.nothingToRevert:Nothing waits for a restart: to go back, change the folder to the one before.`;
    default:
      return refusal?.error.message ?? '';
  }
}

/** What is going on that stops a change, one by one. */
export function busyText(kind: 'run' | 'download' | 'generation' | 'job'): string {
  switch (kind) {
    case 'run':
      return $localize`:@@folders.busy.run:A run`;
    case 'download':
      return $localize`:@@folders.busy.download:A download`;
    case 'generation':
      return $localize`:@@folders.busy.generation:A generation`;
    default:
      return $localize`:@@folders.busy.job:A job of the server`;
  }
}

/** Where to see each thing that is busy. */
export function busyLink(kind: 'run' | 'download' | 'generation' | 'job'): string {
  return kind === 'download' ? '/models' : kind === 'run' ? '/runs' : '/settings/system';
}

/** Why the old folder cannot be deleted yet. */
export function blockerText(blocker: NonNullable<OldFolder['blockers']>[number]): string {
  switch (blocker) {
    case 'not_verified':
      return $localize`:@@folders.blocker.notVerified:the copy was not checked`;
    case 'job_running':
      return $localize`:@@folders.blocker.jobRunning:a change is in progress`;
    case 'references':
      return $localize`:@@folders.blocker.references:something still points into it`;
    case 'shared':
      return $localize`:@@folders.blocker.shared:another installation uses it`;
    case 'in_use':
      return $localize`:@@folders.blocker.inUse:it is in use`;
    case 'removing':
      return $localize`:@@folders.blocker.removing:it is being deleted`;
    default:
      return $localize`:@@folders.blocker.notCopied:it was not copied (the new folder was used as it was)`;
  }
}

/** What the server says about a folder its container cannot see: the facts of `detail`, worded in the language of the page. The command itself is the server's and is shown apart. */
export interface ContainerHelp {
  /** What is wrong and what to do, outside the box of the command. */
  intro: string;
  /** What to replace in the command, one line for each marker the server names. */
  markers: string[];
}

/** The help for a problem (or warning) that carries the facts of a container, or null when it carries none. */
export function containerHelp(d: FolderProblemDetail | undefined, recommend = false): ContainerHelp | null {
  if (!d || (!d.command && !d.change)) return null;
  const at = d.mount_at ?? '';
  const where = d.path ?? '';
  let intro: string;
  switch (recommend ? `recommend:${d.change}` : d.change) {
    case 'recommend:mount_point':
      intro = $localize`:@@folders.container.recommendMountPoint:To keep it safe, mount a folder of the host here instead. On the host, the computer that holds the container, add it as a mount point: the server will see it at ${at}:AT:.`;
      break;
    case 'recommend:bind_mount':
      intro = $localize`:@@folders.container.recommendBindMount:To keep it safe, mount a folder of the host here instead. On the host, add it as a volume of the service: the server will see it at ${at}:AT:.`;
      break;
    case 'mount_point':
      intro = $localize`:@@folders.container.mountPoint:The server runs in a container and cannot see this folder. On the host, the computer that holds the container, add the folder as a mount point: the server will see it at ${at}:AT:. Then look at the folder again.`;
      break;
    case 'bind_mount':
      intro = $localize`:@@folders.container.bindMount:The server runs in a Docker container and cannot see this folder. On the host, add it as a volume of the service: the server will see it at ${at}:AT:. Then look at the folder again.`;
      break;
    case 'mount_disk':
      intro = where
        ? $localize`:@@folders.container.mountDisk:The disk of this folder is not mounted. On the host, the computer that holds the container, mount it at ${where}:WHERE:. Then look at the folder again.`
        : $localize`:@@folders.container.mountDiskPlain:The disk of this folder is not mounted. Mount it on the host, the computer that holds the container. Then look at the folder again.`;
      break;
    default:
      intro = $localize`:@@folders.dialog.commandNote:The server runs in a container. Run this on the computer that hosts it, then look at the folder again:`;
  }
  return { intro, markers: (d.fill_in ?? []).map(markerText) };
}

/** What a marker of the command stands for, for the ones the server names. */
function markerText(name: string): string {
  switch (name) {
    case 'CTID':
      return $localize`:@@folders.container.markerCtid:CTID: the number of the container`;
    case 'N':
      return $localize`:@@folders.container.markerN:N: a mount point number that is free (0 to 255)`;
    case 'host-path':
      return $localize`:@@folders.container.markerHostPath:host-path: where the folder is on the host`;
    default:
      return name;
  }
}

/** A text the server gives in both languages, in the one of the page. */
export function byLang(t: { es: string; en: string } | undefined | null): string {
  return (activeLang() === 'es' ? t?.es : t?.en) ?? t?.en ?? t?.es ?? '';
}

/** What the start did not link or set aside (`link_note`), said with its parts. The server's own sentence (English) is for the log and for a reason it does not give. */
export function noteText(n: FolderProblem): string {
  const folder = n.detail?.folder ?? '';
  const target = n.detail?.target ?? '';
  switch (n.detail?.reason) {
    case 'not_whole':
      return $localize`:@@folders.note.notWhole:${folder}:FOLDER: stays in the installation, with nothing linked: it holds files that ${target}:TARGET: does not have (the first one is ${n.detail?.first_missing ?? ''}:FILE:).`;
    case 'real_folder':
      return $localize`:@@folders.note.realFolder:${folder}:FOLDER: is a real folder where the link to ${target}:TARGET: would go, so it is left as it is.`;
    case 'leads_elsewhere':
      return $localize`:@@folders.note.leadsElsewhere:${folder}:FOLDER: is a link of yours to ${n.detail?.current ?? ''}:CURRENT:, not to ${target}:TARGET:, so it is left as it is.`;
    default:
      return n.message;
  }
}

/** The state of a model on this machine, in words (the screen always says it with an icon too, never with colour alone). */
export function fitLabel(status: ModelFitStatus): string {
  switch (status) {
    case 'ready':
      return $localize`:@@folders.fit.ready:Ready`;
    case 'tight':
      return $localize`:@@folders.fit.tight:Tight`;
    case 'unfit':
      return $localize`:@@folders.fit.unfit:Does not run`;
    default:
      return $localize`:@@folders.fit.unknown:Not known`;
  }
}

export function fitIcon(status: ModelFitStatus): string {
  switch (status) {
    case 'ready':
      return 'check_circle';
    case 'tight':
      return 'warning';
    case 'unfit':
      return 'block';
    default:
      return 'help';
  }
}
