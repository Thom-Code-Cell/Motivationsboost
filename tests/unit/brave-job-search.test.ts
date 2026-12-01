import { afterEach, expect, it, vi } from 'vitest';
import { bravePilotCreditCost, bravePilotKey, filterWebJobs, webJobSearchInput } from '@/lib/server/brave-job-search';

afterEach(() => vi.unstubAllEnvs());

it('shows recent original details and drops duplicated, stale and intermediary results', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  const title = '<strong>Nurse</strong> · Bern';
  expect(filterWebJobs([
    { title, url: 'https://job-boards.greenhouse.io/hospital/jobs/2468?utm_source=search', page_age: '2026-11-25' },
    { title, url: 'https://boards.greenhouse.io/hospital/jobs/2468#application' },
    { title, url: 'https://jobs.smartrecruiters.com/Hospital/12345-nurse' },
    { title, url: 'https://jobs.lever.co/hospital/44ec4b3c-d0fa-7962-80ca-d01a19399a6a', page_age: '2026-09-03' },
    { title, url: 'https://careers.hospital.ch/jobs/2469', description: 'This vacancy is closed.' },
    { title, url: 'https://jobs.ch/jobs/24333' },
    { title, url: 'https://jobs.hospital.ch/jobs/' },
    { title, url: 'https://job-boards.greenhouse.io@other.test/hospital/jobs/2468' },
    { title, url: 'javascript:alert(1)' },
  ], now)).toEqual([
    { title: 'Nurse · Bern', url: 'https://job-boards.greenhouse.io/hospital/jobs/2468', source: 'job-boards.greenhouse.io' },
    { title: 'Nurse · Bern', url: 'https://jobs.smartrecruiters.com/Hospital/12345-nurse', source: 'jobs.smartrecruiters.com' },
  ]);
});

it('rejects contact details, unexpected applicant data and unconfirmed credit use', () => {
  const fields = { role: 'Infirmière', place: 'Genève', country: 'CH', language: 'fr', creditCost: 1, consent: true };
  expect(webJobSearchInput.safeParse(fields).success).toBe(true);
  for (const changes of [{ cv: 'personal data' }, { place: 'test@example.com' }, { role: 'Call 078 123 45 67' },
    { creditCost: 2 }, { consent: false }]) {
    expect(webJobSearchInput.safeParse({ ...fields, ...changes }).success).toBe(false);
  }
});

it('requires an isolated prepaid pilot key, explicit allowlist and a short expiry', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  vi.stubEnv('MOTIVATIONS_BRAVE_PILOT_MODE', 'prepaid-no-reload');
  vi.stubEnv('MOTIVATIONS_BRAVE_PILOT_UIDS', 'synthetic-operator');
  vi.stubEnv('MOTIVATIONS_BRAVE_PILOT_UNTIL', '2026-12-07T00:00:00Z');
  vi.stubEnv('BRAVE_SEARCH_API_KEY', 'synthetic-provider');
  vi.stubEnv('MOTIVATIONS_METRICS_ADMIN_UIDS', 'synthetic-operator');
  expect(bravePilotCreditCost('synthetic-operator')).toBe(0);
  expect(bravePilotCreditCost('someone-else')).toBe(1);
  expect(bravePilotKey('synthetic-operator', now)).toBe('synthetic-provider');
  expect(bravePilotKey('someone-else', now)).toBeUndefined();
  expect(bravePilotKey('synthetic-operator', now + 8 * 86_400_000)).toBeUndefined();
});
