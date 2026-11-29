const fs = require('fs');

// Hazards the report flow understands (must match Report.hazardType and the app's ReportableHazard).
const HAZARDS = ['pothole', 'crack', 'manhole_hazard', 'streetlight_broken'];
const DEFAULT_AI_URL = 'http://127.0.0.1:8001';

const isMock = () => process.env.AI_MOCK === 'true';

// Fake detector, same shape as the real one, for running the flow without Python.
const mockRaw = () => {
  const hazardType = HAZARDS[Math.floor(Math.random() * HAZARDS.length)];
  const confidenceScore = Number((0.6 + Math.random() * 0.39).toFixed(3));
  const severity = confidenceScore > 0.9 ? 'high' : confidenceScore > 0.75 ? 'medium' : 'low';
  return {
    isHazard: true,
    hazardType,
    confidenceScore,
    severity,
    detectedClass: hazardType,
    box: null,
    mock: true,
  };
};

/**
 * Calls the Python detector and returns its raw JSON:
 *   { isHazard, hazardType, confidenceScore, severity, detectedClass, box }
 * The FastAPI service expects the upload in a form field named "photo".
 */
async function rawDetect(filePath, mimeType) {
  if (isMock()) return mockRaw();

  const base = (process.env.AI_SERVICE_URL || DEFAULT_AI_URL).replace(/\/+$/, '');
  const image = await fs.promises.readFile(filePath);

  const form = new FormData();
  form.append('photo', new Blob([image], { type: mimeType || 'image/jpeg' }), 'report.jpg');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(process.env.AI_TIMEOUT_MS) || 30000);

  try {
    const res = await fetch(`${base}/detect`, { method: 'POST', body: form, signal: controller.signal });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      const err = new Error(`AI service error (${res.status})${detail ? `: ${detail.slice(0, 200)}` : ''}`);
      err.status = 502;
      throw err;
    }
    return await res.json();
  } catch (err) {
    if (err.status) throw err;
    const wrapped = new Error(
      err.name === 'AbortError'
        ? 'The AI service took too long to respond.'
        : 'Cannot reach the AI service. Make sure it is running (uvicorn main:app --port 8001).'
    );
    wrapped.status = 503;
    throw wrapped;
  } finally {
    clearTimeout(timer);
  }
}

// Normalises the raw AI response into the fields the report workflow needs.
const normalise = (raw) => ({
  detected: Boolean(raw && raw.isHazard),
  hazardType: raw && raw.hazardType ? raw.hazardType : null,
  confidence: raw && typeof raw.confidenceScore === 'number' ? raw.confidenceScore : 0,
  severity: raw ? raw.severity || null : null,
  detectedClass: raw ? raw.detectedClass || null : null,
  box: raw ? raw.box || null : null,
});

exports.HAZARDS = HAZARDS;
exports.isMock = isMock;
exports.rawDetect = rawDetect;
exports.detectHazard = async (filePath, mimeType) => normalise(await rawDetect(filePath, mimeType));
