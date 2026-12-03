"""Run one existing Pi prediction script and forward its printed predictions."""

import argparse
import json
import os
import queue
import re
import subprocess
import sys
import threading
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen


PREDICTION = re.compile(r"Prediction:\s*(\S+)\s+Confidence:\s*([0-9]+(?:\.[0-9]+)?)%")


def send_worker(pending, api_url, device_key):
    last_error_at = 0.0
    while True:
        event = pending.get()
        if event is None:
            return
        request = Request(
            api_url,
            data=json.dumps(event).encode("utf-8"),
            headers={"Content-Type": "application/json", "X-Device-Key": device_key},
            method="POST",
        )
        try:
            with urlopen(request, timeout=4) as response:
                response.read()
        except (OSError, URLError) as error:
            now = time.monotonic()
            if now - last_error_at >= 5:
                print(f"\nSignSense API connection failed: {error}", file=sys.stderr)
                last_error_at = now


def enqueue_latest(pending, event):
    try:
        pending.put_nowait(event)
    except queue.Full:
        try:
            pending.get_nowait()
        except queue.Empty:
            pass
        try:
            pending.put_nowait(event)
        except queue.Full:
            pass


def main():
    parser = argparse.ArgumentParser(description="Forward an existing SignSense Pi prediction script to the website API.")
    parser.add_argument("script", help="Path to realtime_glove1.py or realtime_two_glove.py")
    parser.add_argument("--source", choices=("single-glove", "two-glove"), help="Override the prediction source label.")
    args = parser.parse_args()

    api_url = os.environ.get("SIGNSENSE_API_URL")
    device_key = os.environ.get("SIGNSENSE_DEVICE_KEY")
    if not api_url or not device_key:
        raise SystemExit("Set SIGNSENSE_API_URL and SIGNSENSE_DEVICE_KEY first.")
    if not api_url.endswith("/api/device/prediction"):
        raise SystemExit("SIGNSENSE_API_URL must end with /api/device/prediction.")

    script = Path(args.script).expanduser().resolve()
    if not script.is_file():
        raise SystemExit(f"Prediction script not found: {script}")
    source = args.source or ("two-glove" if "two" in script.name.lower() else "single-glove")
    pending = queue.Queue(maxsize=1)
    sender = threading.Thread(target=send_worker, args=(pending, api_url, device_key), daemon=True)
    sender.start()

    print(f"Running {script.name}; forwarding {source} predictions. Press Ctrl+C to stop.")
    process = subprocess.Popen(
        [sys.executable, str(script)], cwd=str(script.parent),
        stdout=subprocess.PIPE, stderr=None, bufsize=0,
    )
    segment = ""
    try:
        while True:
            char = process.stdout.read(1)
            if not char:
                break
            value = char.decode("utf-8", errors="replace")
            sys.stdout.write(value)
            sys.stdout.flush()
            if value in ("\r", "\n"):
                match = PREDICTION.search(segment)
                if match:
                    enqueue_latest(pending, {
                        "predictedText": match.group(1),
                        "confidence": float(match.group(2)) / 100,
                        "source": source,
                    })
                segment = ""
            else:
                segment = (segment + value)[-300:]
    except KeyboardInterrupt:
        pass
    finally:
        process.terminate()
        try:
            process.wait(timeout=3)
        except subprocess.TimeoutExpired:
            process.kill()
        enqueue_latest(pending, None)
        sender.join(timeout=1)


if __name__ == "__main__":
    main()
