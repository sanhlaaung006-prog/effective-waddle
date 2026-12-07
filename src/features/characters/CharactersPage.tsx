import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { useLearningData } from "../learning/LearningDataContext";
import { useToast } from "../../state/ToastContext";
import {
  CHARACTERS,
  CHARACTER_MOODS,
  CHARACTER_SHEET_PATH,
  characterFor,
  type CharacterId,
  type CharacterMood,
} from "./character-data";
import { CharacterAvatar } from "./StudyCharacters";

const MOOD_COPY: Record<CharacterMood, { label: string; note: string }> = {
  idle: { label: "Ready", note: "Listening" },
  wave: { label: "Hello", note: "Starting a lesson" },
  thinking: { label: "Thinking", note: "Working it out" },
  focused: { label: "Focused", note: "Deep practice" },
  happy: { label: "Correct", note: "Good reasoning" },
  celebrate: { label: "Milestone", note: "Real progress" },
};

function downloadText(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function characterSvgPath(id: CharacterId) {
  return `/characters/${id}.svg`;
}

export function CharactersPage() {
  const { preferences, setPreferences } = useLearningData();
  const { notify } = useToast();
  const [previewId, setPreviewId] = useState<CharacterId>(preferences.companion);
  const preview = characterFor(previewId);
  const selectedIsPreview = preferences.companion === previewId;

  const castJson = useMemo(() => JSON.stringify({
    version: 1,
    name: "TutorTwin Study Crew",
    originalArtwork: true,
    licence: "Original TutorTwin artwork. Edit and use within this product.",
    source: "Editable SVG vectors; SVG and JSON can be imported into Forma or Figma workflows.",
    characters: CHARACTERS.map((character) => ({
      id: character.id,
      name: character.name,
      role: character.role,
      description: character.description,
      palette: character.palette,
      states: CHARACTER_MOODS,
      svg: characterSvgPath(character.id),
    })),
  }, null, 2), []);

  function choosePreview() {
    setPreferences({ companion: previewId });
    notify(`${preview.name} is now your study companion.`, "success");
  }

  return (
    <section className="page characters-page">
      <PageHeader
        eyebrow="STUDY COMPANIONS"
        title="A study crew with character"
        description="Three original, editable vector companions. Their reactions come from real learning events—answers, hints and milestones—not fake progress."
        action={(
          <a className="btn btn-secondary" href={CHARACTER_SHEET_PATH} download>
            <Icon name="download" size={15} /> Character sheet
          </a>
        )}
      />

      <div className="character-studio">
        <section className="character-roster" aria-label="Choose a character to preview">
          {CHARACTERS.map((character) => {
            const active = character.id === previewId;
            return (
              <button
                key={character.id}
                type="button"
                className={`character-roster-card ${active ? "active" : ""}`}
                onClick={() => setPreviewId(character.id)}
                aria-pressed={active}
              >
                <span className="character-roster-art">
                  <CharacterAvatar character={character.id} mood={active ? "wave" : "idle"} size={82} />
                </span>
                <span className="character-roster-copy">
                  <span className="character-roster-title">
                    <strong>{character.name}</strong>
                    {preferences.companion === character.id && <em>Your buddy</em>}
                  </span>
                  <small>{character.role}</small>
                  <span>{character.tagline}</span>
                </span>
                <span className="character-roster-arrow"><Icon name="arrow-right" size={14} /></span>
              </button>
            );
          })}
        </section>

        <section className="character-preview card" aria-labelledby="character-preview-title">
          <div className="character-preview-head">
            <div>
              <p className="eyebrow">CHARACTER INSPECTOR</p>
              <h2 id="character-preview-title">{preview.name}</h2>
              <p>{preview.role} · {preview.description}</p>
            </div>
            <span className="character-original-tag">Original vector</span>
          </div>

          <div className="character-preview-stage">
            <CharacterAvatar character={preview.id} mood="happy" size={210} />
          </div>

          <div className="character-palette" aria-label={`${preview.name} colour palette`}>
            <span>Palette</span>
            {(Object.entries(preview.palette) as [string, string][]).map(([name, colour]) => (
              <span key={name} className="character-swatch" title={`${name}: ${colour}`}>
                <i style={{ background: colour }} />
                <span>{name}</span>
                <code>{colour}</code>
              </span>
            ))}
          </div>

          <div className="character-preview-actions">
            <button className="btn btn-primary" type="button" onClick={choosePreview} disabled={selectedIsPreview}>
              {selectedIsPreview ? <><Icon name="check" size={15} /> Learning with {preview.name}</> : `Learn with ${preview.name}`}
            </button>
            <a className="btn btn-secondary" href={characterSvgPath(preview.id)} download>
              <Icon name="download" size={15} /> SVG
            </a>
          </div>
        </section>
      </div>

      <section className="expression-section" aria-labelledby="expression-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">EXPRESSION SYSTEM</p>
            <h2 id="expression-title">{preview.name} in the moment</h2>
          </div>
          <span className="section-note">6 states · one visual language</span>
        </div>
        <div className="expression-grid">
          {CHARACTER_MOODS.map((mood) => (
            <article key={mood} className="expression-card">
              <div className="expression-art">
                <CharacterAvatar character={preview.id} mood={mood} size={96} />
              </div>
              <strong>{MOOD_COPY[mood].label}</strong>
              <span>{MOOD_COPY[mood].note}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="character-workflow card">
        <div className="character-workflow-copy">
          <p className="eyebrow">EDITABLE, NOT FLATTENED</p>
          <h2>Built to move into your design workflow</h2>
          <p>
            Every character ships as a standalone SVG with named groups, documented palette tokens and a shared 140 × 140 viewBox.
            Use the sheet as a visual reference and the individual SVGs as clean vector starting points in Forma or Figma.
          </p>
          <div className="character-workflow-actions">
            <a className="btn btn-primary" href={CHARACTER_SHEET_PATH} target="_blank" rel="noreferrer">
              Open vector sheet <Icon name="arrow-right" size={15} />
            </a>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => downloadText("tutortwin-study-crew.json", castJson, "application/json")}
            >
              <Icon name="download" size={15} /> Cast JSON
            </button>
            <Link className="btn btn-ghost" to="/settings">Choose in settings</Link>
          </div>
        </div>
        <div className="character-workflow-note">
          <Icon name="check" size={16} />
          <div>
            <strong>Original product artwork</strong>
            <p>No stock characters, emoji, generated raster images or external character IP.</p>
          </div>
        </div>
      </section>
    </section>
  );
}
