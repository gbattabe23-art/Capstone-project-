import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/global.css";

import { BrowserRouter } from "react-router-dom";
import { PreferencesProvider } from "./context/PreferencesContext";

document.documentElement.classList.remove("dark");

ReactDOM.createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <PreferencesProvider>
      <App />
    </PreferencesProvider>
  </BrowserRouter>
);
