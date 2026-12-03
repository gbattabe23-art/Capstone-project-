import { useEffect, useState } from "react";
import { FaSearch } from "react-icons/fa";

import AdminSidebar from "../../components/AdminSidebar";
import AdminTopbar from "../../components/AdminTopbar";
import { api } from "../../api";

function Feedback() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api("/admin/feedback").then((data) => setItems(data.feedback)).catch((e) => setError(e.message)); }, []);
  const visibleItems = items.filter((item) => `${item.username} ${item.email} ${item.originalText} ${item.predictedText} ${item.comments}`.toLowerCase().includes(search.toLowerCase()));
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Admin Sidebar */}
      <AdminSidebar />

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <AdminTopbar title="Feedback" />

        {/* Page Content */}
        <main className="flex-1 px-8 py-8">
          {/* Search Bar */}
          <div className="rounded-3xl bg-white px-6 py-5 shadow-md">
            <div className="flex items-center gap-4">
              <FaSearch className="text-lg text-slate-400" />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search feedback..."
                className="w-full bg-transparent text-lg text-slate-700 outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Feedback Container */}
          <div className="mt-8 min-h-[560px] rounded-3xl bg-white p-8 shadow-md">
            {error && <p role="alert" className="text-red-600">{error}</p>}
            <div className="space-y-4">{visibleItems.map((item) => <article key={item.id} className="rounded-2xl border border-slate-100 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{item.username} <span className="font-normal text-slate-500">({item.email})</span></h2><span className="text-sm text-slate-400">{new Date(item.createdAt).toLocaleString()}</span></div>
              <p className="mt-3 text-slate-700">Original: <strong>{item.originalText}</strong> · Predicted: <strong>{item.predictedText}</strong></p>
              {item.comments && <p className="mt-2 text-sm text-slate-500">{item.comments}</p>}
            </article>)}</div>
            {!error && visibleItems.length === 0 && <p className="mt-8 text-center text-slate-400">No feedback found.</p>}
          </div>
        </main>
      </div>
    </div>
  );
}

export default Feedback;
