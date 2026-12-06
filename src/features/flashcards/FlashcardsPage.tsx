import { useState } from "react";
import { SUBJECTS } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { CatalogDialog } from "../../components/study/CatalogDialog";
import { useStudyData } from "../../state/StudyDataContext";
import { buildDeck, shuffleDeck } from "./deck";

export function FlashcardsPage() {
  const { knownCards, knownCount, toggleKnownCard } = useStudyData();
  const [deckSubject, setDeckSubject] = useState("all");
  const [deck, setDeck] = useState(() => buildDeck("all"));
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const card = deck[cardIndex];

  function resetDeck(subjectId: string, shuffle = false) {
    const next = buildDeck(subjectId);
    setDeck(shuffle ? shuffleDeck(next) : next);
    setCardIndex(0);
    setFlipped(false);
  }

  const deckLabel = deckSubject === "all"
    ? "All subjects"
    : SUBJECTS.find((subject) => subject.id === deckSubject)?.name ?? "Study deck";
  const progress = deck.length ? Math.round(((cardIndex + 1) / deck.length) * 100) : 0;

  return (
    <section className="page flashcards-page">
      <PageHeader
        eyebrow="REVIEW"
        title="A few cards. One clear idea."
        description="Flip a card, check yourself, then mark what you know."
        action={
          <button className="btn btn-secondary" type="button" onClick={() => setPickerOpen(true)}>
            {deckLabel} <Icon name="arrow-right" size={15} />
          </button>
        }
      />

      <div className="card-controls">
        <span>{deck.length ? `Card ${cardIndex + 1} of ${deck.length}` : "No cards"}</span>
        <span className="control-divider" />
        <span>{knownCount} marked as known</span>
        <button className="text-link" type="button" onClick={() => resetDeck(deckSubject, true)}>
          <Icon name="shuffle" size={14} /> Shuffle
        </button>
      </div>

      <div className="progress-track card-progress"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>

      {card ? (
        <>
          <button
            type="button"
            className={`flashcard ${flipped ? "flipped" : ""}`}
            onClick={() => setFlipped((current) => !current)}
            aria-label={flipped ? "Show question" : "Reveal answer"}
            aria-pressed={flipped}
          >
            <span className="flashcard-inner">
              <span className="flashcard-face flashcard-front" aria-hidden={flipped}>
                <span className="fc-tag">{card.subject} · {card.topic}</span>
                <span className="fc-body">{card.front}</span>
                <span className="fc-hint">Tap to reveal the answer</span>
              </span>
              <span className="flashcard-face flashcard-back" aria-hidden={!flipped}>
                <span className="fc-tag">Answer</span>
                <span className="fc-body">{card.back}</span>
                <span className="fc-hint">Tap to see the question</span>
              </span>
            </span>
          </button>

          <div className="card-nav">
            <button
              className="btn btn-ghost"
              type="button"
              disabled={cardIndex === 0}
              onClick={() => {
                setCardIndex((current) => Math.max(0, current - 1));
                setFlipped(false);
              }}
            >
              <Icon name="arrow-left" size={16} /> Previous
            </button>
            <button
              className={`btn ${knownCards[card.id] ? "btn-primary" : "btn-secondary"}`}
              type="button"
              onClick={() => toggleKnownCard(card.id)}
            >
              {knownCards[card.id] ? <><Icon name="check" size={15} /> Known</> : "Mark as known"}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              disabled={cardIndex >= deck.length - 1}
              onClick={() => {
                setCardIndex((current) => Math.min(deck.length - 1, current + 1));
                setFlipped(false);
              }}
            >
              Next <Icon name="arrow-right" size={16} />
            </button>
          </div>
        </>
      ) : (
        <div className="empty-state card">
          <h2>No cards in this deck yet</h2>
          <button className="btn btn-primary" type="button" onClick={() => setPickerOpen(true)}>Choose a deck</button>
        </div>
      )}

      <CatalogDialog
        open={pickerOpen}
        title="Choose a deck"
        mode="subject"
        allowAll
        currentSubjectId={deckSubject}
        onClose={() => setPickerOpen(false)}
        onSelectSubject={(subjectId) => {
          setDeckSubject(subjectId);
          resetDeck(subjectId);
        }}
      />
    </section>
  );
}