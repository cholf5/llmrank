export interface LabMeta {
  name: string;
  code: string;
  color: string;
}

export interface ModelParts {
  ctx: number;
  out: number;
  price: number;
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
  temperature: number | null;
  providers: number;
  score: number;
  parts: ModelParts;
  value: number;
  valueX: number | null;
  canonical: string | null;
  path: string;
  repProvider: string;
  repProviderName: string;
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

export interface BenchmarksFile {
  asOf: string;
  notes: string;
  benchmarks: BenchmarkDef[];
  scores: Record<string, Record<string, number>>;
  breakdowns?: BenchmarkBreakdowns;
}
