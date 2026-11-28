import { ReportableHazard } from '../types/report';

export const HAZARD_META: Record<ReportableHazard, { icon: string; color: string }> = {
  pothole: { icon: '🕳️', color: '#B45309' },
  crack: { icon: '🛣️', color: '#6B7280' },
  manhole_hazard: { icon: '⚠️', color: '#BA1A1A' },
  streetlight_broken: { icon: '💡', color: '#D98E04' },
};