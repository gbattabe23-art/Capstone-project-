import { useEffect, useState } from "react";
import AdminSidebar from "../../components/AdminSidebar";
import AdminTopbar from "../../components/AdminTopbar";
import {
  Users,
  ScanLine,
  MessageSquare,
  BookOpen,
} from "lucide-react";
import { api } from "../../api";

function Dashboard() {
  const [statsData, setStatsData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/admin/stats").then(setStatsData).catch((e) => setError(e.message)); }, []);
  const stats = [
    {
      title: "Registered Users",
      value: statsData?.users ?? "--",
      subtitle: "Registered accounts",
      icon: Users,
      color: "bg-blue-600",
    },
    {
      title: "Total Recognitions",
      value: statsData?.recognitions ?? "--",
      subtitle: "Saved recognition events",
      icon: ScanLine,
      color: "bg-purple-600",
    },
    {
      title: "Feedback Received",
      value: statsData?.feedback ?? "--",
      subtitle: "Submitted feedback",
      icon: MessageSquare,
      color: "bg-orange-500",
    },
    {
      title: "Learning Modules",
      value: 2,
      subtitle: "Alphabet and digit guides",
      icon: BookOpen,
      color: "bg-emerald-600",
    },
  ];

  return (
    <div className="flex bg-slate-100 min-h-screen">

      <AdminSidebar />

      <div className="flex-1">

       <AdminTopbar title="Dashboard" />

        <div className="p-8">

          {/* Stats */}

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">

            {stats.map((card) => {
              const Icon = card.icon;

              return (
                <div
                  key={card.title}
                  className="rounded-3xl bg-white p-6 shadow-md hover:shadow-lg transition"
                >

                  <div className="flex justify-between items-center">

                    <div>

                      <p className="text-mt text-slate-500">
                        {card.title}
                      </p>

                      <h2 className="mt-3 text-2xl font-bold">
                        {card.value}
                      </h2>

                      <p className="mt-3 text-sm text-slate-400">
                        {card.subtitle}
                      </p>

                    </div>

                    <div
                      className={`w-14 h-14 rounded-xl ${card.color} flex items-center justify-center text-white`}
                    >
                      <Icon size={26} />
                    </div>

                  </div>

                </div>
              );
            })}

          </div>

          {/* Recent Recognition Activity */}

          <div className="mt-8 rounded-3xl bg-white p-8 shadow-md">

            <h2 className="text-mt font-semibold">
              Recent Recognition Activity
            </h2>

            <div className="mt-10 text-center text-slate-400">

              {error || (statsData?.recent?.length ? statsData.recent.map((record, index) => <div key={`${record.createdAt}-${index}`} className="flex justify-between border-b border-slate-100 py-3 text-left"><span><strong>{record.predictedText}</strong> · {record.username}</span><span className="text-slate-400">{new Date(record.createdAt).toLocaleString()}</span></div>) : "No recognition records available.")}

            </div>

          </div>

          {/* Bottom Grid */}

          <div className="mt-8 grid gap-6 lg:grid-cols-2">

            <div className="rounded-3xl bg-white p-8 shadow-md">

              <h2 className="text-mt font-semibold">
                Recent Users
              </h2>

              <div className="mt-5 divide-y divide-slate-100">
                {statsData?.recentUsers?.length ? statsData.recentUsers.map((user) => <div key={user.username} className="flex justify-between py-3"><span>{user.firstName} {user.lastName} <span className="text-slate-400">@{user.username}</span></span><span className="text-sm text-slate-400">{new Date(user.createdAt).toLocaleDateString()}</span></div>) : <p className="py-8 text-center text-slate-400">No users registered yet.</p>}
              </div>

            </div>

            <div className="rounded-3xl bg-white p-8 shadow-md">

              <h2 className="text-lg font-semibold">
                Latest Feedback
              </h2>

              <div className="mt-5 divide-y divide-slate-100">
                {statsData?.latestFeedback?.length ? statsData.latestFeedback.map((item, index) => <div key={`${item.createdAt}-${index}`} className="py-3"><p className="font-medium">{item.username}: {item.originalText} → {item.predictedText}</p>{item.comments && <p className="mt-1 text-sm text-slate-500">{item.comments}</p>}</div>) : <p className="py-8 text-center text-slate-400">No feedback received yet.</p>}
              </div>

            </div>

          </div>

        </div>

      </div>

    </div>
  );
}

export default Dashboard;
