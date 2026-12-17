/** Display names of known generated sources; canonical stored values are unchanged. */
export function englishSource(source: string): string {
  if (source.startsWith('Formular: ')) return 'Form: ' + source.slice(10);
  return ({ manuell: 'Manual', unbekannt: 'Unknown', 'CSV-Import': 'CSV import', 'Website-Chat': 'Website chat' } as Record<string, string>)[source] ?? source;
}
