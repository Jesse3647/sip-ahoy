import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { isIOS } from "./useInstallApp";
import "./style.css";

if (isIOS()) document.documentElement.dataset.ios = "";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
