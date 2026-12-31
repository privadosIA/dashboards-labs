// The voices a server has installed and hearing one of them: `POST /api/tts/preview`, a short tone whose pitch is the voice's.

const err = (status, code, message) => [status, { error: { code, message } }];
const bad = (message) => err(400, 'invalid_request', message);

/** The Piper voices a server has installed (a card says the gender of each speaker, or nothing). */
export const VOICES = [
  { voice: 'voices/es_ES-sharvard-medium.onnx', language: 'es', name: 'Sharvard (es_ES)', speakers: [{ gender: 'female' }, { gender: 'male' }] },
  { voice: 'voices/es_MX-ald-medium.onnx', language: 'es', name: 'Ald (es_MX)', speakers: [{ gender: 'male' }] },
  { voice: 'voices/es_ES-carlfm-x_low.onnx', language: 'es', name: 'Carlfm (es_ES)', speakers: [{}] },
  { voice: 'voices/en_US-lessac-medium.onnx', language: 'en', name: 'Lessac (en_US)', speakers: [{ gender: 'female' }] },
  { voice: 'voices/en_US-ryan-high.onnx', language: 'en', name: 'Ryan (en_US)', speakers: [{ gender: 'male' }] },
  { voice: 'voices/en_GB-alan-low.onnx', language: 'en', name: 'Alan (en_GB)', speakers: [{ gender: 'male' }] },
];

/** The voices of the catalog that are not installed: a download of the entry installs one. */
export const CATALOG_VOICES = [
  { id: 'piper-es_ES-davefx-medium', voice: 'voices/es_ES-davefx-medium.onnx', language: 'es', name: 'Davefx (es_ES)', gender: 'male', speakers: [{ gender: 'male' }] },
  { id: 'piper-en_US-amy-medium', voice: 'voices/en_US-amy-medium.onnx', language: 'en', name: 'Amy (en_US)', gender: 'female', speakers: [{ gender: 'female' }] },
];

const NONE = () => process.env.MOCK_VOICES === 'none';

/** The voices installed now: the table (unless `MOCK_VOICES=none`) and the catalog entries a finished download installed. */
export function installedVoices(db) {
  const done = new Set((db.downloads ?? []).filter((d) => d.state === 'succeeded').map((d) => d.name));
  return [...(NONE() ? [] : VOICES), ...CATALOG_VOICES.filter((v) => done.has(v.id))];
}

/** A WAV a browser can play: a short tone whose pitch comes from the voice, so two voices do not sound the same. */
export function wavOf(voice, speaker = 0) {
  const rate = 8000;
  const samples = Math.round(rate * 0.35);
  const pitch = 220 + ([...voice].reduce((n, c) => n + c.charCodeAt(0), 0) % 7) * 40 + speaker * 90;
  const data = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) data.writeInt16LE(Math.round(Math.sin((2 * Math.PI * pitch * i) / rate) * 9000 * Math.min(1, (samples - i) / 400)), i * 2);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

export function voicePreviewHandlers({ db }) {
  return {
    // listening to a voice: a short tone whose pitch is the voice's (a voice that is not installed is `404`)
    'POST /api/tts/preview': ({ body }) => {
      if (!body || typeof body.text !== 'string' || !body.text.trim()) return bad('text: what to read');
      if (body.text.length > 600) return bad('text: up to 600 characters');
      if (typeof body.voice !== 'string') return bad('voice: an installed voice');
      const have = installedVoices(db).find((v) => v.voice === body.voice);
      if (!have) return err(404, 'not_found', `the voice ${body.voice} is not installed`);
      if (body.speaker !== undefined && !(Number.isInteger(body.speaker) && body.speaker >= 0 && body.speaker < have.speakers.length)) return bad(`speaker: 0 to ${have.speakers.length - 1}`);
      return [200, wavOf(body.voice, body.speaker ?? 0), 'audio/wav', { 'Cache-Control': 'no-store' }];
    },
  };
}
