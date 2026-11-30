import { maximumRecognizedTextLength } from './local-ocr';

type ZipByteStream = {
  on(event: 'data', callback: (bytes: Uint8Array) => void): ZipByteStream;
  on(event: 'error', callback: (error: Error) => void): ZipByteStream;
  on(event: 'end', callback: () => void): ZipByteStream;
  pause(): void;
  resume(): void;
};
type StreamableEntry = { internalStream(type: 'uint8array'): ZipByteStream };

export async function readLocalZipText(zip: import('jszip'), path: string, maxBytes: number) {
  const entry = zip.file(path);
  if (!entry) return;
  const stream = (entry as unknown as StreamableEntry).internalStream('uint8array');
  const decoder = new TextDecoder();
  return new Promise<string>((resolve, reject) => {
    let size = 0;
    let text = '';
    stream.on('data', bytes => {
      size += bytes.byteLength;
      if (size > maxBytes) {
        stream.pause();
        reject(new Error('Expanded file too large'));
      } else text += decoder.decode(bytes, { stream: true });
    });
    stream.on('error', reject).on('end', () => resolve(text + decoder.decode())).resume();
  });
}

export function supportsLocalTextFile(name: string) {
  return /\.(docx|txt)$/i.test(name);
}

export async function readLocalTextFile(file: Blob, name: string) {
  if (/\.txt$/i.test(name)) return (await file.slice(0, 120_000).text()).trim().slice(0, maximumRecognizedTextLength);
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xml = await readLocalZipText(zip, 'word/document.xml', 2_000_000);
  if (!xml || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Invalid Word document');
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (document.getElementsByTagName('parsererror').length) throw new Error('Invalid Word document');
  const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  return Array.from(document.getElementsByTagNameNS(ns, 'p'), paragraph =>
    Array.from(paragraph.getElementsByTagNameNS(ns, 't'), part => part.textContent ?? '').join(''))
    .join('\n').trim().slice(0, maximumRecognizedTextLength);
}
