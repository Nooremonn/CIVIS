export type HazardClass =
  | 'pothole'
  | 'crack'
  | 'manhole_good'
  | 'manhole_hazard'
  | 'streetlight_working'
  | 'streetlight_broken';

// Only these four are real hazards a citizen can report.
export type ReportableHazard = 'pothole' | 'crack' | 'manhole_hazard' | 'streetlight_broken';

export type RoadType = 'highway' | 'inner_city';
export type ReportStatus = 'pending' | 'in_progress' | 'resolved';

export type HistoryEntry = { status: ReportStatus; at: string };

export type Report = {
  id: string;
  photoUri: string | null;
  hazard: ReportableHazard;
  confidence: number;
  severity?: HazardSeverity;
  latitude: number;
  longitude: number;
  capturedAt: string; // ISO timestamp
  roadType?: RoadType;
  department: string;
  status: ReportStatus;
  history: HistoryEntry[];
};

export type HazardSeverity = 'low' | 'medium' | 'high';

export type DetectionResult = {
  hazardClass: HazardClass;
  confidence: number;
  severity?: HazardSeverity;
  detectedClass?: string; // raw model class (e.g. manhole_open)
};

export const SEVERITY_LABELS: Record<HazardSeverity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const SEVERITY_COLORS: Record<HazardSeverity, string> = {
  low: '#2E7D32',
  medium: '#D98E04',
  high: '#BA1A1A',
};

export type Draft = {
  photoUri: string;
  latitude: number;
  longitude: number;
  capturedAt: string;
};

export const HAZARD_LABELS: Record<HazardClass, string> = {
  pothole: 'Pothole',
  crack: 'Road Crack',
  manhole_good: 'Manhole (in good condition)',
  manhole_hazard: 'Open / Damaged Manhole',
  streetlight_working: 'Streetlight (working)',
  streetlight_broken: 'Broken Streetlight',
};

export const STATUS_LABELS: Record<ReportStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

export const ROAD_TYPE_LABELS: Record<RoadType, string> = {
  highway: 'Highway',
  inner_city: 'Inner-city',
};

export function isReportable(c: HazardClass): c is ReportableHazard {
  return c === 'pothole' || c === 'crack' || c === 'manhole_hazard' || c === 'streetlight_broken';
}

export function needsRoadType(c: HazardClass) {
  return c === 'pothole' || c === 'crack';
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}