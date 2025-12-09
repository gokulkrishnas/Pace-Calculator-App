<?php
require __DIR__ . '/../db.php';

/**
 * Convert a PostgreSQL TEXT[] literal like:
 *   {marathon,10k} or {"half marathon",10k}
 * to a plain PHP array of lowercase strings without quotes.
 */
function pgArrayToPhp(?string $pgArray): array {
  if (!$pgArray) return [];
  $s = trim($pgArray);
  if ($s === '{}' || $s === '') return [];
  if ($s[0] === '{' && substr($s, -1) === '}') {
    $s = substr($s, 1, -1); // strip braces
  }
  // quick parse: items are simple (no commas inside) in our use-case
  $parts = array_map('trim', explode(',', $s));
  $out = [];
  foreach ($parts as $p) {
    // remove surrounding quotes if present
    if (strlen($p) >= 2 && $p[0] === '"' && substr($p, -1) === '"') {
      $p = substr($p, 1, -1);
    }
    if ($p !== '') $out[] = strtolower($p);
  }
  return $out;
}

// Fetch published events (Postgres: booleans are true/false)
$sql = "SELECT id, name, venue, city, country_code, event_date, race_categories
        FROM public.events
        WHERE is_deleted = false AND status = 'published'
        ORDER BY event_date ASC, name ASC";
$events = $pdo->query($sql)->fetchAll();

function h($s){ return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function catsToArray($pgArray){
  // Postgres TEXT[] -> PHP array
  $a = pgArrayToPhp($pgArray);
  // normalize order
  $order = ['5k','10k','half','marathon'];
  usort($a, fn($x,$y)=>array_search($x,$order)<=>array_search($y,$order));
  return $a;
}
?>
<!DOCTYPE html>
<html lang="en" data-bs-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Attach GPX to Event</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" rel="stylesheet">
  <link href="/assets/styles.css" rel="stylesheet">

  <style>
    /* body { padding: 24px; }
    .monospace { font-family: ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono","Courier New",monospace; }
    .table thead th { position: sticky; top: 0; background: var(--bs-body-bg); }
    .badge-cat { background:#233; border:1px solid #345; } */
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
          <li class="nav-item">
            <a class="nav-link" href="/my-events.html">Events</a>
          </li>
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

<div class="container-lg">
  <h1 class="h4 mb-3">Attach GPX to Event (store per-km elevation)</h1>

  <!-- Form (event + category + file) -->
  <form id="gpxForm" class="card mb-4" enctype="multipart/form-data" method="post" action="save_gpx.php">
    <div class="card-body">
      <div class="row g-3">
        <div class="col-lg-5">
          <label class="form-label">Event</label>
          <select name="event_id" id="eventSelect" class="form-select" background-color="black;" required>
            <option value="" disabled selected>Choose an event…</option>
            <?php foreach ($events as $ev):
              $cats = catsToArray($ev['race_categories']);
              $dataCats = implode(',', $cats);
            ?>
              <option value="<?= (int)$ev['id'] ?>"
                      data-cats="<?= h($dataCats) ?>">
                <?= h($ev['name']) ?> — <?= h($ev['city']) ?><?= $ev['country_code']?', '.h($ev['country_code']):'' ?> (<?= h($ev['event_date']) ?>)
              </option>
            <?php endforeach; ?>
          </select>
          <div class="form-text">Only published, non-deleted events are listed.</div>
        </div>

        <div class="col-lg-3">
          <label class="form-label">Race Category</label>
          <select name="race_category" id="catSelect" class="form-select" required disabled>
            <option value="" disabled selected>Select event first</option>
          </select>
          <div class="form-text">Populated from the event’s categories.</div>
        </div>

        <div class="col-lg-2">
          <label class="form-label">Split Size (km)</label>
          <input type="number" step="0.1" min="0.1" value="1" id="kmSize" class="form-control">
        </div>

        <div class="col-lg-2">
          <label class="form-label">GPX File</label>
          <input type="file" name="gpx_file" id="gpxFile" class="form-control" accept=".gpx,application/gpx+xml,application/xml,text/xml" required />
        </div>
      </div>

      <div class="mt-3 d-flex gap-2">
        <button type="button" id="parseBtn" class="btn btn-primary">Parse GPX</button>
        <button type="submit" id="saveBtn" class="btn btn-success" disabled>Save to Database</button>
        <a href="/index.html" class="btn btn-outline-light">Back</a>
      </div>
    </div>

    <!-- Hidden fields the server uses -->
    <input type="hidden" name="split_km" id="splitKmHidden">
    <input type="hidden" name="distance_km" id="distanceKmHidden">
    <input type="hidden" name="elev_gain_m" id="elevGainHidden">
    <input type="hidden" name="elev_loss_m" id="elevLossHidden">
    <input type="hidden" name="splits_json" id="splitsJsonHidden">
    <input type="hidden" name="track_name" id="trackNameHidden">
  </form>

  <!-- Summary cards -->
  <div id="summary" class="row g-3 mb-4 d-none">
    <div class="col-md-3"><div class="card"><div class="card-body">
      <div class="text-secondary small">Track Name</div>
      <div class="fw-semibold monospace" id="trkName">—</div>
    </div></div></div>
    <div class="col-md-3"><div class="card"><div class="card-body">
      <div class="text-secondary small">Total Distance</div>
      <div class="fw-semibold monospace" id="totalDist">—</div>
    </div></div></div>
    <div class="col-md-3"><div class="card"><div class="card-body">
      <div class="text-secondary small">Total Elevation Gain</div>
      <div class="fw-semibold monospace" id="totalGain">—</div>
    </div></div></div>
    <div class="col-md-3"><div class="card"><div class="card-body">
      <div class="text-secondary small">Total Time</div>
      <div class="fw-semibold monospace" id="totalTime">—</div>
    </div></div></div>
  </div>

  <!-- Table -->
  <div class="table-responsive d-none" id="tableWrap">
    <table class="table table-striped align-middle">
      <thead>
      <tr>
        <th>#</th>
        <th>KM Range</th>
        <th class="text-end">Dist (km)</th>
        <th class="text-end">Elevation (m)</th>
      </tr>
      </thead>
      <tbody id="splitsBody"></tbody>
    </table>
  </div>

  <div id="alertBox" class="mt-3"></div>
</div>

<script>
// ---- populate categories from selected event ----
const eventSelect = document.getElementById('eventSelect');
const catSelect = document.getElementById('catSelect');
eventSelect.addEventListener('change', () => {
  catSelect.innerHTML = '<option value="" disabled selected>Select category…</option>';
  const cats = (eventSelect.selectedOptions[0]?.dataset.cats || '').split(',').filter(Boolean);
  const labels = { '5k':'5K', '10k':'10K', 'half':'Half Marathon', 'marathon':'Marathon' };
  cats.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = labels[c] || c;
    catSelect.appendChild(opt);
  });
  catSelect.disabled = cats.length === 0;
});

