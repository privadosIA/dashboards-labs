// `POST /api/estimate`, simulated: the time a draft would take.
import * as yaml from 'js-yaml';

const err = (status, code, message) => [status, { error: { code, message } }];
const refuse = (message) => err(422, 'validation_failed', message);

export function estimateHandlers({ db }) {
  return {
    // An estimate of a draft: about forty seconds a scene, less what the project's cache reuses.
    'POST /api/estimate': ({ body }) => {
      if (typeof body?.yaml !== 'string') return err(400, 'invalid_request', 'yaml is required');
      let doc;
      try {
        doc = yaml.load(body.yaml);
      } catch (e) {
        return refuse(`config: ${e.message}`);
      }
      const scenes = Array.isArray(doc?.scenes) ? doc.scenes.length : 0;
      const cached = body.project && db.runs.some((r) => r.project === body.project && r.state === 'succeeded') ? scenes : 0;
      return [200, { seconds: (scenes - cached) * 40, source: 'table', table_phases: scenes * 2, history_phases: 0, cached_phases: cached }];
    },
  };
}
