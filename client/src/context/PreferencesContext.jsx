import { createContext, useContext, useEffect, useMemo, useState } from "react";

const PreferencesContext = createContext(null);

function savedBoolean(key, fallback) {
  const saved = localStorage.getItem(key);
  return saved === null ? fallback : saved === "true";
}

export function PreferencesProvider({ children }) {
  // Start in the original light theme; only restore a choice saved by this version.
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("signsense_theme_v2") === "dark");
  const [notifications, setNotifications] = useState(() => savedBoolean("signsense_notifications", true));
  const [autoSave, setAutoSave] = useState(() => savedBoolean("signsense_auto_save", true));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("signsense_theme_v2", darkMode ? "dark" : "light");
  }, [darkMode]);
  useEffect(() => localStorage.setItem("signsense_notifications", String(notifications)), [notifications]);
  useEffect(() => localStorage.setItem("signsense_auto_save", String(autoSave)), [autoSave]);

  const value = useMemo(() => ({
    darkMode, setDarkMode,
    notifications, setNotifications,
    autoSave, setAutoSave,
  }), [darkMode, notifications, autoSave]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const preferences = useContext(PreferencesContext);
  if (!preferences) throw new Error("usePreferences must be used inside PreferencesProvider");
  return preferences;
}
