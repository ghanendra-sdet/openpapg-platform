// A small, dependency-free CSV formatter - guide Part 7.13 asks for
// "export (CSV/PDF)"; PDF generation would pull in a real dependency for
// comparatively little pedagogical value here, so this phase implements
// CSV only, which is what most merchants' own finance/accounting tooling
// actually imports anyway.

function escapeCsvField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsv(rows: Record<string, string | number>[], columns: string[]): string {
  const header = columns.map(escapeCsvField).join(',');
  const lines = rows.map((row) => columns.map((col) => escapeCsvField(String(row[col] ?? ''))).join(','));
  return [header, ...lines].join('\n') + '\n';
}
