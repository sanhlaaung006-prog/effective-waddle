import { ALL_TOPICS } from "../../data/curriculum";

export interface FlashCard {
  id: string;
  subject: string;
  topic: string;
  front: string;
  back: string;
}

export function buildDeck(subjectId: string): FlashCard[] {
  const pool = ALL_TOPICS.filter(({ subject }) => subjectId === "all" || subject.id === subjectId);
  return pool.flatMap(({ subject, topic }) => [
    ...topic.keyPoints.map((point, index) => ({
      id: `${topic.id}-kp${index}`,
      subject: subject.name,
      topic: topic.title,
      front: `${topic.title} — key idea ${index + 1}`,
      back: point,
    })),
    ...topic.formulas.map((formula, index) => ({
      id: `${topic.id}-f${index}`,
      subject: subject.name,
      topic: topic.title,
      front: `${topic.title} — must-know formula`,
      back: formula,
    })),
  ]);
}

export function shuffleDeck(cards: FlashCard[]): FlashCard[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
