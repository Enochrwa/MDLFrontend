export interface MetricRow {
  label: string;
  value: number;
  text: string;
  ok: boolean;
}
export const METRICS: { key: string; label: string; good: number }[];
export function summarize(section: unknown): MetricRow[] | null;
export function formatLine(name: string, rows: MetricRow[] | null): string;
export function report(
  urls: string[],
  options?: { key?: string | undefined; fetchImpl?: typeof fetch },
): Promise<string[]>;