// ---- GPX parser utilities ----
const deg2rad = d => d * Math.PI / 180;
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * Math.sin(dLon/2)**2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function fmtKm(meters){ return (meters/1000).toFixed(3); }
function fmtM(m){ return Math.round(m); }
function fmtDuration(ms){
  if (!isFinite(ms) || ms<=0) return "–";
  const s = Math.round(ms/1000), h = Math.floor(s/3600), m = Math.floor((s%3600)/60), ss = s%60;
  return h>0 ? `${h}:${String(m).padStart(2,'0')}:${String(ss).padStart(2,'0')}` : `${m}:${String(ss).padStart(2,'0')}`;
}
function showAlert(msg,type="danger"){
  document.getElementById('alertBox').innerHTML = `<div class="alert alert-${type}">${msg}</div>`;
}
function clearAlert(){ document.getElementById('alertBox').innerHTML = ""; }

function parseGpx(xmlText){
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText,"application/xml");
  const trkpts = Array.from(xml.getElementsByTagNameNS("*","trkpt"));
  const nameNode = xml.getElementsByTagNameNS("*","name")[0];
  const name = nameNode ? nameNode.textContent.trim() : "GPX Track";
  const points = trkpts.map(pt=>{
    const lat = parseFloat(pt.getAttribute("lat"));
    const lon = parseFloat(pt.getAttribute("lon"));
    const eleNode = pt.getElementsByTagNameNS("*","ele")[0];
    const timeNode = pt.getElementsByTagNameNS("*","time")[0];
    const ele = eleNode ? parseFloat(eleNode.textContent) : NaN;
    const time = timeNode ? new Date(timeNode.textContent.trim()) : null;
    return {lat,lon,ele,time};
  }).filter(p=>isFinite(p.lat)&&isFinite(p.lon));
  return {name, points};
}

