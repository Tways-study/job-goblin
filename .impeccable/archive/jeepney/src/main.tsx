import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/bungee/latin-400.css";
import "@fontsource-variable/archivo/wdth.css";
import "./styles.css";
import App from "./App";
import { StoreProvider } from "./state/store";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StoreProvider><App /></StoreProvider>
  </StrictMode>,
);
