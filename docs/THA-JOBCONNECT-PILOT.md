# TH Analytica JobConnect – controlled pilot

The existing single-ad import already reads Schema.org JobPosting from HTML. Career search, chat and radar already share `fetchCareerJobFeeds`. This adapter adds explicitly approved public employer JSON-LD feeds to that same source path, including detail retrieval. No new AI or search provider, database schema, paid feature or public route is introduced.

Set the server-only environment variable `MOTIVATIONS_THA_JOB_FEEDS` only after verifying employer consent, robots/access rules and live job data. Example (fictional; do not deploy):
```json
[{"id":"example","employer":"Example AG","url":"https://example.com/jobs.jsonld","approved":true}]
```
Unset means no added sources. Maximum eight sources. The feed must contain actual current JobPosting records as JSON-LD array or graph, with exact employer name, same-origin HTTPS URL, datePosted, future validThrough, title, description and structured location. Date-only expiry is interpreted conservatively at UTC midnight. Missing/expired/foreign records are omitted. Removed records disappear at the next successful fetch; a failed source is reported as unavailable. No applicant data or search terms are sent to the employer.

The existing DNS-pinned public HTTPS downloader is reused; the feed's redirects must stay on the approved origin. Feed size and parsing are bounded. A selected job is reloaded before use. Direct employer sources are not evidence of job suitability; existing matching rules apply. No autonomous application submission.

Before release: run unit suite, typecheck, build, and integration checks covering radar, chat, listing/detail, redirects and private IPs, source failures, no-config regression, removed/expired jobs and an employer-approved real feed. Evaluate hosting cost/latency and existing 80% margin gate. Do not activate synthetic offers. No production changes or paid requests are part of this draft. Future scope: discovery from approved career pages, sitemap/AI notice and richer optional JobPosting fields; prefer existing schema, do not invent a parallel standard.
