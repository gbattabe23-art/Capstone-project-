import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FaCommentDots, FaHandPaper, FaCircle } from "react-icons/fa";
import UserNavbar from "../../components/UserNavbar";
import { api } from "../../api";

function Recognize() {
  const [prediction, setPrediction] = useState(null);
  const [device, setDevice] = useState({ online: false, state: "offline", mode: null, error: "" });
  const [mode, setMode] = useState("single");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lastEvent = useRef(null);
  const candidate = useRef({ key: "", count: 0 });
  const lastSavedKey = useRef("");

  useEffect(() => { window.scrollTo(0, 0); }, []);

  useEffect(() => {
    let active = true;
    let sessionExpired = false;
    let timer;
    const poll = async () => {
      if (sessionExpired) return;
      try {
        const [predictionResult, statusResult] = await Promise.all([
          api("/device/prediction"), api("/device/status"),
        ]);
        if (!active) return;
        setError("");
        setDevice(statusResult.device);

        const next = predictionResult.prediction;
        const fresh = next && Date.now() - new Date(next.updatedAt).getTime() < 2500;
        if (!fresh) {
          setPrediction(null);
          candidate.current = { key: "", count: 0 };
          lastSavedKey.current = "";
          lastEvent.current = null;
          return;
        }

        setPrediction(next);
        if (lastEvent.current === next.id) return;
        lastEvent.current = next.id;
        const key = `${next.source}:${next.predictedText}`;
        if (candidate.current.key === key) candidate.current.count += 1;
        else candidate.current = { key, count: 1 };
        if (next.source !== "connection-test" && candidate.current.count >= 3 && lastSavedKey.current !== key) {
          lastSavedKey.current = key;
          api("/recognitions", {
            method: "POST",
            body: JSON.stringify({ predictedText: next.predictedText, confidence: next.confidence, source: next.source }),
          }).catch((saveError) => { if (active) setError(saveError.message); });
        }
      } catch (pollError) {
        if (!active) return;
        setError(pollError.message);
        if (pollError.message === "Sign in required") {
          sessionExpired = true;
          window.clearInterval(timer);
        }
      }
    };
    poll();
    timer = window.setInterval(poll, 750);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const control = async (action) => {
    setError("");
    setBusy(true);
    try {
      await api("/device/control", {
        method: "POST", body: JSON.stringify({ action, mode: action === "start" ? mode : undefined }),
      });
      setDevice((current) => ({ ...current, state: action === "start" ? "starting" : "stopping", mode: action === "start" ? mode : current.mode }));
    } catch (controlError) { setError(controlError.message); }
    finally { setBusy(false); }
  };

  const connected = Boolean(prediction && Date.now() - new Date(prediction.updatedAt).getTime() < 1500);
  const confidence = prediction?.confidence == null ? "Not available" : `${(prediction.confidence * 100).toFixed(1)}%`;
  const deviceState = device.online ? device.state : "offline";
  const stateLabel = deviceState === "running" || deviceState === "starting" ? "Running" : deviceState === "stopping" ? "Stopping" : deviceState === "error" ? "Device error" : device.online ? "Stopped" : "Agent offline";

  return (
    <>
      <UserNavbar />
      <main className="min-h-screen bg-slate-100 py-8">
        <div className="mx-auto max-w-5xl origin-top scale-[0.94] px-5">
          <div className="mb-8 flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
            <div>
              <span className="inline-block rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">Live Recognition</span>
              <h1 className="mt-4 text-3xl font-bold text-slate-900">Real-Time Sign Recognition</h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">Choose the connected glove setup and control recognition here.</p>
            </div>
            <div className="rounded-full border border-slate-200 bg-white px-4 py-2 shadow-sm">
              <div className="flex items-center gap-2 text-slate-700">
                <FaCircle className={`text-[10px] ${device.online ? "text-green-500" : "text-amber-500"}`} />
                <span className="font-semibold">{stateLabel}</span>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-lg">
            <div className="mb-7 flex items-center justify-between">
              <div><h2 className="text-xl font-bold text-slate-900">Live Recognition</h2><p className="mt-1 text-sm text-slate-500">Make a sign to see its prediction.</p></div>
              <div className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600">{stateLabel}</div>
            </div>

            <div className="flex h-64 flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50">
              <div className="rounded-3xl bg-white p-6 shadow"><FaHandPaper size={42} className="text-blue-500" /></div>
              <h3 className="mt-5 text-4xl font-semibold text-slate-700">{prediction?.predictedText || "—"}</h3>
              {prediction && <p className="mt-2 text-sm text-slate-500">{prediction.source === "two-glove" ? "Two gloves" : prediction.source === "connection-test" ? "Connection sample" : "Single glove"} · confidence {confidence}</p>}
            </div>

            <section className="mt-7" aria-label="Recognition controls">
              <h3 className="mb-3 font-semibold text-slate-800">Glove setup</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {[{ id: "single", label: "Single glove" }, { id: "double", label: "Pair of gloves" }].map((option) => (
                  <button key={option.id} type="button" onClick={() => setMode(option.id)} aria-pressed={mode === option.id}
                    className={`rounded-xl border px-5 py-3 font-semibold transition ${mode === option.id ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
                    {option.label}
                  </button>
                ))}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button type="button" disabled={busy || !device.online || deviceState === "running" || deviceState === "starting"}
                  onClick={() => control("start")} className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Please wait…" : `Start ${mode === "single" ? "single-glove" : "two-glove"} recognition`}</button>
                <button type="button" disabled={busy || !device.online || !["running", "starting", "error"].includes(deviceState)}
                  onClick={() => control("stop")} className="rounded-xl border border-red-200 bg-red-50 px-5 py-3 font-semibold text-red-600 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50">Stop recognition</button>
              </div>
            </section>

            {error && <p role="alert" className="mt-5 text-sm text-red-600">{error}</p>}
            {device.error && <p role="alert" className="mt-2 text-sm text-amber-700">{device.error}</p>}

            <div className="mt-8 grid gap-5 lg:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-7">
                <h3 className="text-lg font-bold text-slate-900">Recognition Result</h3>
                <div className="mt-6 flex h-36 items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white"><span className="text-6xl font-bold tracking-wider text-blue-600">{prediction?.predictedText || "—"}</span></div>
                <p className="mt-4 text-center text-sm text-slate-500">The latest recognized sign appears here.</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
                <h3 className="text-lg font-bold text-slate-900">Recognition Details</h3>
                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4"><span className="font-medium text-slate-600">Confidence</span><span className="font-bold text-blue-600">{confidence}</span></div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4"><span className="font-medium text-slate-600">Status</span><span className="font-semibold text-slate-800">{stateLabel}</span></div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4"><span className="font-medium text-slate-600">Last Updated</span><span className="font-semibold text-slate-800">{prediction ? new Date(prediction.updatedAt).toLocaleTimeString() : "Not available"}</span></div>
                </div>
              </div>
            </div>

            <div className="mt-8"><Link to="/user/feedback" className="flex w-full items-center justify-center gap-3 rounded-2xl bg-green-600 py-4 text-lg font-semibold text-white shadow-lg transition hover:-translate-y-1 hover:bg-green-700"><FaCommentDots />Give Feedback</Link></div>
          </div>
        </div>
      </main>
    </>
  );
}

export default Recognize;
