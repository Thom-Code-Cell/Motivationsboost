export type ApplicationDocumentFormat = 'txt' | 'pdf' | 'docx';
export class UnsupportedApplicationPdf extends Error {}

export type ApplicationDocumentStyle = { title: string; headings: string[]; accent: string };

export async function createApplicationDocument(text: string, format: ApplicationDocumentFormat, style?: ApplicationDocumentStyle): Promise<Blob> {
  if (format === 'pdf') {
    const normalized = text.normalize('NFC').replaceAll('\t', '    ');
    if (/[^\r\n\x20-\x7e\u00a0-\u00ff\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u2013-\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2039\u203a\u20ac]/u.test(normalized)) {
      throw new UnsupportedApplicationPdf();
    }
    const { createTextPdf } = await import('./export-documents');
    return createTextPdf(normalized, style).output('blob');
  }
  if (format === 'docx') {
    const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');
    const children = text.split(/\r?\n/).map((line, index) => {
      const title = style && index === 0 && line === style.title;
      const heading = style?.headings.includes(line);
      return title || heading ? new Paragraph({
        heading: title ? HeadingLevel.TITLE : HeadingLevel.HEADING_1,
        children: [new TextRun({ text: line, bold: true, color: style?.accent })],
      }) : new Paragraph(line);
    });
    return Packer.toBlob(new Document({ sections: [{ children }] }));
  }
  return new Blob([text], { type: 'text/plain;charset=utf-8' });
}
