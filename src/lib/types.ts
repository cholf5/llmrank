export interface LabMeta {
  name: string;
  code: string;
  color: string;
}

export interface ModelParts {
  ctx: number;
  out: number;
  recency: number;
  caps: number;
  knowledge: number;
  ecosystem: number;
}

export interface Model {
  id: string;
  name: string;
  lab: string;
  family: string | null;
  desc: string;
  ctx: number;
  out: number;
  costIn: number | null;
  costOut: number | null;
  costCache: number | null;
  blend: number | null;
  reasoning: boolean;
  tool: boolean;
  structured: boolean;
  vision: boolean;
  open: boolean;
  knowledge: string | null;
  release: string | null;
  updated: string | null;
  status: string | null;
  modalities: string[];
  outModalities: string[];
  reasoningOptions: string[];
  temperature: boolean | null;
  providers: number;
  score: number;
  parts: ModelParts;
  /** Agent Arena index per first-party dollar; null when either input is missing. */
  value: number | null;
  valueX: number | null;
  canonical: string | null;
  variant?: string | null;
  path: string;
  /** Provider that supplies the vendor's own list price; null when unpriced. */
  repProvider: string | null;
  repProviderName: string | null;
}

export interface Counts {
  models: number;
  labs: number;
  providers: number;
  free: number;
  open: number;
  longestContext: number;
}

export interface ModelsFile {
  asOf: string;
  source: string;
  counts: Counts;
  labs: Record<string, LabMeta>;
  models: Model[];
}

export interface BenchmarkDef {
  id: string;
  name: string;
  category: string;
  unit: string;
  higherIsBetter: boolean;
  source: string;
  sourceUrl: string;
  updated: string;
  description: string;
  coverage: 'complete' | 'partial' | 'pending';
}

export type BenchmarkBreakdowns = Record<string, Record<string, Record<string, number>>>;

export interface VariantEntry {
  modelId: string;
  name: string;
  variant?: string | null;
  rank?: number | null;
  cost?: number | null;
  sessions?: number | null;
}

export interface BenchmarksFile {
  asOf: string;
  notes: string;
  benchmarks: BenchmarkDef[];
  scores: Record<string, Record<string, number>>;
  breakdowns?: BenchmarkBreakdowns;
  entries?: Record<string, Record<string, VariantEntry>>;
}
