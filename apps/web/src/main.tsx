import "@fontsource-variable/fraunces/wght.css";
import "@fontsource/caveat/700.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/views.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

// The service worker is only registered for the built app. In development it would cache the dev
// server's modules and get in the way of hot reload.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js");
  });
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
