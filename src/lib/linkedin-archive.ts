import { readLocalZipText } from './local-text-file';

const allowed = ['Profile.csv', 'Positions.csv', 'Skills.csv', 'Education.csv', 'Certifications.csv'] as const;
type ExportFile = typeof allowed[number];

export function readLinkedInCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  for (let index = text.charCodeAt(0) === 0xFEFF ? 1 : 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"' && (quoted || !value)) {
      if (quoted && text[index + 1] === '"') { value += '"'; index++; }
      else quoted = !quoted;
    } else if (!quoted && (char === ',' || char === '\n' || char === '\r')) {
      row.push(value.trim().slice(0, 1800));
      value = '';
      if (char === ',') continue;
      if (char === '\r' && text[index + 1] === '\n') index++;
      if (row.some(Boolean)) rows.push(row);
      row = [];
      if (rows.length >= 101) break;
    } else value += char;
  }
  if (quoted) throw new Error('Unterminated quoted CSV');
  if ((row.length || value) && rows.length < 101) rows.push([...row, value.trim().slice(0, 1800)]);
  const [headings = [], ...data] = rows;
  return data.map(cells => new Map(headings.map((key, index) => [key.toLowerCase(), cells[index] ?? ''])));
}

export async function analyseLinkedInArchive(file: Blob) {
  if (file.size < 1 || file.size > 25 * 1024 * 1024) throw new Error('Invalid archive size');
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const sections = new Map<ExportFile, ReturnType<typeof readLinkedInCsv>>();
  for (const name of allowed) {
    const entries = zip.filter((path, info) => !info.dir && path.split('/').at(-1) === name);
    if (entries.length > 1) throw new Error('Ambiguous LinkedIn export');
    if (!entries.length) continue;
    const text = await readLocalZipText(zip, entries[0].name, 1_000_000);
    if (text) sections.set(name, readLinkedInCsv(text));
  }
  if (!sections.size) throw new Error('No supported profile files');
  const profile = sections.get('Profile.csv')?.[0];
  const positions = (sections.get('Positions.csv') ?? []).slice(0, 30).map(row => ({
    title: row.get('title') ?? '', company: row.get('company name') ?? '',
    start: row.get('started on') ?? '', end: row.get('finished on') ?? '', description: row.get('description') ?? '',
  })).filter(position => position.title || position.company);
  const pick = (section: ExportFile, columns: string[]) => [...new Set((sections.get(section) ?? [])
    .map(row => columns.map(name => row.get(name)).filter(Boolean).join(' · ')).filter(Boolean))].slice(0, 40);
  return { headline: profile?.get('headline') ?? '', summary: profile?.get('summary') ?? '', positions,
    skills: pick('Skills.csv', ['name']), education: pick('Education.csv', ['school name', 'degree name']),
    certificates: pick('Certifications.csv', ['name', 'authority']) };
}
