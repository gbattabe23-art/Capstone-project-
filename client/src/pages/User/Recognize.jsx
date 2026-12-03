import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FaCommentDots, FaHandPaper, FaCircle } from "react-icons/fa";
import UserNavbar from "../../components/UserNavbar";
import { api } from "../../api";

function Recognize() {
  const [prediction, setPrediction] = useState(null);
  const [error, setError] = useState("");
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
        const result = await api("/device/prediction");
        if (!active) return;
        setError("");
        const next = result.prediction;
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
    timer = window.setInterval(poll, 500);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const connected = Boolean(prediction && Date.now() - new Date(prediction.updatedAt).getTime() < 1500);
  const confidence = prediction?.confidence == null ? "Not available" : `${(prediction.confidence * 100).toFixed(1)}%`;
  const source = prediction?.source === "two-glove" ? "Pair of gloves" : prediction?.source === "connection-test" ? "Connection sample" : "Single glove";

  return (
    <>
      <UserNavbar />
      <main className="min-h-screen bg-slate-100 py-8">
        <div className="mx-auto max-w-5xl origin-top scale-[0.94] px-5">
          <div className="mb-8 flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
            <div>
              <span className="inline-block rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">Live Recognition</span>
              <h1 className="mt-4 text-3xl font-bold text-slate-900">Real-Time Sign Recognition</h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">Run the single-glove or two-glove prediction script from the Raspberry Pi terminal.</p>
            </div>
            <div className="rounded-full border border-slate-200 bg-white px-4 py-2 shadow-sm">
              <div className="flex items-center gap-2 text-slate-700"><FaCircle className={`text-[10px] ${connected ? "text-green-500" : "text-amber-500"}`} /><span className="font-semibold">{connected ? "Receiving prediction" : "No recent prediction"}</span></div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-lg">
            <div className="mb-7 flex items-center justify-between">
              <div><h2 className="text-xl font-bold text-slate-900">Live Recognition</h2><p className="mt-1 text-sm text-slate-500">Make a sign to see its prediction.</p></div>
              <div className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600">{connected ? "Receiving" : "Idle"}</div>
            </div>

            <div className="flex h-72 flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50">
              <div className="rounded-3xl bg-white p-7 shadow"><FaHandPaper size={48} className="text-blue-500" /></div>
              <h3 className="mt-7 text-4xl font-semibold text-slate-700">{prediction?.predictedText || "Waiting for a sign"}</h3>
              {prediction && <p className="mt-3 text-sm text-slate-500">{source} · confidence {confidence}</p>}
            </div>

            {error && <p role="alert" className="mt-5 text-sm text-red-600">{error}</p>}

            <div className="mt-10 grid gap-5 lg:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-7">
                <h3 className="text-lg font-bold text-slate-900">Recognition Result</h3>
                <div className="mt-6 flex h-40 items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white"><span className="text-6xl font-bold tracking-wider text-blue-600">{prediction?.predictedText || "—"}</span></div>
                <p className="mt-4 text-center text-sm text-slate-500">The latest recognized sign appears here.</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
                <h3 className="text-lg font-bold text-slate-900">Recognition Details</h3>
                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4"><span className="font-medium text-slate-600">Confidence</span><span className="font-bold text-blue-600">{confidence}</span></div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4"><span className="font-medium text-slate-600">Status</span><span className="font-semibold text-slate-800">{connected ? "Receiving" : "Idle"}</span></div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4"><span className="font-medium text-slate-600">Last Updated</span><span className="font-semibold text-slate-800">{prediction ? new Date(prediction.updatedAt).toLocaleTimeString() : "Not available"}</span></div>
                </div>
              </div>
            </div>

            <div className="mt-10"><Link to="/user/feedback" className="flex w-full items-center justify-center gap-3 rounded-2xl bg-green-600 py-4 text-lg font-semibold text-white shadow-lg transition hover:-translate-y-1 hover:bg-green-700"><FaCommentDots />Give Feedback</Link></div>
          </div>
        </div>
      </main>
    </>
  );
}

export default Recognize;