function buildSplits(points, kmSize=1.0){
  if (!points || points.length<2) return {splits:[], totals:{}};
  const targetMeters = kmSize*1000;
  let splits=[], accDist=0, accGain=0, accLoss=0, accTimeMs=0, netElev=0;
  let totalDist=0, totalGain=0, totalLoss=0, totalTimeMs=0;
  let splitIndex=0, splitStartKm=0;

  for (let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i];
    const segDist = haversine(a.lat,a.lon,b.lat,b.lon);
    const eleA = isFinite(a.ele)?a.ele:0, eleB = isFinite(b.ele)?b.ele:eleA;
    const dEle = eleB-eleA;
    let dTime=0; if (a.time&&b.time){ dTime=b.time-a.time; if(!isFinite(dTime)||dTime<0) dTime=0; }

    accDist+=segDist; totalDist+=segDist; accTimeMs+=dTime; totalTimeMs+=dTime;
    netElev+=dEle; if(dEle>0){accGain+=dEle; totalGain+=dEle;} if(dEle<0){accLoss+=-dEle; totalLoss+=-dEle;}

    while(accDist>=targetMeters-1e-6){
      const over=accDist-targetMeters;
      const ratio = segDist>0 ? (segDist-over)/segDist : 0;
      const splitDist=targetMeters, splitGain=accGain*ratio, splitLoss=accLoss*ratio;
      const splitNet=netElev*ratio, splitTime=accTimeMs*ratio;

      splits.push({ idx:++splitIndex, fromKm:splitStartKm, toKm:splitStartKm+kmSize,
        distM:splitDist, gainM:splitGain, lossM:splitLoss, netM:splitNet, timeMs:splitTime });

      accDist-=targetMeters; accGain-=splitGain; accLoss-=splitLoss; netElev-=splitNet; accTimeMs-=splitTime;
      splitStartKm+=kmSize;
    }
  }
  if (accDist>1){
    splits.push({ idx:++splitIndex, fromKm:splitStartKm, toKm:splitStartKm+(accDist/1000),
      distM:accDist, gainM:accGain, lossM:accLoss, netM:netElev, timeMs:accTimeMs });
  }
  return {splits, totals:{ totalDist, totalGain, totalLoss, totalTimeMs }};
}

function renderSummary(name, totals){
  document.getElementById('trkName').textContent = name||'GPX Track';
  document.getElementById('totalDist').textContent = `${fmtKm(totals.totalDist)} km`;
  document.getElementById('totalGain').textContent = `${fmtM(totals.totalGain)} m`;
  document.getElementById('totalTime').textContent = totals.totalTimeMs>0? fmtDuration(totals.totalTimeMs) : '–';
  document.getElementById('summary').classList.remove('d-none');
}
function renderTable(splits){
  const tbody=document.getElementById('splitsBody'); tbody.innerHTML='';
  splits.forEach(s=>{
    const tr=document.createElement('tr');
    tr.innerHTML = `
      <td>${s.idx}</td>
      <td>${s.fromKm.toFixed(1)}–${s.toKm.toFixed(1)} km</td>
      <td class="text-end monospace">${(s.distM/1000).toFixed(3)}</td>
      <td class="text-end monospace">${fmtM(s.gainM - s.lossM)}</td>`;
    tbody.appendChild(tr);
  });
  document.getElementById('tableWrap').classList.remove('d-none');
}

// ---- Parse button ----
document.getElementById('parseBtn').addEventListener('click', async ()=>{
  clearAlert();
  if (!eventSelect.value){ showAlert('Choose an event first.'); return; }
  if (!catSelect.value){ showAlert('Choose a race category.'); return; }
  const kmSize = parseFloat(document.getElementById('kmSize').value||"1");
  const fileInput=document.getElementById('gpxFile');
  if (!fileInput.files?.length){ showAlert('Choose a GPX file.'); return; }
  if (!isFinite(kmSize)||kmSize<=0){ showAlert('Split size must be a positive number.'); return; }

  try{
    const text = await fileInput.files[0].text();
    const {name, points} = parseGpx(text);
    if (points.length<2){ showAlert('GPX has too few points.'); return; }

    const {splits, totals} = buildSplits(points, kmSize);
    if (!splits.length){ showAlert('No splits produced.'); return; }

    // Fill hidden fields for the server
    document.getElementById('splitKmHidden').value = kmSize.toFixed(3);
    document.getElementById('distanceKmHidden').value = (totals.totalDist/1000).toFixed(3);
    document.getElementById('elevGainHidden').value = Math.round(totals.totalGain);
    document.getElementById('elevLossHidden').value = Math.round(totals.totalLoss);
    document.getElementById('splitsJsonHidden').value = JSON.stringify(
      splits.map(s=>({
        idx:s.idx,
        start_km:+s.fromKm.toFixed(3),
        end_km:+s.toKm.toFixed(3),
        dist_km:+(s.distM/1000).toFixed(3),
        elevation_m: Math.round(s.gainM - s.lossM),
        elev_gain_m: Math.round(s.gainM),
        elev_loss_m: Math.round(s.lossM)
      }))
    );
    document.getElementById('trackNameHidden').value = name;

    renderSummary(name, totals);
    renderTable(splits);

    document.getElementById('saveBtn').disabled = false;
    showAlert('Parsed successfully. Click "Save to Database" to store.', 'success');
  }catch(e){
    console.error(e);
    showAlert('Failed to parse GPX.');
  }
});
</script>
<script src="/auth.js"></script>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>

</body>
</html>
