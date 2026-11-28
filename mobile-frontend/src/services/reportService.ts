import { Report, ReportableHazard, RoadType } from '../types/report';

// MOCK SERVICE: reports live in memory only and reset when the app reloads.
// Later, replace each function body with fetch() calls to the real API.

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString();

let reports: Report[] = [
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

export type CreateReportInput = {
  photoUri: string;
  hazard: ReportableHazard;
  confidence: number;
  latitude: number;
  longitude: number;
  capturedAt: string;
  roadType?: RoadType;
};

export async function createReport(input: CreateReportInput): Promise<Report> {
  await wait(1000);
  const report: Report = {
    ...input,
    id: `r-${Date.now()}`,
    department: departmentFor(input.hazard, input.roadType),
    status: 'pending',
    history: [{ status: 'pending', at: new Date().toISOString() }],
  };
  reports = [report, ...reports];
  return report;
}

export async function listReports(): Promise<Report[]> {
  await wait(300);
  return [...reports].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
}

export async function getReport(id: string): Promise<Report | undefined> {
  await wait(200);
  return reports.find((r) => r.id === id);
}