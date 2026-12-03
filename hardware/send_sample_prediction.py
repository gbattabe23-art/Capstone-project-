"""Send a short, non-persistent sample stream to verify Pi-to-site connectivity."""

import json
import os
import time
from urllib.request import Request, urlopen


api_url = os.environ.get("SIGNSENSE_API_URL")
device_key = os.environ.get("SIGNSENSE_DEVICE_KEY")
if not api_url or not device_key:
    raise SystemExit("Set SIGNSENSE_API_URL and SIGNSENSE_DEVICE_KEY first.")

for _ in range(6):
    request = Request(
        api_url,
        data=json.dumps({
            "predictedText": "A",
            "confidence": 0.99,
            "source": "connection-test",
        }).encode("utf-8"),
        headers={"Content-Type": "application/json", "X-Device-Key": device_key},
        method="POST",
    )
    with urlopen(request, timeout=4) as response:
        print(f"Prediction stream accepted ({response.status})")
        response.read()
    time.sleep(0.6)

print("Connection sample complete. No history record was created.")
