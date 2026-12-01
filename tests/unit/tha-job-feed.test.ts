import { describe, expect, it } from 'vitest';
import { thaSources, parseThaFeed, validThaId } from '@/lib/server/tha-job-feed';

const raw = JSON.stringify([{id:'example',employer:'Example AG',url:'https://example.com/jobs.jsonld',approved:true}]);
const source = thaSources(raw)[0];
const now = Date.parse('2026-12-01T12:00:00Z');
const posting = {
  '@type':'JobPosting', title:'Betriebsleiter', description:'<p>Verantwortung für den Betrieb und die Führung eines Teams von zwanzig Mitarbeitenden.</p>',
  datePosted:'2026-11-30',validThrough:'2026-12-30T23:59:59+01:00',hiringOrganization:{name:'Example AG'},
  url:'https://example.com/jobs/betriebsleiter',jobLocation:{address:{addressLocality:'Thun',addressCountry:'CH'}}
};
describe('approved TH Analytica feeds', () => {
  it('requires explicit approval, HTTPS and unique administrator IDs', () => {
    expect(thaSources(raw)).toHaveLength(1);
    expect(thaSources(JSON.stringify([{id:'no',employer:'X',url:'https://example.com/jobs'}]))).toEqual([]);
    expect(thaSources(raw.replace('https:', 'http:'))).toEqual([]);
    expect(thaSources(raw.replace('example.com/jobs.jsonld','user:pass@example.com/jobs.jsonld'))).toEqual([]);
  });
  it('normalizes and deduplicates real structured records for existing career search', () => {
    const jobs = parseThaFeed(JSON.stringify({'@graph':[posting,posting]}),source,now);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({title:'Betriebsleiter',location:'Thun, CH',employer:'Example AG',board:'tha:example'});
    expect(validThaId(String(jobs[0].id))).toBe(true);
  });
  it('rejects expired, future, malformed, foreign or misattributed records', () => {
    const bad = [
      {...posting,validThrough:'2026-11-30'}, {...posting,validThrough:undefined},
      {...posting,datePosted:'2026-12-02'}, {...posting,datePosted:'2026-11-31'},
      {...posting,url:'https://other.example/jobs/1'}, {...posting,hiringOrganization:{name:'Other AG'}},
      {...posting,url:'javascript:alert(1)'}, {...posting,description:'short'},
    ];
    expect(parseThaFeed(JSON.stringify(bad),source,now)).toEqual([]);
  });
  it('strips scripts and treats content as text; rejects oversized feeds', () => {
    const jobs = parseThaFeed(JSON.stringify({...posting,description:posting.description+'<script>malicious</script>'}),source,now);
    expect(jobs[0].description).not.toContain('malicious');
    expect(() => parseThaFeed(' '.repeat(1000001),source,now)).toThrow();
  });
});
