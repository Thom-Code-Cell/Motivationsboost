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

export const careerMessageSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('user'), text: z.string().trim().min(1).max(2400) }).strict(),
  z.object({ role: z.literal('assistant'), text: z.string().trim().min(1).max(6800) }).strict(),
]);

export const careerMemorySchema = z.object({
  version: z.literal(1),
  revision: z.string().uuid().nullable(),
  profile: careerProfileSchema,
  region: z.string().max(200),
  style: z.string().max(800),
  messages: z.array(careerMessageSchema).max(40),
  plan: z.object({
    goal: z.string().max(600),
    steps: z.array(z.object({ text: z.string().max(450), done: z.boolean() }).strict()).length(4),
  }).strict().optional(),
  summaries: z.array(z.string().trim().min(1).max(360)).max(100).optional(),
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

function relevanceTerms(value: string) {
  const common = /^(ich|und|der|die|das|mit|ist|für|eine|wie|kann|mein|mich|was|the|and|can|for|what|with|une|les|des|dans|pour|sono|una|con|che)$/i;
  return new Set((value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').match(/[\p{L}\p{N}]{3,}/gu) ?? [])
    .filter(word => !common.test(word)));
}

function score(text: string, query: Set<string>) {
  return [...relevanceTerms(text)].filter(word => query.has(word)).length;
}

export function addCareerConversation(memory: CareerMemory, question: CareerMemory['messages'][number], answer: CareerMemory['messages'][number]): CareerMemory {
  const messages = [...memory.messages, question, answer];
  const excerpts = messages.slice(0, Math.max(0, messages.length - 40))
    .filter(message => message.role === 'user')
    .map(message => message.text.replace(/\s+/g, ' ').trim().slice(0, 360));
  return { ...memory, messages: messages.slice(-40),
    summaries: [...new Set([...(memory.summaries ?? []), ...excerpts])].slice(-100) };
}

export function careerChatHistory(messages: CareerMemory['messages'], question: string, includeHistory: boolean, detailed = false) {
  const query = relevanceTerms(question);
  const recentLength = detailed ? 4 : 2;
  const relevant = messages.slice(0, Math.max(0, messages.length - recentLength))
    .map((message, index) => ({ index, value: score(message.text, query) }))
    .filter(item => item.value > 0)
    .sort((a, b) => b.value - a.value || b.index - a.index)
    .slice(0, detailed ? 4 : 2);
  const indices = new Set(relevant.map(item => item.index));
  const prior = includeHistory ? messages.filter((_, index) =>
    index >= messages.length - recentLength || indices.has(index)).map(message => ({
      ...message, text: message.text.slice(0, detailed ? 520 : 430),
    })) : [];
  return [...prior, { role: 'user' as const, text: question.trim() }];
}

export function selectCareerSummaries(memory: CareerMemory | undefined, question: string, detailed = false) {
  const query = relevanceTerms(question);
  return (memory?.summaries ?? []).map((text, index) => ({ text, index, value: score(text, query) }))
    .filter(item => item.value > 0)
    .sort((a, b) => b.value - a.value || b.index - a.index)
    .slice(0, detailed ? 5 : 3).map(item => item.text);
}

export function selectCareerEvidence<T extends { text: string }>(items: T[], question: string, detailed = false): T[] {
  const query = relevanceTerms(question);
  return items.filter(item => item.text.trim()).map((item, index) => ({ item, index, value: score(item.text, query) }))
    .sort((a, b) => b.value - a.value || a.index - b.index)
    .slice(0, detailed ? 5 : 3).map(entry => ({ ...entry.item, text: entry.item.text.trim().slice(0, 480) }));
}
