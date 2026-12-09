import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./app/App";
import { StudyDataProvider } from "./state/StudyDataContext";
import { LearningDataProvider } from "./features/learning/LearningDataContext";
import { ToastProvider } from "./state/ToastContext";
import { ThemeProvider } from "./state/ThemeContext";
import { TutorSessionProvider } from "./features/tutor/TutorSessionContext";
import { LearningPathProvider } from "./features/path/LearningPathContext";
import { CatalogProvider } from "./features/catalog/useLiveCatalog";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";
import "./learning.css";
import "./futuristic.css";
import "./openstart.css";
import "./reader.css";
import { registerServiceWorker } from "./lib/pwa";

registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <LearningDataProvider>
            <StudyDataProvider>
              <LearningPathProvider>
                <CatalogProvider>
                  <TutorSessionProvider>
                    <App />
                  </TutorSessionProvider>
                </CatalogProvider>
              </LearningPathProvider>
            </StudyDataProvider>
          </LearningDataProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);
