import modelsJson from './models.json';
import benchmarksJson from './benchmarks.json';
import type { BenchmarksFile, Model, ModelsFile } from '../lib/types';

export const DATA = modelsJson as unknown as ModelsFile;
export const BENCHMARKS = benchmarksJson as unknown as BenchmarksFile;

export const MODELS: Model[] = DATA.models;
export const LABS = DATA.labs;
export const MODEL_BY_ID = new Map(MODELS.map((model) => [model.id, model]));

export const DEEPSWE_ID = 'deepswe-1.1';
export const DEEPSWE_SCORES: Record<string, number> = Object.fromEntries(
  Object.entries(BENCHMARKS.scores)
    .map(([modelId, scores]) => [modelId, scores[DEEPSWE_ID]])
    .filter((entry): entry is [string, number] => typeof entry[1] === 'number'),
);

export function benchmarkScore(modelId: string, benchmarkId: string): number | null {
  return BENCHMARKS.scores[modelId]?.[benchmarkId] ?? null;
}

export function benchmarkById(id: string) {
  return BENCHMARKS.benchmarks.find((benchmark) => benchmark.id === id);
}
