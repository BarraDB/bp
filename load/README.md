# Load tests

This folder holds the performance test for the BP Category Calculator.

## Files

| File | Purpose |
| --- | --- |
| `k6/bp-load.js` | k6 script. Opens the calculator form, submits one blood-pressure reading, and reads the answer back. |

## What the test proves

1. The staging site answers under a small, steady load.
2. Response time stays inside the budget (95th percentile under 1.5 seconds).
3. The result page returns the correct category and the correct mean arterial
   pressure, not just HTTP 200.

The test asserts the answer, not only the status code. A deployment that returns
200 with a broken calculation fails this job.

## Why the script sends two requests per iteration

The page is a Razor form with anti-forgery protection. Measured against staging on
2026-12-09: a POST without the `__RequestVerificationToken` field returns HTTP 400.
So each virtual user must:

1. `GET /` and read the token from its own response.
2. `POST /` with that token, plus the anti-forgery cookie that k6 stores per user.

A token captured in `setup()` does not work for the virtual users, because k6 keeps
a separate cookie jar for each of them. `setup()` is therefore only a pre-flight
probe: it fails the run early with a clear message if staging is down or the form
has changed.

## Dependency

Grafana k6 **v1.8.3**. The pipeline pins both the version and the SHA-256 of the
downloaded tarball:

| Artifact | SHA-256 |
| --- | --- |
| `k6-v1.8.3-linux-amd64.tar.gz` | `c4f9525c6fbd544a27e9bd72edbb318627ecdb16a4b9cd0ffd8b6ea1006bd8a3` |

The checksum comes from `k6-v1.8.3-checksums.txt` on the same GitHub release. A
release tag can be re-pointed at new bits; a checksum cannot. k6 v2.x also exists
(v2.4.0, 2026-11-12). This project stays on the maintained v1 line: the script uses
only stable v1 APIs, and v2 deprecates the built-in metrics outputs.

## Run it locally

Install k6 from <https://github.com/grafana/k6/releases>, then run from the
repository root:

```powershell
k6 run -e BASE_URL=https://bp-calc-stg.azurewebsites.net load/k6/bp-load.js
```

Environment variables:

| Name | Default | Meaning |
| --- | --- | --- |
| `BASE_URL` | `https://bp-calc-stg.azurewebsites.net` | Target environment. |

Outputs in the working directory:

| File | Content |
| --- | --- |
| `k6-summary.md` | Short markdown table for the GitHub job summary. |
| `k6-summary.json` | Full k6 summary object, for later comparison. |

`handleSummary` writes both files even when a threshold fails, so the evidence
survives a failing run. `summaryTrendStats` includes `p(99)`; without it k6 only
reports p(90) and p(95) in the summary (thresholds are still evaluated on all data).

## Load profile

`ramping-vus` stages, about two minutes in total:

| Stage | Virtual users |
| --- | --- |
| ramp up, 10 s | 0 to 2 |
| steady, 60 s | 2 |
| step up, 10 s | 2 to 5 |
| peak hold, 30 s | 5 |
| ramp down, 10 s | 5 to 0 |

One iteration = one `GET` plus one `POST`, then one second of think time.

## Measured baseline on staging (2026-12-09)

Run with k6 v1.8.3 on Windows against `https://bp-calc-stg.azurewebsites.net`, using
the profile above. Exit code 0, so every threshold passed.

| Metric | Result |
| --- | --- |
| Iterations | 308 |
| Requests | 617 (5.13 requests/s average) |
| Failed request rate | 0.00% |
| Check pass rate | 100.00% (1848 checks, 0 failures) |
| `GET` latency p95 / p99 / max | 62 ms / 69 ms / 112 ms |
| `POST` latency p95 / p99 / max | 65 ms / 87 ms / 176 ms |

Read the numbers as a client-side view from a home connection. They include network
time, and the F1 instance may have been warm from earlier requests. A run from a
GitHub runner will differ.

The profile is small on purpose. The Free (F1) plan has one shared vCPU, no scaling
and 60 CPU minutes per day. A larger profile measures the F1 CPU limit, not the
application.

## Thresholds

| Threshold | Limit |
| --- | --- |
| `http_req_duration{kind:get}` | p95 < 1500 ms, p99 < 3000 ms |
| `http_req_duration{kind:post}` | p95 < 1500 ms, p99 < 3000 ms |
| `http_req_failed` | rate < 1% |
| `checks` | rate > 99.5% |

A failed threshold makes k6 exit with a non-zero code. In the CD workflow that fails
the `load-test-staging` job, so the production approval gate does not appear for
that release.

## Where it runs in the pipeline

`.github/workflows/cd-pipeline.yml`, job `load-test-staging`. It runs after the
staging deployment and after the Playwright end-to-end tests. `deploy-production`
lists it in `needs`, so the gate sees it.

## Read the results with care

- Numbers describe the F1 plan, not a sized production tier.
- Application Insights samples by default at 5 traces per second, so portal counts
  during a load run are a sample, not a full count.
- The first requests can be slow. F1 can be deallocated when idle (a cold start).
