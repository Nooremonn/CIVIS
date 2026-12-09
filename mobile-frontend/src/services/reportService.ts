import { BACKEND_URL, USE_MOCKS } from '../config';
import { HazardSeverity, Report, ReportableHazard, ReportStatus, RoadType } from '../types/report';
import { loadSession } from './sessionStore';
import { filePart } from './upload';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString();

export type CreateReportInput = {
  photoUri: string;
  hazard: ReportableHazard;
  confidence: number;
  severity?: HazardSeverity;
  latitude: number;
  longitude: number;
  capturedAt: string;
  roadType?: RoadType;
};

// ---------------------------------------------------------------- mock data
function departmentFor(h: ReportableHazard, roadType?: RoadType) {
  switch (h) {
    case 'pothole':
    case 'crack':
      return roadType === 'highway' ? 'Highway Authority' : 'Municipal Roads Department';
    case 'manhole_hazard':
      return 'Water & Sanitation Agency';
    case 'streetlight_broken':
      return 'Street Lighting Department';
  }
}

let mockReports: Report[] = [
  {
    id: 'seed-1',
    photoUri: null,
    hazard: 'pothole',
    confidence: 0.91,
    latitude: 31.4181,
    longitude: 73.0776,
    capturedAt: daysAgo(3),
    roadType: 'inner_city',
    department: 'Municipal Roads Department',
    status: 'in_progress',
    history: [
      { status: 'pending', at: daysAgo(3) },
      { status: 'in_progress', at: daysAgo(1) },
    ],
  },
  {
    id: 'seed-2',
    photoUri: null,
    hazard: 'streetlight_broken',
    confidence: 0.87,
    latitude: 31.4504,
    longitude: 73.135,
    capturedAt: daysAgo(9),
    department: 'Street Lighting Department',
    status: 'resolved',
    history: [
      { status: 'pending', at: daysAgo(9) },
      { status: 'in_progress', at: daysAgo(6) },
      { status: 'resolved', at: daysAgo(4) },
    ],
  },
];

async function createMockReport(input: CreateReportInput): Promise<Report> {
  await wait(1000);
  const report: Report = {
    ...input,
    id: `r-${Date.now()}`,
    department: departmentFor(input.hazard, input.roadType),
    status: 'pending',
    history: [{ status: 'pending', at: new Date().toISOString() }],
  };
  mockReports = [report, ...mockReports];
  return report;
}

// ------------------------------------------------------------- backend API
// Shape returned by backend/src/models/Report.js
type BackendReport = {
  _id: string;
  imageUrl: string;
  location: { coordinates: [number, number] }; // [longitude, latitude]
  capturedAt: string;
  createdAt: string;
  hazardType: ReportableHazard;
  confidence: number;
  severity?: 'low' | 'medium' | 'high';
  roadType?: RoadType;
  assignedDepartment: string;
  status: 'Pending' | 'In Progress' | 'Resolved';
  history?: { status: ReportStatus; at: string }[];
};

const STATUS_FROM_BACKEND: Record<BackendReport['status'], ReportStatus> = {
  Pending: 'pending',
  'In Progress': 'in_progress',
  Resolved: 'resolved',
};

function toReport(b: BackendReport): Report {
  const status = STATUS_FROM_BACKEND[b.status] ?? 'pending';
  const history =
    b.history && b.history.length > 0
      ? b.history.map((h) => ({ status: h.status, at: h.at }))
      : [{ status, at: b.createdAt ?? b.capturedAt }];

  return {
    id: b._id,
    photoUri: b.imageUrl,
    hazard: b.hazardType,
    confidence: b.confidence,
    severity: b.severity,
    latitude: b.location.coordinates[1],
    longitude: b.location.coordinates[0],
    capturedAt: b.capturedAt,
    roadType: b.roadType,
    department: b.assignedDepartment,
    status,
    history,
  };
}

async function authToken(): Promise<string> {
  const session = await loadSession();
  if (!session?.token) throw new Error('Your session expired. Please sign in again.');
  return session.token;
}

async function readJson(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

// --------------------------------------------------------------- public API
export async function createReport(input: CreateReportInput): Promise<Report> {
  if (USE_MOCKS) return createMockReport(input);

  const token = await authToken();
  const form = new FormData();

  form.append('image', filePart(input.photoUri, 'report.jpg'));
  form.append('latitude', String(input.latitude));
  form.append('longitude', String(input.longitude));
  form.append('capturedAt', input.capturedAt);
  form.append('clientId', `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  // The hazard was already detected through /ai/detect, so send it along and the
  // backend stores exactly what the user saw instead of running the model twice.
  form.append('hazardType', input.hazard);
  form.append('confidence', String(input.confidence));
  if (input.severity) form.append('severity', input.severity);
  if (input.roadType) form.append('roadType', input.roadType);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);

  try {
    const res = await fetch(`${BACKEND_URL}/reports`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      signal: controller.signal,
    });
    const data = await readJson(res);

    if (!res.ok) throw new Error(data?.message ?? `Could not submit the report (${res.status})`);
    if (!data?.report) throw new Error('The server did not return the saved report.');

    return toReport(data.report as BackendReport);
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('The server took too long to accept the photo.');
    if (e instanceof TypeError) {
      throw new Error('Cannot reach the server. Check it is running and you are on the same Wi-Fi.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function listReports(): Promise<Report[]> {
  if (USE_MOCKS) {
    await wait(300);
    return [...mockReports].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  }

  const token = await authToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(`${BACKEND_URL}/reports/my?limit=100`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    const data = await readJson(res);
    if (!res.ok) throw new Error(data?.message ?? `Could not load your reports (${res.status})`);
    return ((data?.reports ?? []) as BackendReport[]).map(toReport);
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new Error('The server took too long to respond.');
    if (e instanceof TypeError) {
      throw new Error('Cannot reach the server. Check it is running and you are on the same Wi-Fi.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function updateReportStatus(
  id: string,
  status: 'In Progress' | 'Resolved'
): Promise<Report> {
  if (USE_MOCKS) {
    await wait(400);
    const found = mockReports.find((r) => r.id === id);
    if (!found) throw new Error('Report not found');
    const next: ReportStatus = status === 'In Progress' ? 'in_progress' : 'resolved';
    found.status = next;
    found.history = [...found.history, { status: next, at: new Date().toISOString() }];
    return found;
  }

  const token = await authToken();
  const res = await fetch(`${BACKEND_URL}/reports/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  });
  const data = await readJson(res);
  if (!res.ok || !data?.report) {
    throw new Error(data?.message ?? `Could not update the report (${res.status})`);
  }
  return toReport(data.report as BackendReport);
}

export async function getReport(id: string): Promise<Report | undefined> {
  if (USE_MOCKS) {
    await wait(200);
    return mockReports.find((r) => r.id === id);
  }
  if (!id) return undefined;

  const token = await authToken();
  const res = await fetch(`${BACKEND_URL}/reports/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 404 || res.status === 400) return undefined;
  const data = await readJson(res);
  if (!res.ok || !data?.report) {
    throw new Error(data?.message ?? `Could not load the report (${res.status})`);
  }
  return toReport(data.report as BackendReport);
}
