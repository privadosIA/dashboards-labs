/** The settings a build carries; `environment.ts` and the files that replace it all have this shape. */
export interface Environment {
  /** The public demo build shows a permanent notice that the data is simulated (`environment.demo.ts`); no other build does. */
  demoNotice: boolean;
  /** Starts in the light theme when the visitor has not chosen one (the public demo does; the others start dark). */
  lightByDefault: boolean;
}
