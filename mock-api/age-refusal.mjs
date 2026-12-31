// A server that refuses by age, to try what the screens say: `MOCK_AGE=unconfirmed` (the person of the picture cannot be confirmed to be an adult) or
// `MOCK_AGE=model` (someone may be in it and there is no model that checks their age) or `MOCK_AGE=detector` (there is no model and no people detector
// either, so nobody looked). What would be made from a picture ends failed with the code and the
// file, and describing one is refused.
const mode = () => (['unconfirmed', 'model', 'detector'].includes(process.env.MOCK_AGE) ? process.env.MOCK_AGE : null);

/** How a job that would draw from `file` ends; null when this server refuses nothing, or there is no picture. */
export function ageRefusal(file) {
  if (!mode() || !file) return null;
  if (mode() === 'detector')
    return { code: 'age_model', values: { file, detector: 'missing' }, message: `nothing was made from "${file}": the people detector is not working, so it is not known whether a person is in it` };
  return mode() === 'model'
    ? { code: 'age_model', values: { file }, message: `nothing was made from "${file}": it may show a person, and their age cannot be checked here: no model passed the age test` }
    : { code: 'age_unconfirmed', values: { file }, message: `nothing was made from "${file}": it cannot be confirmed that the person in it is an adult` };
}

/** The answer of `POST /api/describe` when it refuses; undefined when this server refuses nothing. */
export function describeRefusal() {
  if (!mode()) return undefined;
  return mode() !== 'unconfirmed'
    ? [503, { error: { code: 'age_model_unavailable', message: 'the age of the people cannot be checked, so nothing was described: install a model that passed the age test' } }]
    : [422, { error: { code: 'describe_minor', message: 'it cannot be confirmed that the person in the picture is an adult; the file was deleted' } }];
}
