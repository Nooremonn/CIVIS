import { DetectionResult, HazardClass } from '../types/report';

// Set to true only when your teammate's AI service is running.
export const USE_REAL_AI = false;

// Your laptop's Wi-Fi IP (run `ipconfig`, look for IPv4 Address) + the port uvicorn uses.
// "localhost" will NOT work from a phone.
const AI_URL = 'http://192.168.1.10:8001';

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
  return { hazardClass, confidence };
}

// ---------- REAL: calls the YOLOv8 FastAPI service ----------
type AiResponse = {
  isHazard: boolean;
  hazardType: string | null;
  confidenceScore: number | null;
  severity: 'low' | 'medium' | 'high' | null;
  detectedClass: string | null;
};

async function detectReal(photoUri: string): Promise<DetectionResult> {
  const form = new FormData();
  form.append('photo', { uri: photoUri, name: 'photo.jpg', type: 'image/jpeg' } as any);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(`${AI_URL}/detect`, {
      method: 'POST',
      body: form,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('The AI service could not process this photo.');

    const data: AiResponse = await res.json();

    if (data.isHazard && data.hazardType) {
      return { hazardClass: data.hazardType as HazardClass, confidence: data.confidenceScore ?? 0 };
    }
    if (data.detectedClass === 'manhole_good' || data.detectedClass === 'streetlight_working') {
      return { hazardClass: data.detectedClass, confidence: data.confidenceScore ?? 0 };
    }
    throw new Error('No hazard was found in this photo. Please retake it with the hazard clearly in view.');
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('The AI service took too long to respond.');
    if (e instanceof TypeError) {
      throw new Error('Cannot reach the AI service. Check that it is running and you are on the same Wi-Fi.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function detectHazard(photoUri: string, forceClass?: HazardClass): Promise<DetectionResult> {
  return USE_REAL_AI ? detectReal(photoUri) : detectMock(forceClass);
}