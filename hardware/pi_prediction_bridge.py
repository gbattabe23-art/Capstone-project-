"""Pi-side agent: receive website start/stop commands and forward predictions."""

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
SCRIPTS = {"single": "realtime_glove1.py", "double": "realtime_two_glove.py"}


def request_json(url, device_key, method="GET", body=None, timeout=5):
    data = None if body is None else json.dumps(body).encode("utf-8")
    request = Request(
        url,
        data=data,
        headers={"X-Device-Key": device_key, "Content-Type": "application/json"},
        method=method,
    )
    with urlopen(request, timeout=timeout) as response:
        raw = response.read()
        return json.loads(raw) if raw else {}


def read_script_output(process, source, events):
    segment = ""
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
                events.put(("prediction", {
                    "predictedText": match.group(1),
                    "confidence": float(match.group(2)) / 100,
                    "source": source,
                }))
            elif segment.strip():
                events.put(("output", segment.strip()[-240:]))
            segment = ""
        else:
            segment = (segment + value)[-300:]
    process.wait()
    events.put(("exit", process.returncode))


def stop_process(process):
    if process is None or process.poll() is not None:
        return
    process.terminate()
    try:
        process.wait(timeout=4)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()


def main():
    prediction_url = os.environ.get("SIGNSENSE_API_URL", "").rstrip("/")
    device_key = os.environ.get("SIGNSENSE_DEVICE_KEY")
    if not prediction_url or not device_key:
        raise SystemExit("Set SIGNSENSE_API_URL and SIGNSENSE_DEVICE_KEY first.")
    if not prediction_url.endswith("/api/device/prediction"):
        raise SystemExit("SIGNSENSE_API_URL must end with /api/device/prediction.")
    device_root = prediction_url[:-len("/prediction")]
    command_url = f"{device_root}/agent/command"
    status_url = f"{device_root}/agent/status"
    scripts_dir = Path(__file__).resolve().parent
    events = queue.Queue()
    process = None
    active_mode = None
    last_error = ""
    last_network_error = 0.0
    print("SignSense Pi agent is online. Use Start/Stop on the website.")

    def set_status(state, mode=None, error=""):
        try:
            request_json(status_url, device_key, method="POST", body={"state": state, "mode": mode, "error": error})
        except (OSError, URLError) as exc:
            print(f"\nCould not update website device status: {exc}", file=sys.stderr)

    def start_mode(mode):
        nonlocal process, active_mode, last_error
        stop_process(process)
        filename = SCRIPTS[mode]
        script = scripts_dir / filename
        if not script.is_file():
            last_error = f"Missing Pi script: {filename}"
            active_mode = mode
            process = None
            set_status("error", mode, last_error)
            return
        active_mode = mode
        last_error = ""
        set_status("starting", mode)
        process = subprocess.Popen(
            [sys.executable, str(script)],
            cwd=str(scripts_dir), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, bufsize=0,
        )
        source = "single-glove" if mode == "single" else "two-glove"
        threading.Thread(target=read_script_output, args=(process, source, events), daemon=True).start()
        set_status("running", mode)

    def stop_active():
        nonlocal process, active_mode
        set_status("stopping", active_mode)
        stop_process(process)
        process = None
        active_mode = None
        set_status("idle")

    try:
        while True:
            while True:
                try:
                    kind, value = events.get_nowait()
                except queue.Empty:
                    break
                if kind == "prediction":
                    try:
                        request_json(prediction_url, device_key, method="POST", body=value)
                    except (OSError, URLError) as exc:
                        now = time.monotonic()
                        if now - last_network_error > 5:
                            print(f"\nPrediction send failed: {exc}", file=sys.stderr)
                            last_network_error = now
                elif kind == "output":
                    last_error = value
                elif kind == "exit" and process is not None:
                    if value not in (0, -15, 143):
                        last_error = last_error or f"Prediction script exited with code {value}."
                        set_status("error", active_mode, last_error)
                    else:
                        set_status("idle")
                    process = None
                    active_mode = None

            try:
                response = request_json(command_url, device_key)
                command = response.get("command")
                if command and command.get("action") == "start" and command.get("mode") in SCRIPTS:
                    start_mode(command["mode"])
                elif command and command.get("action") == "stop":
                    stop_active()
            except (OSError, URLError) as exc:
                now = time.monotonic()
                if now - last_network_error > 5:
                    print(f"\nWebsite connection failed: {exc}", file=sys.stderr)
                    last_network_error = now
            time.sleep(0.75)
    except KeyboardInterrupt:
        stop_process(process)
        set_status("offline")
        print("\nSignSense Pi agent stopped.")


if __name__ == "__main__":
    main()
