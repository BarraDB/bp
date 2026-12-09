// Load test for the BP Category Calculator. Tool: k6
import http from 'k6/http';
import { check, fail, sleep } from 'k6';

const BASE_URL = (__ENV.BASE_URL || 'https://bp-calc-stg.azurewebsites.net').replace(/\/+$/, '');
const EXPECTED_HEADING = 'BP Category Calculator';

const CASES = [
  { systolic: 120, diastolic: 80, category: 'Ideal Blood Pressure', map: '93.3 mmHg' },
  { systolic: 130, diastolic: 85, category: 'Pre-High Blood Pressure', map: '100 mmHg' },
  { systolic: 140, diastolic: 70, category: 'High Blood Pressure', map: '93.3 mmHg' },
  { systolic: 110, diastolic: 95, category: 'High Blood Pressure', map: '100 mmHg' },
];

// I only have 60 CPU minutes per day,
// small on purpose: one minute steady at 2 virtual users, then
// 30 seconds at 5. 
const STAGES = [
  { duration: '10s', target: 2 }, // ramp up
  { duration: '60s', target: 2 }, // steady state
  { duration: '10s', target: 5 }, // step up
  { duration: '30s', target: 5 }, // peak hold
  { duration: '10s', target: 0 }, // ramp down
];

export const options = {
  stages: STAGES,
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  thresholds: {
    // Latency budget
    'http_req_duration{kind:get}': ['p(95)<1500', 'p(99)<3000'],
    'http_req_duration{kind:post}': ['p(95)<1500', 'p(99)<3000'],
    // Fewer than 1% of requests may fail (HTTP 400+ or a transport error).
    http_req_failed: ['rate<0.01'],
    // At least 99.5% of the correctness checks below must pass.
    checks: ['rate>0.995'],
  },
};

function extractToken(html) {
  const re = /<input name="__RequestVerificationToken" type="hidden" value="([^"]+)"/;
  const m = re.exec(html || '');
  return m ? m[1] : null;
}

// Stop early with a clear message if staging is down or changed shape.
export function setup() {
  const res = http.get(BASE_URL + '/', { tags: { kind: 'setup', name: 'probe' } });
  if (res.status !== 200) {
    fail('Probe failed: GET ' + BASE_URL + '/ returned HTTP ' + res.status + '. Aborting load test.');
  }
  if (extractToken(res.body) === null) {
    fail('Probe failed: no __RequestVerificationToken in ' + BASE_URL + '/. The form may have changed.');
  }
  return { base: BASE_URL };
}

// One iteration = open the form, then submit one random reading from CASES.
export default function () {
  const page = http.get(BASE_URL + '/', {
    headers: { 'User-Agent': 'k6-load-test' },
    tags: { kind: 'get', name: 'form' },
  });
  const token = extractToken(page.body);

  const formOk = check(page, {
    'GET / returns 200': (r) => r.status === 200,
    'GET / shows the calculator': (r) => String(r.body).includes(EXPECTED_HEADING),
    'GET / carries the anti-forgery token': () => token !== null,
  });
  if (!formOk || token === null) {
    return; 
  }

  const c = CASES[Math.floor(Math.random() * CASES.length)];
  const form = 'BP.Systolic=' + c.systolic + '&BP.Diastolic=' + c.diastolic +
    '&__RequestVerificationToken=' + encodeURIComponent(token);
  const res = http.post(BASE_URL + '/', form, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'k6-load-test',
      Origin: BASE_URL,
      Referer: BASE_URL + '/',
    },
    tags: { kind: 'post', name: 'calculate' },
  });

  // check status code.
  check(res, {
    'POST / returns 200': (r) => r.status === 200,
    ['POST ' + c.systolic + '/' + c.diastolic + ' shows ' + c.category]: (r) =>
      String(r.body).includes(c.category),
    ['POST ' + c.systolic + '/' + c.diastolic + ' shows MAP ' + c.map]: (r) =>
      String(r.body).includes(c.map),
  });

  sleep(1); 
}

// export a summary to github actions.
export function handleSummary(data) {
  const m = data.metrics || {};
  const num = (metric, key) => {
    const box = m[metric] && m[metric].values ? m[metric].values : {};
    return typeof box[key] === 'number' ? box[key] : undefined;
  };
  const f = (v, dp) => (v === undefined ? 'n/a' : v.toFixed(dp));

  const iterations = num('iterations', 'count');
  const failedRate = num('http_req_failed', 'rate');
  const checksRate = num('checks', 'rate');

  const lines = [];
  lines.push('## Load test on staging');
  lines.push('');
  lines.push('- Target: ' + BASE_URL);
  lines.push('- Profile: ' + STAGES.map((st) => st.duration + ' to ' + st.target + ' VUs').join(', ') +
    ' (one iteration = one GET + one POST + 1 s think time)');
  lines.push('- Iterations: ' + (iterations === undefined ? 'n/a' : iterations) +
    ', requests: ' + (num('http_reqs', 'count') === undefined ? 'n/a' : num('http_reqs', 'count')));
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('| --- | --- |');
  lines.push('| Requests per second | ' + f(num('http_reqs', 'rate'), 2) + ' |');
  lines.push('| Failed request rate | ' + (failedRate === undefined ? 'n/a' : (failedRate * 100).toFixed(2) + '%') + ' |');
  lines.push('| Check pass rate | ' + (checksRate === undefined ? 'n/a' : (checksRate * 100).toFixed(2) + '%') + ' |');
  lines.push('| GET  latency p95 / p99 / max (ms) | ' +
    f(num('http_req_duration{kind:get}', 'p(95)'), 0) + ' / ' +
    f(num('http_req_duration{kind:get}', 'p(99)'), 0) + ' / ' +
    f(num('http_req_duration{kind:get}', 'max'), 0) + ' |');
  lines.push('| POST latency p95 / p99 / max (ms) | ' +
    f(num('http_req_duration{kind:post}', 'p(95)'), 0) + ' / ' +
    f(num('http_req_duration{kind:post}', 'p(99)'), 0) + ' / ' +
    f(num('http_req_duration{kind:post}', 'max'), 0) + ' |');
  lines.push('');

  const rows = [];
  // Sort so repeated runs produce a comparable table.
  Object.keys(m).sort().forEach((name) => {
    const t = m[name].thresholds;
    if (!t) {
      return;
    }
    Object.keys(t).forEach((expr) => {
      const v = t[expr];
      const passed = typeof v === 'boolean' ? v : !!(v && v.ok);
      rows.push('| ' + name + ' | ' + expr + ' | ' + (passed ? 'PASS' : 'FAIL') + ' |');
    });
  });
  if (rows.length > 0) {
    lines.push('| Threshold | Limit | Result |');
    lines.push('| --- | --- | --- |');
    rows.forEach((r) => lines.push(r));
    lines.push('');
  }

  const checks = (data.root_group && data.root_group.checks) || [];
  if (checks.length > 0) {
    lines.push('| Check | Passed | Failed |');
    lines.push('| --- | --- | --- |');
    checks.forEach((c) => {
      lines.push('| ' + c.name + ' | ' + c.passes + ' | ' + c.fails + ' |');
    });
    lines.push('');
  }

  const md = lines.join('\n') + '\n';
  return {
    stdout: '\nLoad test summary written to k6-summary.md\n',
    'k6-summary.md': md,
    'k6-summary.json': JSON.stringify(data),
  };
}
