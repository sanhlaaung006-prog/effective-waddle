import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { useStudyData } from "../../state/StudyDataContext";
import { useLearningData } from "../learning/LearningDataContext";
import { useTheme } from "../../state/ThemeContext";
import { exportCurriculumBundle } from "../../data/curriculum-registry";
import { CHARACTERS } from "../characters/character-data";
import { CharacterAvatar } from "../characters/StudyCharacters";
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
  const { preferences, setPreferences, snapshot } = useLearningData();
  const { theme, setTheme } = useTheme();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState("");
  const free = freeProviderFor(settings);
  const customPreset = customPresetFor(settings);

  function downloadJson(filename: string, value: unknown) {
    const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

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
        title="Make OpenStart yours"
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
              checked={settings.cavemanMode}
              onChange={(event) => setSettings((current) => ({ ...current, cavemanMode: event.target.checked }))}
            />
            <span>
              <strong>Caveman explanations</strong>
              <small>Short words, natural language and everyday examples. Turn off for standard academic phrasing.</small>
            </span>
          </label>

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
          <div className="settings-card-head">
            <div>
              <p className="eyebrow">VISUAL SYSTEM</p>
              <h2>Colour with a job to do</h2>
              <p>A playful dark workspace by default, with a bright light theme. Pink leads, while blue, purple, yellow and cyan keep subjects and actions easy to tell apart.</p>
            </div>
            <div className="segmented" aria-label="Colour theme">
              <button type="button" className={theme === "dark" ? "active" : ""} onClick={() => setTheme("dark")} aria-pressed={theme === "dark"}>
                <Icon name="moon" size={13} /> Dark
              </button>
              <button type="button" className={theme === "light" ? "active" : ""} onClick={() => setTheme("light")} aria-pressed={theme === "light"}>
                <Icon name="sun" size={13} /> Light
              </button>
            </div>
          </div>
        </section>

        <section className="card settings-card">
          <div className="settings-card-head">
            <div>
              <p className="eyebrow">STUDY COMPANION</p>
              <h2>Choose your learning buddy</h2>
              <p>Your companion reacts to real answers, smart reviews and milestones.</p>
            </div>
            <Link className="btn btn-ghost" to="/characters">
              Character sheet <Icon name="arrow-right" size={14} />
            </Link>
          </div>
          <div className="companion-options" role="radiogroup" aria-label="Study companion">
            {CHARACTERS.map((character) => (
              <button
                key={character.id}
                type="button"
                role="radio"
                aria-checked={preferences.companion === character.id}
                className={`companion-option ${preferences.companion === character.id ? "active" : ""}`}
                onClick={() => setPreferences({ companion: character.id })}
              >
                <CharacterAvatar character={character.id} mood={preferences.companion === character.id ? "happy" : "idle"} size={72} />
                <span className="companion-option-copy">
                  <strong>{character.name}</strong>
                  <small>{character.role}</small>
                  <span>{character.description}</span>
                </span>
                <span className="connection-radio" />
              </button>
            ))}
          </div>
        </section>

        <section className="card settings-card">
          <div className="settings-card-head">
            <div>
              <p className="eyebrow">LEARNING</p>
              <h2>Daily goal</h2>
              <p>Set a realistic XP target. Only real lesson and question activity earns XP.</p>
            </div>
            <select
              className="select-full compact-select"
              aria-label="Daily XP goal"
              value={preferences.dailyGoalXp}
              onChange={(event) => setPreferences({ dailyGoalXp: Number(event.target.value) })}
            >
              {[10, 20, 30, 50, 80].map((value) => <option key={value} value={value}>{value} XP</option>)}
            </select>
          </div>
          <div className="settings-data-grid">
            <span><strong>{snapshot.attempts.length}</strong> answers</span>
            <span><strong>{Object.keys(snapshot.lessons).length}</strong> lessons</span>
            <span><strong>{Object.keys(snapshot.mistakes).length}</strong> saved mistakes</span>
          </div>
        </section>

        <section className="card settings-card">
          <h2>Your data</h2>
          <p className="settings-description">Progress, notes, chat history and preferences stay in this browser.</p>
          <div className="settings-actions">
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => downloadJson("openstart-learning-record.json", snapshot)}
            >
              <Icon name="file" size={15} /> Export learning record
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => downloadJson("openstart-curriculum-v1.json", exportCurriculumBundle())}
            >
              <Icon name="file" size={15} /> Export curriculum package
            </button>
            <button
              className="btn btn-ghost danger"
              type="button"
              onClick={() => {
                if (window.confirm("Delete all OpenStart progress, chats, imported papers and settings on this device?")) {
                  clearStudyData();
                }
              }}
            >
              <Icon name="trash" size={15} /> Delete local data
            </button>
          </div>

          <details className="advanced-details developer-details">
            <summary>Build and mobile commands</summary>
            <p>Foundation lessons and saved paths work locally. Live university syncing uses the deployed catalogue API; Capacitor can package the same app for Android.</p>
            <pre className="code-block">{`npm run build
npm run cap:add-android
npm run cap:sync`}</pre>
          </details>
        </section>
      </div>
    </section>
  );
}