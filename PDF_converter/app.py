from flask import Flask, request, jsonify
from datetime import datetime

app = Flask(__name__)

# In-memory storage (for student handoff/testing)
LATEST_PAYLOAD = None
LATEST_META = None


# -------------------------------
# POST: receive parameters from calculator.php
# -------------------------------
@app.route("/api/pace-payload", methods=["POST"])
def receive_pace_payload():
    global LATEST_PAYLOAD, LATEST_META

    payload = request.get_json(silent=True)

    if not isinstance(payload, dict):
        return jsonify({
            "success": False,
            "message": "Invalid or missing JSON payload"
        }), 400

    # Store only in memory (no file, no processing)
    LATEST_PAYLOAD = payload
    LATEST_META = {
        "received_at_utc": datetime.utcnow().isoformat() + "Z"
    }

    return jsonify({
        "success": True,
        "message": "Payload received successfully"
    }), 200


# -------------------------------
# GET: student can fetch latest payload
# -------------------------------
@app.route("/api/pace-payload/latest", methods=["GET"])
def get_latest_payload():
    if LATEST_PAYLOAD is None:
        return jsonify({
            "success": False,
            "message": "No payload received yet"
        }), 404

    return jsonify({
        "success": True,
        "meta": LATEST_META,
        "payload": LATEST_PAYLOAD
    }), 200


# -------------------------------
# Health check (optional but useful)
# -------------------------------
@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"ok": True}), 200


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5002, debug=True)
