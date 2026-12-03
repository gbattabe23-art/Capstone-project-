import { useEffect, useState } from "react";
import {
  Plug,
  ScanLine,
  History,
  BookOpen,
  MessageSquare,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import Footer from "../../components/Footer";
import UserNavbar from "../../components/UserNavbar";
import { api } from "../../api";
function UserDashboard() {
  const navigate = useNavigate();
  const [recognitions, setRecognitions] = useState([]);
  const [historyError, setHistoryError] = useState("");
  const user = JSON.parse(localStorage.getItem("signsense_user") || "null");

  useEffect(() => {
    api("/recognitions")
      .then((data) => setRecognitions(data.recognitions))
      .catch((error) => setHistoryError(error.message));
  }, []);

  return (
    <>
     {/* Navbar */}
      <UserNavbar />
    <div className="min-h-screen flex flex-col bg-slate-100">
      <div className="flex-1">
      <div className="max-w-7xl mx-auto px-6 py-8">

        {/* Welcome Card */}

        <div className="rounded-3xl bg-gradient-to-r from-blue-700 to-blue-500 px-10 py-10 text-white shadow-lg">
          <h2 className="text-2xl font-bold">
  Welcome Back {user?.firstName || "there"} 👋
</h2>

<p className="mt-2 text-blue-100 text-sm">
  Ready to begin your Indian Sign Language recognition journey.
</p>

        </div>

        {/* Smart Glove */}

        <div className="mt-8 bg-white rounded-3xl shadow-md p-8 flex flex-col md:flex-row justify-between items-center">

          <div>

            <div className="flex items-center gap-3">

              <div className="bg-blue-100 p-3 rounded-full">
                <Plug className="text-blue-600" />
              </div>

              <div>

                <h2 className="text-mt font-bold">
                  Smart Glove
                </h2>

                <p className="text-sm text-slate-500">
                  Control recognition from the Recognize page.
                </p>

              </div>

            </div>

          </div>

          <div className="mt-6 text-right md:mt-0">
            <button onClick={() => navigate("/user/recognize")} className="rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700">
              Open Recognition
            </button>
          </div>

        </div>

        {/* Quick Actions */}

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-8">

          <div
            onClick={() => navigate("/user/recognize")}
            className="cursor-pointer bg-white rounded-3xl shadow-md p-8 hover:-translate-y-1 transition"
          >

            <ScanLine className="text-blue-600 mb-5" size={38} />

            <h3 className="text-mt font-semibold">
              Recognize Sign
            </h3>

           <p className="mt-1 text-sm text-slate-500">
              Start gesture recognition.
            </p>

          </div>

          <div
            onClick={() => navigate("/user/history")}
            className="cursor-pointer bg-white rounded-3xl shadow-md p-8 hover:-translate-y-1 transition"
          >

            <History className="text-green-600 mb-5" size={38} />

            <h3 className="text-mt font-bold">
              History
            </h3>

            <p className="text-slate-500 mt-2">
              View previous recognitions.
            </p>

          </div>

          <div
            onClick={() => navigate("/user/learn")}
            className="cursor-pointer bg-white rounded-3xl shadow-md p-8 hover:-translate-y-1 transition"
          >

            <BookOpen className="text-orange-500 mb-5" size={38} />

            <h3 className="text-mt font-bold">
              Learn ISL
            </h3>

            <p className="text-slate-500 mt-2">
              Practice Indian Sign Language.
            </p>

          </div>

          <div
            onClick={() => navigate("/user/feedback")}
            className="cursor-pointer bg-white rounded-3xl shadow-md p-8 hover:-translate-y-1 transition"
          >

            <MessageSquare className="text-purple-600 mb-5" size={38} />

            <h3 className="text-mt font-bold">
              Feedback
            </h3>

            <p className="text-slate-500 mt-2">
              Share your experience.
            </p>

          </div>

        </div>

        {/* Recent Activity */}

        <div className="mt-8 bg-white rounded-3xl shadow-md p-8">

          <h2 className="text-mt font-bold">
            Recent Activity
          </h2>

          {historyError && <p role="alert" className="mt-5 text-sm text-red-600">{historyError}</p>}
          {!historyError && recognitions.length === 0 && <div className="mt-6 py-12 text-center text-slate-400">No recognition history available yet.</div>}
          <div className="mt-4 divide-y divide-slate-100">
            {recognitions.slice(0, 5).map((item) => <div key={item.id} className="flex items-center justify-between gap-4 py-4"><span className="font-semibold text-blue-700">{item.predictedText}</span><span className="text-sm text-slate-500">{new Date(item.createdAt).toLocaleString()}</span></div>)}
          </div>

        </div>

      </div>

      {/* Bottom Navigation */}

      <Footer />
      </div>
    </div>
    </>
  );
}

export default UserDashboard;
