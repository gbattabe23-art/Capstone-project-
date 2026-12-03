import {
  Bell,
  Globe,
  Save,
  Download,
  ChevronRight,
  Info,
  LogOut,
  Moon,
  ScanLine,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import AdminSidebar from "../../components/AdminSidebar";
import AdminTopbar from "../../components/AdminTopbar";
import { api, clearSession } from "../../api";
import { usePreferences } from "../../context/PreferencesContext";

function Settings() {
  const navigate = useNavigate();

  const { darkMode, setDarkMode, notifications, setNotifications, autoSave, setAutoSave } = usePreferences();

  const handleExport = async () => {
    try {
      const { recognitions } = await api("/admin/recognitions");
      const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
      const rows = [["User", "Prediction", "Confidence", "Recognized at"], ...recognitions.map((item) => [item.username, item.predictedText, item.confidence ?? "", item.createdAt])];
      const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url; link.download = "signsense-recognition-history.csv"; link.click();
      URL.revokeObjectURL(url);
    } catch (error) { window.alert(error.message); }
  };

  const handleLogout = () => {
    const confirmLogout = window.confirm(
      "Are you sure you want to sign out?"
    );

    if (confirmLogout) {
      clearSession();
      navigate("/");
    }
  };

  return (
    <div className="flex bg-slate-100 min-h-screen">

      <AdminSidebar />

      <div className="flex-1">

        <AdminTopbar title="Settings" />

        <div className="max-w-5xl mx-auto px-8 py-8">

          {/* Preferences */}

          <div className="bg-white rounded-3xl shadow-md">

            <h2 className="text-2xl font-bold p-6">
              Appearance & Preferences
            </h2>

            <div className="flex items-center justify-between px-6 py-5 border-t border-slate-100">
              <div className="flex items-center gap-4">
                <Moon className="text-blue-600" />
                <div><h3 className="font-semibold">Dark Mode</h3><p className="text-sm text-slate-500">Use the dark theme across the site</p></div>
              </div>
              <input aria-label="Dark Mode" type="checkbox" checked={darkMode} onChange={(event) => setDarkMode(event.target.checked)} />
            </div>

            {/* Notifications */}

            <div className="flex items-center justify-between px-6 py-5 hover:bg-slate-50 transition">

              <div className="flex items-center gap-4">

                <Bell className="text-blue-600" />

                <div>

                  <h3 className="font-semibold">
                    Notifications
                  </h3>

                  <p className="text-sm text-slate-500">
                    Recognition event alerts
                  </p>

                </div>

              </div>

              <input
                type="checkbox"
                checked={notifications}
                onChange={(event) => setNotifications(event.target.checked)}
              />

            </div>

            {/* Auto Save */}

            <div className="flex items-center justify-between px-6 py-5 border-t border-slate-100">

              <div className="flex items-center gap-4">

                <Save className="text-blue-600" />

                <div>

                  <h3 className="font-semibold">
                    Auto Save
                  </h3>

                  <p className="text-sm text-slate-500">
                    Automatically save recognition history
                  </p>

                </div>

              </div>

              <input
                type="checkbox"
                checked={autoSave}
                onChange={(event) => setAutoSave(event.target.checked)}
              />

            </div>

            {/* Language */}

            <div className="flex items-center justify-between px-6 py-5 border-t border-slate-100">

              <div className="flex items-center gap-4">

                <Globe className="text-blue-600" />

                <div>

                  <h3 className="font-semibold">
                    Language
                  </h3>

                  <p className="text-sm text-slate-500">
                    Interface language
                  </p>

                </div>

              </div>

              <div className="flex items-center gap-2">

                English

                <ChevronRight size={18} />

              </div>

            </div>

          </div>

          {/* System */}

          <div className="bg-white rounded-3xl shadow-md mt-8">

            <h2 className="text-2xl font-bold p-6">
              System
            </h2>

            <div className="flex items-center justify-between px-6 py-5">

              <div className="flex items-center gap-4">

                <ScanLine className="text-blue-600" />

                <div>

                  <h3 className="font-semibold">
                    Recognition Threshold
                  </h3>

                  <p className="text-sm text-slate-500">Will be available after the recognition model is integrated</p>

                </div>

              </div>

              <span className="font-semibold text-slate-400">
                Pending model
              </span>

            </div>

            <button type="button" onClick={handleExport} className="w-full flex items-center justify-between px-6 py-5 border-t border-slate-100 hover:bg-slate-50 text-left">

              <div className="flex items-center gap-4">

                <Download className="text-blue-600" />

                <div>

                  <h3 className="font-semibold">
                    Export Recognition Logs
                  </h3>

                  <p className="text-sm text-slate-500">
                    Download recognition history
                  </p>

                </div>

              </div>

              <ChevronRight size={18} />

            </button>

          </div>

          {/* About */}

          <div className="bg-white rounded-3xl shadow-md mt-8 p-8">

            <div className="flex items-center gap-4">

              <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center">

                <Info className="text-white" size={30} />

              </div>

              <div>

                <h2 className="text-2xl font-bold">
                  SignSense AI
                </h2>

                <p className="text-slate-500 mt-1">
                  Version 1.0.0
                </p>

              </div>

            </div>

            <p className="mt-6 text-slate-600 leading-8">

              Smart Indian Sign Language Recognition System
              developed as a Final Year Capstone Project to
              bridge communication between the deaf and hearing
              communities using Artificial Intelligence and a
              wearable Smart Glove.

            </p>

          </div>

          <button type="button" onClick={handleLogout} className="mt-8 flex w-full items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50 py-4 font-semibold text-red-600 hover:bg-red-100">
            <LogOut size={20} /> Sign Out
          </button>

        </div>

      </div>

    </div>
  );
}

export default Settings;
