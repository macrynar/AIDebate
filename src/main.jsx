import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "../debate-arena.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
