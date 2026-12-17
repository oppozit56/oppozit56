import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@fontsource/yeseva-one/cyrillic-400.css";
import "@fontsource/yeseva-one/latin-400.css";
import "@fontsource/marck-script/cyrillic-400.css";
import "@fontsource/marck-script/latin-400.css";
import "@fontsource/nunito/cyrillic-400.css";
import "@fontsource/nunito/latin-400.css";
import "@fontsource/nunito/cyrillic-600.css";
import "@fontsource/nunito/latin-600.css";
import "@fontsource/nunito/cyrillic-700.css";
import "@fontsource/nunito/latin-700.css";
import "@fontsource/nunito/cyrillic-800.css";
import "@fontsource/nunito/latin-800.css";

import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
