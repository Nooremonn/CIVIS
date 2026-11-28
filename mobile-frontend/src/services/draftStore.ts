import { Draft } from '../types/report';

let current: Draft | null = null;

export const setDraft = (d: Draft) => {
  current = d;
};
export const getDraft = () => current;
export const clearDraft = () => {
  current = null;
};