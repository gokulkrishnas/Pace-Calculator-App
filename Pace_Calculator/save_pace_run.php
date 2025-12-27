<?php
// Pace_Calculator/save_pace_run.php
require __DIR__ . '/db.php';

header('Content-Type: application/json');

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);

if (!$data) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid JSON']);
    exit;
}

$required = ['event_id', 'distance_km', 'predicted_total_seconds', 'avg_pace_seconds_per_km'];
foreach ($required as $key) {
    if (!isset($data[$key])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => "Missing field: $key"]);
        exit;
    }
}

try {
    $sql = "
        INSERT INTO public.pace_calculations (
            user_id,
            user_email,
            event_id,
            race_category,
            prev_event_name,
            prev_distance_km,
            prev_time_seconds,
            predicted_total_seconds,
            predicted_total_time,
            avg_pace_seconds_per_km,
            avg_pace_str,
            distance_km,
            temperature_c,
            weather_summary,
            weather_factor,
            total_elev_up_m,
            total_elev_down_m
        )
        VALUES (
            :user_id,
            :user_email,
            :event_id,
            :race_category,
            :prev_event_name,
            :prev_distance_km,
            :prev_time_seconds,
            :predicted_total_seconds,
            :predicted_total_time,
            :avg_pace_seconds_per_km,
            :avg_pace_str,
            :distance_km,
            :temperature_c,
            :weather_summary,
            :weather_factor,
            :total_elev_up_m,
            :total_elev_down_m
        )
        RETURNING id
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':user_id'                 => $data['user_id'] ?? null,
        ':user_email'              => $data['user_email'] ?? null,
        ':event_id'                => $data['event_id'],
        ':race_category'           => $data['race_category'] ?? null,
        ':prev_event_name'         => $data['prev_event_name'] ?? null,
        ':prev_distance_km'        => $data['prev_distance_km'] ?? null,
        ':prev_time_seconds'       => $data['prev_time_seconds'] ?? null,
        ':predicted_total_seconds' => $data['predicted_total_seconds'],
        ':predicted_total_time'    => $data['predicted_total_time'] ?? null,
        ':avg_pace_seconds_per_km' => $data['avg_pace_seconds_per_km'],
        ':avg_pace_str'            => $data['avg_pace_str'] ?? null,
        ':distance_km'             => $data['distance_km'],
        ':temperature_c'           => $data['temperature_c'] ?? null,
        ':weather_summary'         => $data['weather_summary'] ?? null,
        ':weather_factor'          => $data['weather_factor'] ?? null,
        ':total_elev_up_m'         => $data['total_elev_up_m'] ?? null,
        ':total_elev_down_m'       => $data['total_elev_down_m'] ?? null,
    ]);

    $insertId = $stmt->fetchColumn();

    echo json_encode(['success' => true, 'id' => $insertId]);

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'DB error',
        'error'   => $e->getMessage()
    ]);
}
