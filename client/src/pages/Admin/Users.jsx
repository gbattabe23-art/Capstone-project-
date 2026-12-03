import { useEffect, useState } from "react";
import { FaSearch } from "react-icons/fa";

import AdminSidebar from "../../components/AdminSidebar";
import AdminTopbar from "../../components/AdminTopbar";
import { api } from "../../api";

function Users() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api("/admin/users").then((data) => setUsers(data.users)).catch((e) => setError(e.message)); }, []);
  const visibleUsers = users.filter((user) => `${user.firstName} ${user.lastName} ${user.username} ${user.email}`.toLowerCase().includes(search.toLowerCase()));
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
        <AdminTopbar title="Users" />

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
                placeholder="Search users..."
                className="w-full bg-transparent text-lg text-slate-700 outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Users Container */}
          <div className="mt-8 min-h-[560px] rounded-3xl bg-white p-8 shadow-md">
            {error && <p role="alert" className="text-red-600">{error}</p>}
            <div className="overflow-x-auto"><table className="w-full text-left text-sm">
              <thead><tr className="border-b text-slate-500"><th className="py-3">Name</th><th>Username</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
              <tbody>{visibleUsers.map((user) => <tr key={user.id} className="border-b border-slate-100"><td className="py-4 font-medium">{user.firstName} {user.lastName}</td><td>{user.username}</td><td>{user.email}</td><td className="capitalize">{user.role}</td><td>{new Date(user.createdAt).toLocaleDateString()}</td></tr>)}</tbody>
            </table></div>
            {!error && visibleUsers.length === 0 && <p className="mt-8 text-center text-slate-400">No users found.</p>}
          </div>
        </main>
      </div>
    </div>
  );
}

export default Users;
