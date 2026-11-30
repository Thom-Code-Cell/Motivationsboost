import { z } from 'zod/v3';

export const careerProfileFields = ['goals', 'skills', 'experience', 'education', 'languages', 'workPreferences'] as const;
export const careerChatTopics = ['general', 'cv', 'linkedin', 'interview', 'planning'] as const;
export const jobRadarFrequencies = ['off', 'daily', 'weekly'] as const;
export type CareerChatTopic = (typeof careerChatTopics)[number];

export const careerProfileSchema = z.object({
  goals: z.string().max(600),
  skills: z.string().max(600),
  experience: z.string().max(600),
  education: z.string().max(600),
  languages: z.string().max(600),
  workPreferences: z.string().max(600),
}).strict();

export const careerMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(2400),
}).strict();

export const careerMemorySchema = z.object({
  version: z.literal(1),
  revision: z.string().uuid().nullable(),
  profile: careerProfileSchema,
  region: z.string().max(200),
  style: z.string().max(800),
  messages: z.array(careerMessageSchema).max(40),
  radar: z.object({
    frequency: z.enum(jobRadarFrequencies),
    lastChecked: z.number().int().nonnegative().max(8_640_000_000_000_000).optional(),
    seen: z.array(z.string().url().max(2048)).max(200).optional(),
  }).strict().optional(),
}).strict();

export type CareerMemory = z.infer<typeof careerMemorySchema>;
export type CareerProfile = CareerMemory['profile'];
export const emptyCareerMemory: CareerMemory = {
  version: 1,
  revision: null,
  profile: { goals: '', skills: '', experience: '', education: '', languages: '', workPreferences: '' },
  region: '',
  style: '',
  messages: [],
};

export function readCareerMemory(value: unknown): CareerMemory {
  return value === undefined ? emptyCareerMemory : careerMemorySchema.parse(value);
}

export function careerMemoryKey(userId: string) {
  return 'career:' + userId;
}

export function careerChatHistory(messages: CareerMemory['messages'], question: string, includeHistory: boolean) {
  return [
    ...(includeHistory ? messages.slice(-4).map(message => ({ ...message, text: message.text.slice(0, 700) })) : []),
    { role: 'user' as const, text: question.trim() },
  ];
}
