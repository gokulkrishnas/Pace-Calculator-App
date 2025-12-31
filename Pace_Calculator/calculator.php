<?php
require __DIR__ . '/db.php';

/* -------- helpers for Postgres TEXT[] and rendering -------- */
function h($s){ return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function fmtDate($d){ return $d ? date('d M Y', strtotime($d)) : ''; }

/* -------- logged-in user via cookie (from Login microservice) -------- */
$user = null;
$firstName = '';
$lastName  = '';
$email     = '';

if (!empty($_COOKIE['eiss_user'])) {
  $raw = $_COOKIE['eiss_user'];

  // auth.js used encodeURIComponent(JSON.stringify(user))
  $json = urldecode($raw);

  $decoded = json_decode($json, true);
  if (is_array($decoded)) {
    $user = $decoded;
    $firstName = $user['first_name'] ?? '';
    $lastName  = $user['last_name'] ?? '';
    $email     = $user['email'] ?? '';
  }
}


/**
 * Convert a PostgreSQL TEXT[] literal like {marathon,10k} or {"half","10k"}
 * into a simple PHP array of lowercase strings.
 */
function pgArrayToPhp(?string $pgArray): array {
  if (!$pgArray) return [];
  $s = trim($pgArray);
  if ($s === '{}' || $s === '') return [];
  if ($s[0] === '{' && substr($s, -1) === '}') {
    $s = substr($s, 1, -1); // strip braces
  }
  $parts = array_map('trim', explode(',', $s));
  $out = [];
  foreach ($parts as $p) {
    if (strlen($p) >= 2 && $p[0] === '"' && substr($p, -1) === '"') {
      $p = substr($p, 1, -1);
    }
    if ($p !== '') $out[] = strtolower($p);
  }
  return $out;
}
function niceCat($c){ return $c==='half'?'Half Marathon':($c==='marathon'?'Marathon':strtoupper($c)); }

/* -------- inputs -------- */
$event_id = isset($_GET['event_id']) ? (int)$_GET['event_id'] : 0;
$cat_qs   = isset($_GET['cat']) ? strtolower(trim($_GET['cat'])) : null; // '5k','10k','half','marathon'
if (!$event_id) {
  http_response_code(400);
  echo "Missing ?event_id";
  exit;
}

/* -------- fetch event (Postgres) -------- */
$ev = $pdo->prepare("
  SELECT id, slug, name, venue, city, country_code, event_date,
         race_categories, weather_summary, avg_temperature_c, conditions
  FROM public.events
  WHERE id = :id AND is_deleted = false
  LIMIT 1
");
$ev->execute([':id'=>$event_id]);
$event = $ev->fetch();
if (!$event) {
  http_response_code(404);
  echo "Event not found.";
  exit;
}

/* -------- available categories from TEXT[] -------- */
$cats_available = pgArrayToPhp($event['race_categories'] ?? null);
$preferredOrder = ['marathon','half','10k','5k'];

/* -------- determine requested category or pick best available -------- */
$cat = null;
if ($cat_qs && in_array($cat_qs, $cats_available, true)) {
  $cat = $cat_qs;
} else {
  foreach ($preferredOrder as $c) {
    if (in_array($c, $cats_available, true)) { $cat = $c; break; }
  }
  if (!$cat && count($cats_available)) $cat = $cats_available[0] ?? null;
}

/* -------- fetch latest active course (prefer by category if present) -------- */
$course = null;
if ($cat !== null) {
  $st = $pdo->prepare("
    SELECT ec.*
    FROM public.event_courses ec
    WHERE ec.event_id = :event_id
      AND ec.status = 'active'
      AND ec.race_category = :cat
    ORDER BY ec.version DESC
    LIMIT 1
  ");
  $st->execute([':event_id'=>$event_id, ':cat'=>$cat]);
  $course = $st->fetch();
}
if (!$course) {
  $st2 = $pdo->prepare("
    SELECT ec.*
    FROM public.event_courses ec
    WHERE ec.event_id = :event_id
      AND ec.status = 'active'
    ORDER BY ec.version DESC
    LIMIT 1
  ");
  $st2->execute([':event_id'=>$event_id]);
  $course = $st2->fetch();
}

/* -------- fetch splits -------- */
$splits = [];
if ($course) {
  $sp = $pdo->prepare("
    SELECT split_index AS idx, start_km, end_km, dist_km,
           elevation_m, elev_gain_m, elev_loss_m
    FROM public.event_course_splits
    WHERE course_id = :course_id
    ORDER BY split_index ASC
  ");
  $sp->execute([':course_id'=>$course['id']]);
  $splits = $sp->fetchAll();
}

/* -------- view data -------- */
$ev_title = $event['name'];
$ev_place = trim(($event['city'] ?: $event['venue']).($event['country_code']? ', '.$event['country_code'] : ''));
$ev_date  = $event['event_date'];
$ev_temp  = is_numeric($event['avg_temperature_c']) ? (float)$event['avg_temperature_c'] : 25.0; // default
$ev_summary = $event['weather_summary'] ?: '';
$ev_cond  = strtolower((string)$event['conditions']); // 'cold','cool','mild','warm','hot' or ''
$cat_label = $cat ? niceCat($cat) : '—';
?>
<!doctype html>
<html lang="en" data-bs-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= h($ev_title) ?> – Pace Computation Engine</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <!-- <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet"> -->
<link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" rel="stylesheet">
<link href="/assets/styles.css" rel="stylesheet">

  <style>
    body{ background:#0e0f13; color:#e7e9ee; }
    .card{ background:#16191f; border:1px solid #232733; }
    .monospace{ font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono","Courier New", monospace; }
    .elevation-indicator.uphill{ color:#ffd166; }
    .elevation-indicator.downhill{ color:#72e1d1; }
    .elevation-indicator.flat{ color:#a6accd; }
    .table thead th{ position:sticky; top:0; background:#0f1218; }
    .badge-cat{ background:#24324a; border:1px solid #38527a; }
    .warn{ background:#241b1b; border:1px solid #6b2a2a; }
    .readonly{ background:#1b1f27; color:#c8cbd4; }
  </style>
</head>
<body>
<header>
  <nav class="navbar navbar-expand-lg navbar-dark border-bottom border-secondary bg-nav-opaque">
    <div class="container">
      <a class="navbar-brand fw-bold d-flex align-items-center" href="/index.html">
        <i class="bi bi-runner me-2" aria-hidden="true"></i>
        <span><span class="text-brand">EISS</span> Pace Calculator</span>
      </a>

      <button class="navbar-toggler" type="button"
              data-bs-toggle="collapse"
              data-bs-target="#navMain"
              aria-controls="navMain"
              aria-expanded="false"
              aria-label="Toggle navigation">
        <span class="navbar-toggler-icon"></span>
      </button>

      <div class="collapse navbar-collapse" id="navMain">
        <ul class="navbar-nav me-auto mb-2 mb-lg-0">
          <li class="nav-item">
            <a class="nav-link" href="/index.html">Home</a>
          </li>
          <!-- <li class="nav-item">
            <a class="nav-link" href="/my-events.html">Events</a>
          </li> -->
          <li class="nav-item">
            <a class="nav-link" href="/profile.html">Profile</a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/training.html">Training</a>
          </li>
        </ul>

        <!-- auth.js will rewrite this -->
        <div class="d-flex gap-2">
          <a class="btn btn-outline-light" href="/login.html">Login</a>
          <a class="btn btn-brand" href="/signup.html">Sign Up</a>
        </div>

      </div>
    </div>
  </nav>
</header>

<div class="container-lg py-4">
  <header class="mb-3">
    <div class="d-flex flex-wrap align-items-end justify-content-between gap-2">
      <div>
        <h1 class="h4 mb-1">🏃‍♂️ <?= h($ev_title) ?> — Pace Computation Enginer</h1>
        <div class="text-secondary small">
          <?= h($ev_place) ?> • <?= h($ev_date) ?>
        </div>
      </div>
      <?php if ($cats_available): ?>
      <div class="d-flex align-items-center gap-2">
        <label class="form-label m-0">Target Category:</label>
        <select id="catPicker" class="form-select form-select-sm" style="min-width:180px">
          <?php
            $labelMap = ['5k'=>'5K','10k'=>'10K','half'=>'Half Marathon','marathon'=>'Marathon'];
            foreach ($cats_available as $c):
              $sel = ($c === $cat) ? 'selected' : '';
              $lab = $labelMap[$c] ?? strtoupper($c);
          ?>
            <option value="<?= h($c) ?>" <?= $sel ?>><?= h($lab) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <?php endif; ?>
    </div>
  </header>

  <?php if (!$course || !$splits): ?>
    <div class="alert alert-warning">
      We couldn’t find GPX splits for this event<?= $cat ? " (".h($cat_label).")" : "" ?> yet.
      Please upload a course in <code>gpx_upload.php</code>.
    </div>
  <?php endif; ?>

  <div class="row g-3">
    <!-- Profile / Runner inputs -->
    <div class="col-lg-4">
      <div class="card">
        <div class="card-body">
          <h2 class="h6 mb-3">Runner Information</h2>

          <!-- Profile; auto-filled from eiss_user cookie if logged in -->
          <div class="mb-2">
            <label class="form-label">First name</label>
            <input
              class="form-control"
              id="firstName"
              value="<?= h($firstName) ?>"
              placeholder="First name">
          </div>

          <div class="mb-2">
            <label class="form-label">Last name</label>
            <input
              class="form-control"
              id="lastName"
              value="<?= h($lastName) ?>"
              placeholder="Last name">
          </div>

          <div class="mb-3">
            <label class="form-label">Email</label>
            <input
              class="form-control"
              id="email"
              value="<?= h($email) ?>"
              placeholder="Email address">
          </div>


          <hr class="my-3">
          <h3 class="h6">Previous Race</h3>
          <div class="mb-2">
            <label class="form-label">Previous Event Name</label>
            <input class="form-control" id="prevEvent" placeholder="e.g., Mumbai Half 2025">
          </div>

          <div class="mb-2">
            <label class="form-label">Previous Category</label>
            <select id="previousCategory" class="form-select">
              <option value="5">5K</option>
              <option value="10">10K</option>
              <option value="21">21K (Half Marathon)</option>
              <option value="42">42K (Full Marathon)</option>
            </select>
          </div>

          <div class="mb-3">
            <label class="form-label">Previous Race Time (HH:MM:SS)</label>
            <div class="d-flex gap-2">
              <input type="number" id="hours" class="form-control" placeholder="HH" min="0" max="23" value="0">
              <input type="number" id="minutes" class="form-control" placeholder="MM" min="0" max="59" value="0">
              <input type="number" id="seconds" class="form-control" placeholder="SS" min="0" max="59" value="0">
            </div>
          </div>

          <h3 class="h6 mt-3">Event Weather</h3>
          <div class="mb-2">
            <label class="form-label">Temperature (°C)</label>
            <input class="form-control readonly" id="temperature" value="<?= h($ev_temp) ?>" readonly>
            <div class="form-text">Optimal range: 7–13°C</div>
          </div>
          <div class="mb-3">
            <label class="form-label">Weather Summary</label>
            <input class="form-control readonly" id="weatherSummary" value="<?= h($ev_summary ?: $event['conditions']) ?>" readonly>
          </div>

          <div class="small mt-2 text-secondary">
            <p class="mb-1"><strong>Temperature:</strong> ~0.2% slower per °C above 15 (small penalty if too cold).</p>
            <p class="mb-1"><strong>Weather summary:</strong> slight additional penalty based on <em>hot/warm/cold</em> cues.</p>
            <p class="mb-0"><strong>Elevation:</strong> +6 s per 10 m up; −55% credit on down.</p>
          </div>

          <div class="d-grid mt-3">
            <button class="btn btn-primary" id="calcBtn">Calculate Race Plan</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Results -->
    <div class="col-lg-8">
      <div id="weatherWarning"></div>

      <div class="card mb-3">
        <div class="card-body">
          <h2 class="h6 mb-3">Race Prediction Summary</h2>
          <div class="row text-center">
            <div class="col-6 col-md-2 mb-2">
              <div class="text-secondary small">Total Distance</div>
              <div class="fw-bold monospace" id="totDist">—</div>
            </div>
            <div class="col-6 col-md-2 mb-2">
              <div class="text-secondary small">Predicted Time</div>
              <div class="fw-bold monospace" id="predictedTime">--:--:--</div>
            </div>
            <div class="col-6 col-md-2 mb-2">
              <div class="text-secondary small">Average Pace</div>
              <div class="fw-bold monospace" id="avgPace">--:--/km</div>
            </div>
            <div class="col-6 col-md-3 mb-2">
              <div class="text-secondary small">Weather Impact</div>
              <div class="fw-bold monospace" id="weatherImpact">--</div>
            </div>
            <div class="col-6 col-md-3 mb-2">
              <div class="text-secondary small">Total Elevation</div>
              <div class="fw-bold monospace" id="totalElevation">--</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-body">
          <div class="table-responsive" style="max-height:65vh;overflow:auto;">
            <table class="table table-sm table-hover align-middle" id="paceTable">
              <thead>
                <tr>
                  <th>KM</th>
                  <th>Range</th>
                  <th class="text-end">Distance (km)</th>
                  <th class="text-end">Elevation (m)</th>
                  <th>Type</th>
                  <th class="text-end">Target Pace (min/km)</th>
                  <th class="text-end">Split Time</th>
                  <th class="text-end">Cumulative</th>
                </tr>
              </thead>
              <tbody id="paceTableBody"></tbody>
            </table>
          </div>
          <div class="mt-3 d-flex justify-content-end gap-2 flex-wrap">
            <button class="btn btn-outline-light" id="downloadBtn" disabled>📥 Download CSV</button>
            <button class="btn btn-outline-info" id="downloadPdfBtn" disabled>📄 Download PDF</button>
            <button class="btn btn-outline-warning" id="emailPdfBtn" disabled>✉️ Email PDF</button>
          </div>

        </div>
      </div>
    </div>
  </div>
</div>

<script>



// ===== PDF Converter endpoint (same server) =====
const PDF_CONVERTER_ENDPOINT = '/PDF_converter/api/pace-payload';

async function sendPayloadToPdfConverter(payload){
  try {
    const res = await fetch(PDF_CONVERTER_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    // If converter returns non-JSON or fails, don't break calculator
    const data = await res.json().catch(() => null);

    if (!res.ok || !data || !data.success) {
      console.warn('PDF_converter payload save failed:', data || res.status);
      return null;
    }

    console.log('✅ PDF_converter payload saved:', data);
    return data; // {success:true, id, file}
  } catch (err) {
    console.warn('PDF_converter not reachable:', err);
    return null;
  }
}

// ---------- Category picker -> reload ----------
document.getElementById('catPicker')?.addEventListener('change', (e)=>{
  const sel = e.target.value;
  const params = new URLSearchParams(window.location.search);
  params.set('event_id', <?= json_encode($event_id) ?>);
  params.set('cat', sel);
  window.location.search = params.toString();
});

// ---------- Data from PHP ----------
const eventTitle = <?= json_encode($ev_title) ?>;
const eventSplits = <?= json_encode($splits ?: []) ?>; // [{idx,start_km,end_km,dist_km,elevation_m,...}]
const currentUser = <?= json_encode($user ?? null) ?>;
const eventId     = <?= (int)$event_id ?>;
const raceCategory = <?= json_encode($cat) ?>;  // '5k','10k','half','marathon' or null
const courseDistance = eventSplits.length ? eventSplits.reduce((s,r)=>s+Number(r.dist_km||0),0) : 0;
document.getElementById('totDist').textContent = courseDistance ? courseDistance.toFixed(3)+" km" : "—";

const T_event = <?= json_encode($ev_temp) ?>;
const weatherSummary = <?= json_encode($ev_summary) ?>;
const conditionsEnum = <?= json_encode($ev_cond) ?>; // 'cold','cool','mild','warm','hot'

// ---------- Helpers ----------
function fmtTime(sec){
  const h=Math.floor(sec/3600), m=Math.floor((sec%3600)/60), s=Math.round(sec%60);
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}
function fmtPace(secPerKm){
  const m=Math.floor(secPerKm/60), s=Math.round(secPerKm%60);
  return `${m}:${String(s).padStart(2,'0')}`;
}
function displayWeatherWarning(T, summary){
  const el = document.getElementById('weatherWarning');
  let notes=[];
  if (T>25) notes.push(`🌡️ High temperature (${T}°C): expect noticeable slowing; hydrate & adjust.`);
  else if (T<5) notes.push(`❄️ Cold (${T}°C): warm up & layer properly.`);
  if (summary && /storm|heat|hot|very hot|extreme/i.test(summary)) {
    notes.push(`⚠️ Conditions: ${summary}`);
  }
  el.innerHTML = notes.length ? `<div class="alert warn">${notes.map(n=>`<div>${n}</div>`).join('')}</div>` : '';
}

// ---------- Model ----------
function predictMarathonTime(prevKm, prevSec){
  const target=42.195, r=1.06;
  let t = prevSec * Math.pow(target/prevKm, r);
  let fat=1.0;
  if (prevKm<=10) fat=1.08; else if (prevKm===21) fat=1.03;
  return t*fat;
}
function tempAdj(T){
  const opt=10, thr=15;
  if (T<=thr) { return T<opt ? 1+(opt-T)*0.001 : 1.0; }
  return 1 + (T-thr)*0.002;
}
// small extra factor from weather summary / conditions enum
function summaryAdj(summary, condEnum){
  // conservative, small multipliers:
  // hot +2%, warm +1%, cold +0.5%, cool/mild +0%
  const c = (condEnum||'').toLowerCase();
  if (c==='hot') return 1.02;
  if (c==='warm') return 1.01;
  if (c==='cold') return 1.005;
  if (c==='mild' || c==='cool') return 1.0;

  // fallback via text summary
  const s = (summary||'').toLowerCase();
  if (/very hot|scorch|heat/.test(s)) return 1.02;
  if (/hot|sunny/.test(s)) return 1.01;
  if (/freez|very cold/.test(s)) return 1.01;
  if (/rain|showers|humid/.test(s)) return 1.005; // tiny penalty
  return 1.0;
}
// elevation adjustment per segment
function elevAdjSec(elev, distKm){
  // +6 sec per 10 m up; downhill credit 55% of uphill penalty
  if (elev>0) return (elev/10)*6*distKm;
  return (elev/10)*6*0.55*distKm; // negative number
}

let lastPdfPayload = null;

document.getElementById('calcBtn').addEventListener('click', ()=>{
  if (!eventSplits.length){
    alert('No splits found for this event. Please upload a GPX course first.');
    return;
  }
  const prevKm = parseFloat(document.getElementById('previousCategory').value);
  const h = parseInt(document.getElementById('hours').value||'0');
  const m = parseInt(document.getElementById('minutes').value||'0');
  const s = parseInt(document.getElementById('seconds').value||'0');

  if ((h+m+s)===0){ alert('Please enter a previous race time.'); return; }

  let baseSec = h*3600 + m*60 + s;
  let pred = predictMarathonTime(prevKm, baseSec);

  // weather adjustments (temperature * summary/conditions)
  const tAdj = tempAdj(T_event);
  const sAdj = summaryAdj(weatherSummary, conditionsEnum);
  pred *= tAdj;
  pred *= sAdj;

  const basePace = pred / courseDistance; // sec/km after weather adjustments

  displayWeatherWarning(T_event, weatherSummary);

  let cumul = 0, posElev=0, negElev=0;
  const tbody = document.getElementById('paceTableBody');
  tbody.innerHTML = '';
  const pdfRows = [];
  eventSplits.forEach((seg)=>{
    const dist = Number(seg.dist_km);
    const elev = Number(seg.elevation_m); // net
    const elevDelta = elevAdjSec(elev, dist);
    const baseSeg = basePace * dist;
    const segTime = baseSeg + elevDelta; // sec

    cumul += segTime;
    pdfRows.push({
    km: seg.idx,
    range: `${Number(seg.start_km).toFixed(1)}–${Number(seg.end_km).toFixed(1)} km`,
    distance_km: dist.toFixed(3),
    elevation_m: `${elev>0?'+':''}${elev}`,
    type: (elev>2 ? 'Uphill' : (elev<-2 ? 'Downhill' : 'Flat')),
    target_pace: `${fmtPace(segTime/dist)}/km`,
    split_time: fmtTime(segTime),
    cumulative_time: fmtTime(cumul)
  });

    if (elev>0) posElev += elev; else negElev += elev;

    let badge='<span class="elevation-indicator flat">→ Flat</span>';
    if (elev>2) badge='<span class="elevation-indicator uphill">↑ Uphill</span>';
    else if (elev<-2) badge='<span class="elevation-indicator downhill">↓ Downhill</span>';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${seg.idx}</td>
      <td>${Number(seg.start_km).toFixed(1)}–${Number(seg.end_km).toFixed(1)} km</td>
      <td class="text-end monospace">${dist.toFixed(3)}</td>
      <td class="text-end monospace">${elev>0?'+':''}${elev}</td>
      <td>${badge}</td>
      <td class="text-end monospace">${fmtPace(segTime/dist)}</td>
      <td class="text-end monospace">${fmtTime(segTime)}</td>
      <td class="text-end monospace">${fmtTime(cumul)}</td>
    `;
    tbody.appendChild(tr);
  });

  // summary
  const weatherFactor = tAdj * sAdj;
  const weatherPct = ((weatherFactor-1)*100).toFixed(1);
  const sign = weatherPct>0?'+':'';
  document.getElementById('predictedTime').textContent = fmtTime(cumul);
  document.getElementById('avgPace').textContent = fmtPace(cumul / courseDistance);
  document.getElementById('weatherImpact').textContent = `${sign}${weatherPct}%`;
  document.getElementById('totalElevation').textContent =
      `${posElev>0?'+':''}${Math.round(posElev)}m / ${Math.round(negElev)}m`;
  
  const pdfBtn = document.getElementById('downloadPdfBtn');
const emailBtn = document.getElementById('emailPdfBtn');

pdfBtn.disabled = false;
emailBtn.disabled = false;

pdfBtn.onclick = async () => {
  if (!lastPdfPayload) return;

  const res = await fetch('generate_pace_pdf.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(lastPdfPayload)
  });

  if (!res.ok) { alert('PDF generation failed'); return; }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `${eventTitle.replace(/\s+/g,'_').toLowerCase()}_pace_plan.pdf`;
  document.body.appendChild(a);
  a.click();
  URL.revokeObjectURL(url);
  a.remove();
};

emailBtn.onclick = async () => {
  if (!lastPdfPayload) return;

  const toEmail = (document.getElementById('email').value || '').trim();
  if (!toEmail) { alert('Email is empty'); return; }

  const res = await fetch('email_pace_pdf.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...lastPdfPayload, email_to: toEmail })
  });

  const data = await res.json();
  if (!data.success) {
    alert('Email failed: ' + (data.message || 'Unknown error'));
    return;
  }

  alert('✅ PDF emailed successfully!');
};

  lastPdfPayload = {
  event: {
    title: eventTitle,
    place: <?= json_encode($ev_place) ?>,
    date: <?= json_encode($ev_date) ?>,
    category: raceCategory,
    temperature_c: T_event,
    weather_summary: weatherSummary || conditionsEnum || ''
  },
  runner: {
    first_name: document.getElementById('firstName').value || '',
    last_name: document.getElementById('lastName').value || '',
    email: document.getElementById('email').value || ''
  },
  summary: {
    total_distance_km: courseDistance.toFixed(3),
    predicted_time: fmtTime(cumul),
    avg_pace: `${fmtPace(cumul / courseDistance)}/km`,
    weather_impact_pct: `${sign}${weatherPct}%`,
    total_elevation: `${posElev>0?'+':''}${Math.round(posElev)}m / ${Math.round(negElev)}m`
  },
  rows: pdfRows
};

// Fire-and-forget: save JSON in PDF_converter (doesn't affect existing flow)
sendPayloadToPdfConverter(lastPdfPayload);



    // ----- SAVE SUMMARY TO BACKEND (pace_calculations) -----
  const summaryPayload = {
    user_id:    currentUser ? currentUser.id : null,
    user_email: currentUser ? currentUser.email : null,
    event_id:   eventId,
    race_category: raceCategory,

    prev_event_name: document.getElementById('prevEvent').value || null,
    prev_distance_km: prevKm,
    prev_time_seconds: baseSec,

    predicted_total_seconds: Math.round(cumul),
    predicted_total_time: fmtTime(cumul),

    avg_pace_seconds_per_km: (cumul / courseDistance),
    avg_pace_str: fmtPace(cumul / courseDistance),
    distance_km: courseDistance,

    temperature_c: T_event,
    weather_summary: weatherSummary || conditionsEnum || '',
    weather_factor: weatherFactor,

    total_elev_up_m: Math.round(posElev),
    total_elev_down_m: Math.round(negElev)
  };

  fetch('save_pace_run.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(summaryPayload)
  })
  .then(res => res.json())
  .then(data => {
    if (!data.success) {
      console.warn('Failed to save pace run:', data.message || data);
    } else {
      console.log('Pace run saved, id =', data.id);
    }
  })
  .catch(err => {
    console.error('Error saving pace run:', err);
  });


  // enable CSV
  const dl = document.getElementById('downloadBtn');
  dl.disabled = false;
  dl.onclick = ()=>{
    let csv = `${eventTitle} Pace Plan\n`;
    csv += `Predicted Time,${fmtTime(cumul)}\nAverage Pace,${fmtPace(cumul/courseDistance)}\n`;
    csv += `Distance,${courseDistance.toFixed(3)} km\n`;
    csv += `Temperature,${T_event} °C\nWeather Summary,${weatherSummary||conditionsEnum||''}\n\n`;
    csv += 'KM,Range,Distance (km),Elevation (m),Type,Target Pace (min/km),Split Time,Cumulative Time\n';
    document.querySelectorAll('#paceTableBody tr').forEach(row=>{
      const c = row.querySelectorAll('td');
      const type = c[4].textContent.trim();
      csv += `${c[0].textContent},${c[1].textContent},${c[2].textContent},${c[3].textContent},${type},${c[5].textContent},${c[6].textContent},${c[7].textContent}\n`;
    });
    const blob = new Blob([csv], {type:'text/csv'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href=url; a.download=`${eventTitle.replace(/\s+/g,'_').toLowerCase()}_pace_plan.csv`;
    document.body.appendChild(a); a.click(); URL.revokeObjectURL(url); a.remove();
  };
});
</script>
<script src="/auth.js"></script>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>

</body>
</html>
