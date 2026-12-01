import { z } from 'zod/v3';
import { productLocales } from './product-locale';

const term = /^[\p{L}\p{N}\p{M} ,.&+()/-]+$/u;
export const backgroundRadarInput = z.object({
  keywords: z.string().trim().min(2).max(120).regex(term),
  region: z.string().trim().max(120).refine(value => !value || term.test(value)),
  frequency: z.enum(['daily', 'weekly']),
  locale: z.enum(productLocales),
  emailOptIn: z.boolean(),
  consent: z.literal(true),
}).strict();
export type RadarSettings = z.infer<typeof backgroundRadarInput>;
export type RadarHit = { title: string; employer: string; location: string; url: string; board?: string; validThrough?: string; sourceAvailable?: boolean };
