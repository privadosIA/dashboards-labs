import { HttpErrorResponse } from '@angular/common/http';

import { Problem, explain } from '../drawn-errors';

/** As the rest of the section, but for what only a movement can be refused for. */
export function explainGesture(error: unknown, otherwise: string): Problem {
  const problem = explain(error, otherwise);
  switch ((error as HttpErrorResponse | undefined)?.status) {
    case 409:
      return { ...problem, message: $localize`:@@drawn.gesture.busy:Another movement is being made. Wait for it to finish and try again.` };
    case 503:
      return { ...problem, message: $localize`:@@drawn.gesture.unavailable:The server lacks something it needs to make movements. Look in Environment.` };
    default:
      return problem;
  }
}
