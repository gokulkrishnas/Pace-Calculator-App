<?php
// Pace_Calculator/generate_pace_pdf.php
require __DIR__ . '/vendor/autoload.php';

use Dompdf\Dompdf;

header('Content-Type: application/pdf');

$raw = file_get_contents("php://input");
$data = json_decode($raw, true);

if (!is_array($data) || empty($data['rows'])) {
  http_response_code(400);
  echo "Invalid payload";
  exit;
}

function h($s){ return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

$event = $data['event'] ?? [];
$runner = $data['runner'] ?? [];
$summary = $data['summary'] ?? [];
$rows = $data['rows'] ?? [];

$generatedAt = date('d M Y, H:i');

$html = '
<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: DejaVu Sans, Arial, sans-serif; color:#111; }
    .wrap { padding: 18px; }
    .title { font-size: 20px; font-weight: 700; margin-bottom: 2px; }
    .sub { color:#444; font-size: 12px; margin-bottom: 14px; }
    .card { border:1px solid #ddd; border-radius:10px; padding:12px; margin-bottom:12px; }
    .grid { width:100%; border-collapse:collapse; }
    .grid td { padding:6px 8px; font-size: 12px; vertical-align: top; }
    .badge { display:inline-block; padding:2px 8px; border-radius:12px; background:#eef2ff; font-size: 11px; }
    table.tbl { width:100%; border-collapse:collapse; margin-top: 10px; }
    table.tbl th { background:#0f172a; color:#fff; font-size: 11px; padding:8px; text-align:left; }
    table.tbl td { border-bottom:1px solid #e5e7eb; font-size: 11px; padding:7px; }
    .right { text-align:right; }
    .muted { color:#555; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="title">'.h($event['title'] ?? 'Pace Plan').'</div>
    <div class="sub">
      '.h($event['place'] ?? '').' • '.h($event['date'] ?? '').'
      &nbsp; <span class="badge">'.h($event['category'] ?? '').'</span>
      <br><span class="muted">Generated: '.h($generatedAt).'</span>
    </div>

    <div class="card">
      <table class="grid">
        <tr>
          <td><strong>Runner</strong><br>'.h(($runner['first_name'] ?? '').' '.($runner['last_name'] ?? '')).'</td>
          <td><strong>Email</strong><br>'.h($runner['email'] ?? '').'</td>
          <td><strong>Weather</strong><br>'.h(($event['temperature_c'] ?? '').'°C • '.($event['weather_summary'] ?? '')).'</td>
        </tr>
      </table>
    </div>

    <div class="card">
      <table class="grid">
        <tr>
          <td><strong>Total Distance</strong><br>'.h($summary['total_distance_km'] ?? '').' km</td>
          <td><strong>Predicted Time</strong><br>'.h($summary['predicted_time'] ?? '').'</td>
          <td><strong>Average Pace</strong><br>'.h($summary['avg_pace'] ?? '').'</td>
          <td><strong>Weather Impact</strong><br>'.h($summary['weather_impact_pct'] ?? '').'</td>
          <td><strong>Total Elevation</strong><br>'.h($summary['total_elevation'] ?? '').'</td>
        </tr>
      </table>
    </div>

    <table class="tbl">
      <thead>
        <tr>
          <th>KM</th>
          <th>Range</th>
          <th class="right">Distance</th>
          <th class="right">Elevation</th>
          <th>Type</th>
          <th class="right">Target Pace</th>
          <th class="right">Split</th>
          <th class="right">Cumulative</th>
        </tr>
      </thead>
      <tbody>
';

foreach ($rows as $r) {
  $html .= '<tr>
    <td>'.h($r['km'] ?? '').'</td>
    <td>'.h($r['range'] ?? '').'</td>
    <td class="right">'.h($r['distance_km'] ?? '').'</td>
    <td class="right">'.h($r['elevation_m'] ?? '').'</td>
    <td>'.h($r['type'] ?? '').'</td>
    <td class="right">'.h($r['target_pace'] ?? '').'</td>
    <td class="right">'.h($r['split_time'] ?? '').'</td>
    <td class="right">'.h($r['cumulative_time'] ?? '').'</td>
  </tr>';
}

$html .= '
      </tbody>
    </table>
  </div>
</body>
</html>';

$dompdf = new Dompdf(['isRemoteEnabled' => true]);
$dompdf->loadHtml($html);
$dompdf->setPaper('A4', 'portrait');
$dompdf->render();

echo $dompdf->output();
