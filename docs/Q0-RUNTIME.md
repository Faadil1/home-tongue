# HT-R3 / Q0 runtime qualification
Date: 2026-12-30 EST. Source: owner-provided terminal outputs from authorized personal Fly organization. Assistant did not execute the remote commands or independently reproduce their outputs. Runtime proof is of infrastructure primitives, not an application deployment.

| Check | Owner-reported observed result | Status |
| --- | --- | --- |
| CLI | fly v0.5.44 darwin/arm64 | PASS |
| Sprite 2 | home-tongue created cold with --no-start; spend-limit command succeeded | PASS |
| Spend | USD 0.75 pre-credit monthly Sprite limit; estimated usage USD 0.00 at 07:39 UTC (not an invoice) | PASS / monitor |
| Gateway | Deepgram match connected; direct gateway POST /v1/listen without provider authorization header | PASS |
| Connector policy | last discovery reported allow_all=true; later info allowed but does not prove scope | OPEN |
| Speech | English synthetic Mac speech, 3.0325 seconds, model general-nova-3 version 2026-12-23.19777, exact match on one clip; confidence returned 1.0 | PASS connectivity only |
| Real scheduled execution | created at 07:36:34Z, due/triggered 07:39:00Z, completed 07:39:01Z, exit 0, last_error null | PASS |
| Sleep + storage | status suspended after scheduled action; subsequent cat returned timestamp Wed Dec 30 07:39:01 UTC 2026 | PASS |
| Cleanup | ht-qualification paused, last run exit 0 | PASS |
| App deployment, full product cron, isolation | not yet attempted | OPEN |

Expected and returned transcript: “Wait until the mixture thickens before adding more water.”

The test used language=en, model=nova-3, smart_format=true, mip_opt_out=true. Audio was generated locally from original test text, not a real family recording. No claim of actual pedagogical gain, Yoruba accuracy, culture verification, or billing guarantee.

Scheduled automation: cron expression 39 07 30 12 *, timezone UTC; exec writes one UTC date to a local file; after sleep_if_woken, timeout 30s. The reported last_scheduled_at and last_triggered_at match. It is paused; no recurrent production job has been installed. The proof log is not evidence of application-level mission compilation.

Before public exposure: verify least privilege connector policy, exact app request caps, role/session isolation, retention defaults, provider failure behavior; configure genuine application scheduled job and validate it separately. Existing 7-day welcome credit may expire during judging; owner must decide continuity strategy. No credentials, provider account IDs or internal connector addresses included.
