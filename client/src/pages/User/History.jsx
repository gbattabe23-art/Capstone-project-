import { useEffect, useState } from "react";
import { FaSearch } from "react-icons/fa";

import UserNavbar from "../../components/UserNavbar";
import { api } from "../../api";

function History() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api("/recognitions").then((data) => setItems(data.recognitions)).catch((e) => setError(e.message)); }, []);
  const visibleItems = items.filter((item) => item.predictedText.toLowerCase().includes(search.toLowerCase()));
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <UserNavbar />

      <main className="min-h-screen bg-slate-100 py-7">
        <div className="mx-auto max-w-[1100px] origin-top scale-[0.95] px-5">
          {/* Search Bar */}

          <div className="rounded-3xl bg-white p-3 shadow-md">
            <div className="flex items-center gap-4">
              <FaSearch className="ml-3 text-base text-slate-400" />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search recognition history..."
                className="w-full bg-transparent py-2 text-base text-slate-700 outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* History Log */}

          <div className="mt-8 rounded-3xl bg-white p-7 shadow-md min-h-[550px]">
            <h1 className="text-xl font-bold text-slate-800">Recognition History</h1>
            {error && <p className="mt-4 text-red-600">{error}</p>}
            {!error && visibleItems.length === 0 && <p className="mt-8 text-center text-slate-400">No recognition records found.</p>}
            <div className="mt-5 divide-y divide-slate-100">
              {visibleItems.map((item) => <div key={item.id} className="flex items-center justify-between gap-4 py-4">
                <span className="text-lg font-semibold text-blue-700">{item.predictedText}</span>
                <span className="text-sm text-slate-500">{item.confidence == null ? "" : `${Math.round(item.confidence * 100)}% confidence · `}{new Date(item.createdAt).toLocaleString()}</span>
              </div>)}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

export default History;
