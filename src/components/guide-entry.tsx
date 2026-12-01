'use client';

import Link from 'next/link';
import { isGuideId, type GuideId } from '@/lib/career-guides';

const sourceKey = 'motivationsboost.guide-source';
const consentKey = 'motivationsboost.public-measurement';

export function rememberGuide(topic: GuideId, completedCheck: boolean) {
  try {
    if (localStorage.getItem(consentKey) !== 'yes') return;
    const previous = readGuide();
    if (completedCheck || previous?.topic !== topic) {
      localStorage.setItem(sourceKey, JSON.stringify({ topic, completedCheck, at: Date.now() }));
    }
  } catch { /* The workflow does not depend on measurement. */ }
}

function readGuide() {
  const raw = localStorage.getItem(sourceKey);
  if (!raw) return null;
  const value = JSON.parse(raw) as { topic?: string; completedCheck?: boolean; at?: number };
  return value.topic && isGuideId(value.topic) && typeof value.at === 'number' &&
    Date.now() >= value.at && Date.now() - value.at < 7 * 86_400_000
    ? { topic: value.topic, completedCheck: value.completedCheck === true, at: value.at } : null;
}

export async function recordGuideSignup() {
  try {
    if (localStorage.getItem(consentKey) !== 'yes') return;
    const source = readGuide();
    if (!source) return;
    const response = await fetch('/api/telemetry/guide', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(source),
    });
    if (response.ok && localStorage.getItem(sourceKey) === JSON.stringify(source)) localStorage.removeItem(sourceKey);
  } catch { /* A failed measurement must never affect the workspace. */ }
}

export function GuideEntryLink({ topic, href, children }: { topic: GuideId; href: string; children: string }) {
  return <Link href={href} onClick={() => rememberGuide(topic,false)}
    className="inline-block rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white">{children}</Link>;
}
