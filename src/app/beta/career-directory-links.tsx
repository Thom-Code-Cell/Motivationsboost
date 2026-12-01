import { careerDirectories, directoryCopy, trainingDirectories } from '@/lib/career-directories';
import type { ProductLocale } from '@/lib/product-locale';

export function CareerDirectoryLinks({ language, mode }: { language: ProductLocale; mode: 'careers' | 'training' }) {
  const copy = directoryCopy[language];
  const items = mode === 'careers'
    ? careerDirectories.map(item => ({ ...item, group: copy[item.sector] }))
    : trainingDirectories.map(item => ({ ...item, group: copy[item.region] }));
  return <details className="space-y-2 rounded border p-3">
    <summary className="cursor-pointer font-medium">{copy[mode]}</summary>
    <p className="text-sm">{copy.note}</p>
    <ul className="grid gap-2 sm:grid-cols-2">{items.map(item => <li key={item.url} className="min-w-0 break-words">
      <a className="underline" href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>
      <span className="block text-sm">{item.group}</span>
    </li>)}</ul>
  </details>;
}
