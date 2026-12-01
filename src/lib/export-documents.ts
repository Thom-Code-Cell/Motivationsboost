import { jsPDF } from 'jspdf';
import type { ApplicationDocumentStyle } from './application-document-export';

export function createTextPdf(text: string, style?: ApplicationDocumentStyle): jsPDF {
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
  if (style) {
    let cursor = 21;
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      const title = index === 0 && line === style.title;
      const heading = style.headings.includes(line);
      doc.setFont('helvetica', title || heading ? 'bold' : 'normal');
      doc.setFontSize(title ? 22 : heading ? 13 : 11);
      doc.setTextColor(title || heading ? '#' + style.accent : '#222222');
      const height = title ? 10 : heading ? 7 : 5;
      const parts: string[] = doc.splitTextToSize(line, 176);
      for (const part of parts.length ? parts : ['']) {
        if (cursor > 274 || (heading && cursor > 266)) { doc.addPage(); cursor = 21; }
        if (part) doc.text(part, 17, cursor);
        cursor += height;
      }
    }
    return doc;
  }
  const lines: string[] = doc.splitTextToSize(text, 180);
  let y = 20;
  for (const line of lines) {
    if (y > 275) { doc.addPage(); y = 20; }
    doc.text(line, 15, y); y += 5;
  }
  return doc;
}
