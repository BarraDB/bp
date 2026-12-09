# BP Calculator end-to-end tests

These tests drive a real browser against a deployed BP Calculator app. They
check the user path a customer follows: open the home page, enter two blood
pressure values, press **Submit**, then read the category and the mean arterial
pressure (MAP). The unit and feature tests in `BPCalculator.Tests` check the
C# code. These tests check the running website.

## What the suite covers

| Case | Expected result |
| --- | --- |
| Home page loads | Heading `BP Category Calculator`; both inputs and the Submit button are visible. |
| 120 / 80 | Ideal Blood Pressure, MAP 93.3 mmHg (from `(120 + 2 x 80) / 3`). |
| 130 / 85 | Pre-High Blood Pressure, MAP 100.0 mmHg. |
| 140 / 70 | High Blood Pressure (systolic at 140 is high). |
| 110 / 95 | High Blood Pressure — the riskier reading wins. |
| 89 / 75 | Low Blood Pressure (systolic below 90), MAP 79.7 mmHg. |
| 120 / 59 | Low Blood Pressure (diastolic below 60). |
| 250 / 80 | The page shows `Invalid Systolic Value` and no result. |

The expected values come from `BPCalculator/BloodPressure.cs`. If you change a
threshold there, update the matching test here.

## Prerequisites

- Node.js 18 or newer, with npm. The CD job installs Node 22; the suite was
  verified locally on Node 26.14.0.
- One Playwright browser. The test config uses Chromium only.

## Install

```powershell
npm ci --ignore-scripts
npx playwright install chromium
```

Nothing about these installs floats:

- `package.json` pins exact versions with no `^` or `~`: `@playwright/test`
  1.65.2 and `@types/node` 26.6.11.
- `package-lock.json` pins every package to one tarball on
  `registry.npmjs.org` with a sha512 integrity hash. `npm ci` installs only
  what the lockfile lists and fails if a hash does not match.
- Playwright pins its browser too. `node_modules/playwright-core/browsers.json`
  names Chromium revision 1255 for Playwright 1.65.2, so
  `npx playwright install chromium` fetches that build, not the newest Chromium.
- `--ignore-scripts` stops a dependency running install code on the machine.
  None of the five installed packages has an install script today, so it
  changes no behaviour here, only the risk.
- `npx` never installs anything. The CD job runs
  `npx --no-install playwright@1.65.2 install --with-deps chromium` and
  `npx --no-install playwright@1.65.2 test`. The exact version answers SonarCloud
  rule `githubactions:S8543` (define an exact package version), and
  `--no-install` answers `githubactions:S6505` (`npx` can install a package
  on demand and run its lifecycle scripts). Verified with `npm_config_offline`
  on and a cold `npx` cache: the command printed `Version 1.65.2` and reached
  no registry at all, because it used the copy `npm ci` had already installed.
  With a package that is not installed, the same flag fails instead of
  downloading.

To change a dependency, edit `package.json`, run `npm install`, commit the
updated lockfile and re-run the suite. Then update the `playwright@` version in
the CD job so the two still agree.

## Run

```powershell
# Against the staging app (the default)
npm test

# Against another deployment
$env:BASE_URL = 'https://bp-calc-prod.azurewebsites.net'
npm test

# Watch the browser while it runs
npm run test:headed
```

`BASE_URL` selects the deployment. It defaults to
`https://bp-calc-stg.azurewebsites.net`. A URL scheme is required.

F1 Windows Hosting plans sleep when idle. The first page load can be slow, so
the config allows 90 seconds for navigation and retries a failed test twice.

## Reports

- `test-results/results.xml` — JUnit XML, read by the CD job summary.
- `playwright-report/` — HTML report. Open it with `npm run report`.
- Traces and screenshots are kept only for failed tests.

These folders are generated and are not committed.

## Where CI runs this suite

`.github/workflows/cd-pipeline.yml` runs the job `e2e-staging` after
`deploy-staging` and before `deploy-production`. A failing test stops the
release before anyone is asked to approve production. The job writes its
`BASE_URL` from `vars.AZURE_WEBAPP_STAGING_NAME`, so a renamed app needs no
edit here.
