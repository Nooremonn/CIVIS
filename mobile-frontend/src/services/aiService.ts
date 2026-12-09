import { BACKEND_URL } from '../config';
import { DetectionResult, HazardClass } from '../types/report';
import { loadSession } from './sessionStore';
import { filePart } from './upload';

// false (default) = real YOLO detection through the backend.
// Set EXPO_PUBLIC_USE_MOCK_AI=true to demo without the Python service.
export const USE_REAL_AI = process.env.EXPO_PUBLIC_USE_MOCK_AI !== 'true';
export const IS_MOCK_AI = !USE_REAL_AI;

const ALL_CLASSES: HazardClass[] = [
  'pothole',
  'crack',
  'manhole_good',
  'manhole_hazard',
  'streetlight_working',
  'streetlight_broken',
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- MOCK: random result, NOT real detection ----------
async function detectMock(forceClass?: HazardClass): Promise<DetectionResult> {
  await wait(1500);
  const hazardClass = forceClass ?? ALL_CLASSES[Math.floor(Math.random() * ALL_CLASSES.length)];
  const confidence = Math.round((0.72 + Math.random() * 0.26) * 100) / 100;
  const severity = confidence > 0.9 ? 'high' : confidence > 0.8 ? 'medium' : 'low';
  return { hazardClass, confidence, severity, detectedClass: hazardClass };
}

// ---------- REAL: backend -> FastAPI -> YOLO ----------
// Raw response of ai-service/main.py, proxied by POST /ai/detect.
type AiResponse = {
  isHazard: boolean;
  hazardType: string | null;
  confidenceScore: number | null;
  severity: 'low' | 'medium' | 'high' | null;
  detectedClass: string | null;
  box?: [number, number, number, number] | null;
};

async function detectReal(photoUri: string): Promise<DetectionResult> {
  const session = await loadSession();
  if (!session?.token) throw new Error('Please sign in again to analyse a photo.');

  const form = new FormData();
  form.append('photo', filePart(photoUri, 'photo.jpg'));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40000);

  try {
    const res = await fetch(`${BACKEND_URL}/ai/detect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` },
      body: form,
      signal: controller.signal,
    });

    let data: (AiResponse & { message?: string }) | null = null;
    try {
      data = await res.json();
    } catch {
      // empty or non-JSON response
    }

    if (!res.ok) {
      throw new Error(data?.message ?? 'The AI service could not process this photo.');
    }

    const ai = data as AiResponse;
    const severity = ai.severity ?? undefined;
    if (ai.isHazard && ai.hazardType) {
      return {
        hazardClass: ai.hazardType as HazardClass,
        confidence: ai.confidenceScore ?? 0,
        severity,
        detectedClass: ai.detectedClass ?? undefined,
      };
    }
    if (ai.detectedClass === 'manhole_good' || ai.detectedClass === 'streetlight_working') {
      return {
        hazardClass: ai.detectedClass,
        confidence: ai.confidenceScore ?? 0,
        detectedClass: ai.detectedClass,
      };
    }
    throw new Error('No hazard was found in this photo. Please retake it with the hazard clearly in view.');
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('The AI service took too long to respond.');
    if (e instanceof TypeError) {
      throw new Error(
        'Cannot reach the server. Make sure the backend is running and your phone is on the same Wi-Fi.'
      );
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function detectHazard(photoUri: string, forceClass?: HazardClass): Promise<DetectionResult> {
  return USE_REAL_AI ? detectReal(photoUri) : detectMock(forceClass);
}
