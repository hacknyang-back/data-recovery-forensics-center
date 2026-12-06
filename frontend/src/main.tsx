import { createRoot } from "react-dom/client";
import App from "./App";
import { StateProvider } from "./lib";
import "./styles/app.css";

createRoot(document.getElementById("root")!).render(<StateProvider><App /></StateProvider>);
