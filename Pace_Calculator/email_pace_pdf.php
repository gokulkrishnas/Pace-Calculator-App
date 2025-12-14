<?php
// Pace_Calculator/email_pace_pdf.php
require __DIR__ . '/vendor/autoload.php';

use Dompdf\Dompdf;
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

header('Content-Type: application/json');

$raw = file_get_contents("php://input");
$data = json_decode($raw, true);

if (!is_array($data) || empty($data['rows']) || empty($data['email_to'])) {
  http_response_code(400);
  echo json_encode(['success'=>false,'message'=>'Invalid payload']);
  exit;
}

function h($s){ return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

$emailTo = trim($data['email_to']);
$event = $data['event'] ?? [];
$runner = $data['runner'] ?? [];
$summary = $data['summary'] ?? [];
$rows = $data['rows'] ?? [];

$generatedAt = date('d M Y, H:i');

$html = '<h2 style="margin:0">'.h($event['title'] ?? 'Pace Plan').'</h2>
<p style="margin:4px 0;color:#444">'.h(($event['place'] ?? '')).' • '.h(($event['date'] ?? '')).'<br>
Generated: '.h($generatedAt).'</p>
<hr>';

$html .= '<p><b>Runner:</b> '.h(($runner['first_name'] ?? '').' '.($runner['last_name'] ?? '')).'<br>
<b>Email:</b> '.h($runner['email'] ?? '').'<br>
<b>Weather:</b> '.h(($event['temperature_c'] ?? '').'°C • '.($event['weather_summary'] ?? '')).'</p>';

$html .= '<p><b>Predicted Time:</b> '.h($summary['predicted_time'] ?? '').'<br>
<b>Avg Pace:</b> '.h($summary['avg_pace'] ?? '').'</p>';

$html .= '<table width="100%" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-size:11px">
<thead>
<tr style="background:#0f172a;color:#fff">
  <th align="left">KM</th><th align="left">Range</th>
  <th align="right">Distance</th><th align="right">Elevation</th>
  <th align="left">Type</th>
  <th align="right">Target Pace</th><th align="right">Split</th><th align="right">Cumulative</th>
</tr>
</thead><tbody>';

foreach ($rows as $r) {
  $html .= '<tr style="border-bottom:1px solid #e5e7eb">
    <td>'.h($r['km'] ?? '').'</td>
    <td>'.h($r['range'] ?? '').'</td>
    <td align="right">'.h($r['distance_km'] ?? '').'</td>
    <td align="right">'.h($r['elevation_m'] ?? '').'</td>
    <td>'.h($r['type'] ?? '').'</td>
    <td align="right">'.h($r['target_pace'] ?? '').'</td>
    <td align="right">'.h($r['split_time'] ?? '').'</td>
    <td align="right">'.h($r['cumulative_time'] ?? '').'</td>
  </tr>';
}

$html .= '</tbody></table>';

$dompdf = new Dompdf();
$dompdf->loadHtml($html);
$dompdf->setPaper('A4', 'portrait');
$dompdf->render();
$pdfBytes = $dompdf->output();

// ---- SMTP (you will provide gmail app password) ----
$SMTP_HOST = getenv('SMTP_HOST') ?: 'smtp.gmail.com';
$SMTP_PORT = (int)(getenv('SMTP_PORT') ?: 587);
$SMTP_USER = getenv('SMTP_USER') ?: 'calculatorpace@gmail.com';
$SMTP_PASS = getenv('SMTP_PASS') ?: 'ihnulyuotmgvoncy';
$SMTP_FROM = getenv('SMTP_FROM') ?: $SMTP_USER;

if (!$SMTP_USER || !$SMTP_PASS) {
  echo json_encode(['success'=>false,'message'=>'SMTP creds missing (SMTP_USER/SMTP_PASS)']);
  exit;
}

try {
  $mail = new PHPMailer(true);
  $mail->isSMTP();
  $mail->Host = $SMTP_HOST;
  $mail->SMTPAuth = true;
  $mail->Username = $SMTP_USER;
  $mail->Password = $SMTP_PASS;
  $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
  $mail->Port = $SMTP_PORT;

  $mail->setFrom($SMTP_FROM, 'Pace Calculator');
  $mail->addAddress($emailTo);

  $subject = 'Your Pace Plan PDF - ' . ($event['title'] ?? 'EISS');
  $mail->Subject = $subject;
  $mail->Body = "Hi,\n\nAttached is your pace plan PDF.\n\nThanks,\n Pace Calculator";
  $mail->addStringAttachment($pdfBytes, 'pace_plan.pdf', 'base64', 'application/pdf');

  $mail->send();

  echo json_encode(['success'=>true]);
} catch (Exception $e) {
  echo json_encode(['success'=>false,'message'=>$e->getMessage()]);
}
