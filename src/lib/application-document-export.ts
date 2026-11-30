export type ApplicationDocumentFormat = 'txt' | 'pdf' | 'docx';
export class UnsupportedApplicationPdf extends Error {}

export async function createApplicationDocument(text: string, format: ApplicationDocumentFormat): Promise<Blob> {
  if (format === 'pdf') {
    const normalized = text.normalize('NFC').replaceAll('\t', '    ');
    if (/[^\r\n\x20-\x7e\u00a0-\u00ff\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u2013-\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2039\u203a\u20ac]/u.test(normalized)) {
      throw new UnsupportedApplicationPdf();
    }
    const { createTextPdf } = await import('./export-documents');
    return createTextPdf(normalized).output('blob');
  }
  if (format === 'docx') {
    const { Document, Packer, Paragraph } = await import('docx');
    const children = text.split(/\r?\n/).map(line => new Paragraph(line));
    return Packer.toBlob(new Document({ sections: [{ children }] }));
  }
  return new Blob([text], { type: 'text/plain;charset=utf-8' });
}
