import { useState } from "react";
import { SUBJECTS } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";
import { buildDeck, shuffleDeck } from "./deck";

export function FlashcardsPage() {
  const { knownCards, knownCount, toggleKnownCard } = useStudyData();
  const [deckSubject, setDeckSubject] = useState("all");
  const [deck, setDeck] = useState(() => buildDeck("all"));
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = deck[cardIndex];

  function resetDeck(subjectId: string, shuffle = false) {
    const next = buildDeck(subjectId);
    setDeck(shuffle ? shuffleDeck(next) : next);
    setCardIndex(0);
    setFlipped(false);
  }

  return (
    <section className="page narrow">
      <div className="section-head">
        <div>
          <h2>Flashcards</h2>
          <p className="muted">Select a card to flip it. Mark what you know to track revision.</p>
        </div>
      </div>

      <div className="card-controls">
        <select
          className="select-inline"
          value={deckSubject}
          onChange={(event) => {
            setDeckSubject(event.target.value);
            resetDeck(event.target.value);
          }}
          aria-label="Deck subject"
        >
          <option value="all">All subjects</option>
          {SUBJECTS.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
        </select>
        <button className="btn btn-ghost btn-small" type="button" onClick={() => resetDeck(deckSubject, true)}>
          <Icon name="shuffle" size={15} /> Shuffle
        </button>
        <span className="muted">
          {deck.length ? `${cardIndex + 1} / ${deck.length}` : "0"} · known: {knownCount}
        </span>
      </div>

      {card ? (
        <>
          <button
            type="button"
            className={`flashcard ${flipped ? "flipped" : ""}`}
            onClick={() => setFlipped((current) => !current)}
            aria-label="Flip flashcard"
            aria-pressed={flipped}
          >
            <span className="fc-tag">{card.subject} · {card.topic}</span>
            <span className="fc-body" key={flipped ? "back" : "front"}>{flipped ? card.back : card.front}</span>
            <span className="fc-hint">{flipped ? "Select to see the question" : "Select to reveal the answer"}</span>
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
              className={`btn ${knownCards[card.id] ? "btn-primary" : "btn-ghost"}`}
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
        <p className="muted">No cards in this deck yet.</p>
      )}
    </section>
  );
}
