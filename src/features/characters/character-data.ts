export type CharacterId = "milo" | "nori" | "bit";
export type CharacterMood = "idle" | "happy" | "thinking" | "focused" | "wave" | "celebrate";

export interface CharacterPalette {
  ink: string;
  primary: string;
  soft: string;
  paper: string;
}

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  role: string;
  tagline: string;
  description: string;
  palette: CharacterPalette;
}

export const CHARACTER_MOODS: CharacterMood[] = [
  "idle",
  "wave",
  "thinking",
  "focused",
  "happy",
  "celebrate",
];

export const CHARACTER_SHEET_PATH = "/characters/tutortwin-character-sheet.svg";

export const CHARACTERS: CharacterDefinition[] = [
  {
    id: "milo",
    name: "Milo",
    role: "Learning guide",
    tagline: "A calm nudge toward the next useful step.",
    description: "Keeps the next step clear and celebrates real progress.",
    palette: {
      ink: "#312e51",
      primary: "#7367d9",
      soft: "#dcd7fa",
      paper: "#fffdf8",
    },
  },
  {
    id: "nori",
    name: "Nori",
    role: "Mathematics companion",
    tagline: "Numbers, patterns and problems without the panic.",
    description: "Makes numbers, patterns and problem-solving feel approachable.",
    palette: {
      ink: "#173f3c",
      primary: "#22877c",
      soft: "#c8ebe3",
      paper: "#fffdf5",
    },
  },
  {
    id: "bit",
    name: "Bit",
    role: "Computing companion",
    tagline: "Big problems, broken into friendly little steps.",
    description: "Breaks big problems into small, logical steps.",
    palette: {
      ink: "#513426",
      primary: "#c56d3c",
      soft: "#f5d8bd",
      paper: "#fffaf1",
    },
  },
];

export function normalizeCharacterId(value: unknown): CharacterId {
  return CHARACTERS.some((character) => character.id === value) ? value as CharacterId : "milo";
}

export function characterFor(id: unknown): CharacterDefinition {
  const normalized = normalizeCharacterId(id);
  return CHARACTERS.find((character) => character.id === normalized) ?? CHARACTERS[0];
}
