import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./app/App";
import { StudyDataProvider } from "./state/StudyDataContext";
import { LearningDataProvider } from "./features/learning/LearningDataContext";
import { ToastProvider } from "./state/ToastContext";
import { ThemeProvider } from "./state/ThemeContext";
import { TutorSessionProvider } from "./features/tutor/TutorSessionContext";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";
import "./learning.css";
import "./futuristic.css";
import { registerServiceWorker } from "./lib/pwa";

registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <LearningDataProvider>
            <StudyDataProvider>
              <TutorSessionProvider>
                <App />
              </TutorSessionProvider>
            </StudyDataProvider>
          </LearningDataProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);
