import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToString } from "react-dom/server";
import { CHARACTERS, CHARACTER_MOODS, characterFor, normalizeCharacterId } from "./character-data";
import { CharacterAvatar } from "./StudyCharacters";
import { normalizeLearningPreferences } from "../learning/learning-preferences";

describe("study companions", () => {
  it("defines three distinct original characters with complete palettes", () => {
    expect(CHARACTERS.map((character) => character.id)).toEqual(["milo", "nori", "bit"]);
    for (const character of CHARACTERS) {
      expect(character.name).toBeTruthy();
      expect(character.role).toBeTruthy();
      expect(Object.values(character.palette)).toHaveLength(4);
    }
    expect(characterFor("unknown").id).toBe("milo");
    expect(normalizeCharacterId("nori")).toBe("nori");
    expect(normalizeCharacterId("bad-id")).toBe("milo");
  });

  it("renders every expression as labelled, self-contained vector artwork", () => {
    for (const character of CHARACTERS) {
      for (const mood of CHARACTER_MOODS) {
        const html = renderToString(
          <CharacterAvatar character={character.id} mood={mood} title={`${character.name} ${mood}`} />
        );
        expect(html).toContain(`character-avatar-${mood}`);
        expect(html).toContain("<svg");
        expect(html).toContain(`aria-label="${character.name} ${mood}"`);
        expect(html).toContain("--character-primary");
      }
    }
  });

  it("persists only valid companion choices", () => {
    expect(normalizeLearningPreferences({ companion: "bit" }).companion).toBe("bit");
    expect(normalizeLearningPreferences({ companion: "random" }).companion).toBe("milo");
    expect(normalizeLearningPreferences({ companion: "nori", dailyGoalXp: 50 }).dailyGoalXp).toBe(50);
  });

  it("ships an importable character sheet and standalone editable SVGs", () => {
    for (const name of ["tutortwin-character-sheet.svg", ...CHARACTERS.map((character) => `${character.id}.svg`)]) {
      const svg = readFileSync(resolve(process.cwd(), "public/characters", name), "utf8");
      expect(svg).toContain("<svg");
      expect(svg).toContain("TutorTwin");
      expect(svg).not.toContain("var(--character-");
    }
    const sheet = readFileSync(resolve(process.cwd(), "public/characters/tutortwin-character-sheet.svg"), "utf8");
    for (const character of CHARACTERS) {
      for (const mood of CHARACTER_MOODS) expect(sheet).toContain(`id="${character.id}-${mood}"`);
    }
  });
});
