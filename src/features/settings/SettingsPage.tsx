import { useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { useTheme } from "../../state/ThemeContext";
import { useStudyData } from "../../state/StudyDataContext";
import {
  CUSTOM_PROVIDERS,
  connectionLabel,
  customPresetFor,
  freeProviderFor,
  type ConnectionMode,
} from "./ai-settings";
import { testConnection } from "../tutor/tutor.service";

const CONNECTION_OPTIONS: { id: ConnectionMode; title: string; description: string; icon: "globe" | "shield" | "settings" }[] = [
  { id: "free", title: "Free online", description: "Ready to use · no key", icon: "globe" },
  { id: "offline", title: "Offline", description: "Uses lessons on this device", icon: "shield" },
  { id: "custom", title: "My provider", description: "Advanced · your own API", icon: "settings" },
];

export function SettingsPage() {
  const { settings, setSettings, clearStudyData } = useStudyData();
  const { theme, toggleTheme } = useTheme();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState("");
  const free = freeProviderFor(settings);
  const customPreset = customPresetFor(settings);

  function setConnection(connection: ConnectionMode) {
    setSettings((current) => ({ ...current, connection }));
    setTestResult("");
  }

  function applyCustomPreset(id: string) {
    const preset = CUSTOM_PROVIDERS.find((provider) => provider.id === id);
    if (!preset) return;
    setSettings((current) => ({
      ...current,
      connection: "custom",
      custom: {
        providerId: preset.id,
        baseUrl: preset.baseUrl,
        apiKey: "",
        fastModel: preset.fastModel,
        reasoningModel: preset.reasoningModel,
      },
    }));
  }

  async function runTest() {
    setTesting(true);
    setTestResult("");
    try {
      setTestResult(await testConnection(settings));
    } catch (error) {
      setTestResult(error instanceof Error ? error.message : String(error));
    } finally {
      setTesting(false);
    }
  }

  return (
    <section className="page settings-page">
      <PageHeader
        eyebrow="PREFERENCES"
        title="Make TutorTwin yours"
        description="The defaults work well. Change these only if you need to."
      />

      <div className="settings-stack">
        <section className="card settings-card">
          <div className="settings-card-head">
            <div>
              <h2>Tutor connection</h2>
              <p>Choose where answers come from.</p>
            </div>
            <span className={`api-pill ${settings.connection !== "offline" ? "on" : ""}`}>
              <span className="status-dot" />
              {connectionLabel(settings)}
            </span>
          </div>

          <div className="connection-grid" role="radiogroup" aria-label="Tutor connection">
            {CONNECTION_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={settings.connection === option.id}
                className={`connection-option ${settings.connection === option.id ? "active" : ""}`}
                onClick={() => setConnection(option.id)}
              >
                <span className="connection-icon"><Icon name={option.icon} size={18} /></span>
                <span className="connection-copy">
                  <strong>{option.title}</strong>
                  <small>{option.description}</small>
                </span>
                <span className="connection-radio" />
              </button>
            ))}
          </div>

          {settings.connection === "free" && (
            <div className="provider-details">
              <div className="notice">
                <Icon name="globe" size={18} />
                <div>
                  <strong>{free.name} · ready to use</strong>
                  <p>{free.rateLimitNote} Questions and retrieved notes are sent to this service.</p>
                </div>
              </div>
              <details className="advanced-details">
                <summary>Service details</summary>
                <p>{free.description}</p>
                <a href="https://github.com/pollinations/pollinations/blob/master/APIDOCS.md" target="_blank" rel="noreferrer">
                  Read the endpoint documentation <Icon name="arrow-right" size={13} />
                </a>
              </details>
            </div>
          )}

          {settings.connection === "offline" && (
            <div className="notice">
              <Icon name="shield" size={18} />
              <div>
                <strong>Nothing leaves your device</strong>
                <p>Answers come from the built-in lessons and your imported notes.</p>
              </div>
            </div>
          )}

          {settings.connection === "custom" && (
            <div className="provider-details">
              <label className="field-label" htmlFor="provider">Provider</label>
              <select
                id="provider"
                className="select-full"
                value={settings.custom.providerId}
                onChange={(event) => applyCustomPreset(event.target.value)}
              >
                {CUSTOM_PROVIDERS.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
              </select>

              <label className="field-label" htmlFor="apiKey">
                API key {customPreset.requiresKey ? "" : "(optional)"}
              </label>
              <input
                id="apiKey"
                className="input-full"
                type="password"
                autoComplete="off"
                placeholder={customPreset.requiresKey ? "Paste your key" : "Leave blank for local servers"}
                value={settings.custom.apiKey}
                onChange={(event) => setSettings((current) => ({ ...current, custom: { ...current.custom, apiKey: event.target.value } }))}
              />
              <p className="field-help">Saved only in this browser. Use your own authorized provider account.</p>

              <details className="advanced-details">
                <summary>Endpoint and model settings</summary>
                <label className="field-label" htmlFor="baseUrl">Base URL</label>
                <input
                  id="baseUrl"
                  className="input-full"
                  type="url"
                  value={settings.custom.baseUrl}
                  onChange={(event) => setSettings((current) => ({ ...current, custom: { ...current.custom, baseUrl: event.target.value } }))}
                />
                <p className="field-help">{customPreset.hint}</p>
                <div className="two-col">
                  <div>
                    <label className="field-label" htmlFor="fastModel">Fast model</label>
                    <input
                      id="fastModel"
                      className="input-full"
                      value={settings.custom.fastModel}
                      onChange={(event) => setSettings((current) => ({ ...current, custom: { ...current.custom, fastModel: event.target.value } }))}
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="reasoningModel">Reasoning model</label>
                    <input
                      id="reasoningModel"
                      className="input-full"
                      value={settings.custom.reasoningModel}
                      onChange={(event) => setSettings((current) => ({ ...current, custom: { ...current.custom, reasoningModel: event.target.value } }))}
                    />
                  </div>
                </div>
              </details>
            </div>
          )}

          <label className="switch-row">
            <input
              type="checkbox"
              checked={settings.deepMode}
              onChange={(event) => setSettings((current) => ({ ...current, deepMode: event.target.checked }))}
            />
            <span>
              <strong>Deep answers</strong>
              <small>Ask for a second reasoning pass when you want extra checking.</small>
            </span>
          </label>

          {settings.connection !== "offline" && (
            <div className="settings-actions">
              <button className="btn btn-secondary" type="button" onClick={() => void runTest()} disabled={testing}>
                {testing ? "Checking…" : "Test connection"}
              </button>
              {testResult && <p className="test-result" role="status">{testResult}</p>}
            </div>
          )}
        </section>

        <section className="card settings-card">
          <div className="appearance-row">
            <div>
              <h2>Appearance</h2>
              <p>{theme === "dark" ? "Dark" : "Light"} theme is active and saved on this device.</p>
            </div>
            <button className="btn btn-secondary" type="button" onClick={toggleTheme}>
              <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
              Use {theme === "dark" ? "light" : "dark"} theme
            </button>
          </div>
        </section>

        <section className="card settings-card">
          <h2>Your data</h2>
          <p className="settings-description">Progress, notes and preferences stay in this browser.</p>
          <button
            className="btn btn-ghost danger"
            type="button"
            onClick={() => {
              if (window.confirm("Delete all TutorTwin progress, imported papers and settings on this device?")) {
                clearStudyData();
              }
            }}
          >
            <Icon name="trash" size={15} /> Delete local data
          </button>

          <details className="advanced-details developer-details">
            <summary>Build and mobile commands</summary>
            <p>TutorTwin is a static web app and is ready for Capacitor when you need an APK.</p>
            <pre className="code-block">{`npm run build
npm run cap:add-android
npm run cap:sync`}</pre>
          </details>
        </section>
      </div>
    </section>
  );
}