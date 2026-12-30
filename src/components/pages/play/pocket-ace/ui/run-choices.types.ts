import type { RunMode } from '../domain/pocket-ace.types';

export interface RunChoice {
  label: string;
  mode: RunMode;
  sector: number;
}
