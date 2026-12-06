import { useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { useTheme } from "../../state/ThemeContext";
import { useStudyData } from "../../state/StudyDataContext";
import {
  CUSTOM_PROVIDERS,
  FREE_PROVIDERS,
  connectionLabel,
  customPresetFor,
  freeProviderFor,
  gatewayAvailable,
  type ConnectionMode,
} from "./ai-settings";
import { testConnection } from "../tutor/tutor.service";
import { testGateway } from "../tutor/gateway";

const CONNECTION_OPTIONS: { id: ConnectionMode; title: string; description: string; available: boolean }[] = [
  {
    id: "gateway",
    title: "Rust gateway",
    description: gatewayAvailable ? "Server-managed providers and concurrency." : "Set VITE_TUTORTWIN_GATEWAY_URL to enable.",
    available: gatewayAvailable,
  },
  {
    id: "free",
    title: "Free online",
    description: "Anonymous public endpoint. No account, key or setup.",
    available: true,
  },
  {
    id: "offline",
    title: "Offline only",
    description: "Use the built-in curriculum. No network requests.",
    available: true,
  },
  {
    id: "custom",
    title: "Private provider",
    description: "Your own OpenAI-compatible endpoint or local server.",
    available: true,
  },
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
      setTestResult(settings.connection === "gateway" ? await testGateway() : await testConnection(settings));
    } catch (error) {
      setTestResult(error instanceof Error ? error.message : String(error));
    } finally {
      setTesting(false);
    }
  }

  return (
    <section className="page narrow">
      <div className="section-head">
        <div>
          <h2>Settings</h2>
          <p className="muted">Choose how the tutor connects. Free online is the default; private keys are optional.</p>
        </div>
      </div>

      <div className="card panel-block">
        <h3>Tutor connection</h3>
        <div className="connection-grid" role="radiogroup" aria-label="Tutor connection">
          {CONNECTION_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={settings.connection === option.id}
              className={`connection-option ${settings.connection === option.id ? "active" : ""}`}
              disabled={!option.available}
              onClick={() => setConnection(option.id)}
            >
              <span className="connection-radio" />
              <strong>{option.title}</strong>
              <small>{option.description}</small>
            </button>
          ))}
        </div>

        {settings.connection === "free" && (
          <div className="provider-details">
            <label className="field-label" htmlFor="freeProvider">Free endpoint</label>
            <select
              id="freeProvider"
              className="select-full"
              value={settings.freeProviderId}
              onChange={(event) => setSettings((current) => ({ ...current, freeProviderId: event.target.value }))}
            >
              {FREE_PROVIDERS.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
            </select>
            <div className="notice">
              <Icon name="globe" size={18} />
              <div>
                <strong>{free.name}</strong>
                <p>{free.description}</p>
                <p>{free.rateLimitNote}</p>
                <p>Questions and retrieved passages are sent to this public service. Do not include personal information.</p>
                <a href="https://github.com/pollinations/pollinations/blob/master/APIDOCS.md" target="_blank" rel="noreferrer">
                  Read the official endpoint documentation <Icon name="arrow-right" size={13} />
                </a>
              </div>
            </div>
          </div>
        )}

        {settings.connection === "gateway" && (
          <div className="notice">
            <Icon name="shield" size={18} />
            <div>
              <strong>Server-managed provider access</strong>
              <p>
                The Rust gateway handles async requests, provider health, failover and private keys.
                No provider credentials are sent to or stored in this browser.
              </p>
            </div>
          </div>
        )}

        {settings.connection === "offline" && (
          <div className="notice">
            <Icon name="shield" size={18} />
            <div>
              <strong>Private by default</strong>
              <p>Questions are answered only from the built-in curriculum and your imported documents.</p>
            </div>
          </div>
        )}

        {settings.connection === "custom" && (
          <div className="provider-details">
            <label className="field-label" htmlFor="provider">Provider preset</label>
            <select
              id="provider"
              className="select-full"
              value={settings.custom.providerId}
              onChange={(event) => applyCustomPreset(event.target.value)}
            >
              {CUSTOM_PROVIDERS.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
            </select>
            <p className="muted small-note">{customPreset.hint}</p>

            <label className="field-label" htmlFor="baseUrl">Base URL</label>
            <input
              id="baseUrl"
              className="input-full"
              type="url"
              value={settings.custom.baseUrl}
              onChange={(event) => setSettings((current) => ({ ...current, custom: { ...current.custom, baseUrl: event.target.value } }))}
            />

            <label className="field-label" htmlFor="apiKey">
              API key {customPreset.requiresKey ? "" : "(optional)"}
            </label>
            <input
              id="apiKey"
              className="input-full"
              type="password"
              autoComplete="off"
              placeholder={customPreset.requiresKey ? "Enter your provider key" : "Leave blank for local servers"}
              value={settings.custom.apiKey}
              onChange={(event) => setSettings((current) => ({ ...current, custom: { ...current.custom, apiKey: event.target.value } }))}
            />
            <p className="muted small-note">
              Prototype keys are stored in this browser. For a public deployment, use a server-side proxy so provider keys never ship to clients.
            </p>

            <div className="two-col">
              <div>
                <label className="field-label" htmlFor="fastModel">Layer 1 · fast model</label>
                <input
                  id="fastModel"
                  className="input-full"
                  value={settings.custom.fastModel}
                  onChange={(event) => setSettings((current) => ({ ...current, custom: { ...current.custom, fastModel: event.target.value } }))}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="reasoningModel">Layer 2 · reasoning model</label>
                <input
                  id="reasoningModel"
                  className="input-full"
                  value={settings.custom.reasoningModel}
                  onChange={(event) => setSettings((current) => ({ ...current, custom: { ...current.custom, reasoningModel: event.target.value } }))}
                />
              </div>
            </div>
          </div>
        )}

        <label className="switch-row">
          <input
            type="checkbox"
            checked={settings.deepMode}
            onChange={(event) => setSettings((current) => ({ ...current, deepMode: event.target.checked }))}
          />
          <span>
            <strong>Deep Mode</strong> — request a second reasoning pass for every answer.
            {settings.connection === "free" && " Free public cooldowns may cause the second pass to fall back to Layer 1."}
          </span>
        </label>

        <div className="lesson-actions">
          {settings.connection !== "offline" && (
            <button className="btn btn-primary" type="button" onClick={() => void runTest()} disabled={testing}>
              {testing ? "Checking…" : "Test connection"}
            </button>
          )}
          <span className={`api-pill ${settings.connection !== "offline" ? "on" : ""}`}>
            <span className="status-dot" />
            {connectionLabel(settings)}
          </span>
        </div>
        {testResult && <p className="test-result" role="status">{testResult}</p>}
      </div>

      <div className="card panel-block">
        <h3>Appearance</h3>
        <div className="appearance-row">
          <div>
            <strong>{theme === "dark" ? "Dark theme" : "Light theme"}</strong>
            <p className="muted">Dark is the default. Your preference is saved on this device.</p>
          </div>
          <button className="btn btn-ghost" type="button" onClick={toggleTheme}>
            <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
            Switch to {theme === "dark" ? "light" : "dark"}
          </button>
        </div>
      </div>

      <div className="card panel-block">
        <h3>Online deployment</h3>
        <p className="muted">
          The production build is a static site. Deploy <code>dist/</code> to your web host, then add
          authentication, cloud sync and a server-side AI proxy as the product grows.
        </p>
        <pre className="code-block">npm run build</pre>
      </div>

      <div className="card panel-block">
        <h3>Mobile packaging — later</h3>
        <p className="muted">
          The web product is the priority. Capacitor is already configured, so Android packaging can
          reuse this codebase once the online experience is validated.
        </p>
        <pre className="code-block">{`npm run cap:add-android
npm run cap:sync
npm run cap:open`}</pre>
      </div>

      <div className="card panel-block danger-zone">
        <h3>Data</h3>
        <p className="muted">Progress, imported papers and provider settings are stored in this browser.</p>
        <button
          className="btn btn-ghost danger"
          type="button"
          onClick={() => {
            if (window.confirm("Delete all TutorTwin data on this device, including progress, papers and settings?")) {
              clearStudyData();
            }
          }}
        >
          <Icon name="trash" size={15} /> Delete all local data
        </button>
      </div>
    </section>
  );
}
