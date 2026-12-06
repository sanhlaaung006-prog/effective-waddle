import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./app/App";
import { StudyDataProvider } from "./state/StudyDataContext";
import { ToastProvider } from "./state/ToastContext";
import { TutorSessionProvider } from "./features/tutor/TutorSessionContext";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <StudyDataProvider>
          <TutorSessionProvider>
            <App />
          </TutorSessionProvider>
        </StudyDataProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>
);
