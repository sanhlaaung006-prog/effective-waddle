import { useState } from "react";
import type { AssessmentQuestion, QuestionResponse } from "../../data/curriculum-registry";
import type { EvaluationResult } from "../../lib/assessment/evaluator";
import { correctAnswerLabel } from "../../lib/assessment/evaluator";
import { Icon } from "../ui/Icon";
import { useLearningData } from "../../features/learning/LearningDataContext";
import { characterFor } from "../../features/characters/character-data";
import { CharacterAvatar } from "../../features/characters/StudyCharacters";

interface QuestionRendererProps {
  question: AssessmentQuestion;
  value: QuestionResponse | null;
  onChange: (response: QuestionResponse) => void;
  disabled?: boolean;
  evaluation?: EvaluationResult | null;
}

export function QuestionRenderer({
  question,
  value,
  onChange,
  disabled = false,
  evaluation = null,
}: QuestionRendererProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  function optionState(index: number, selected: boolean): string {
    if (!evaluation) return selected ? "selected" : "";
    if (question.type === "multiple-choice" && index === question.correctIndex) return "correct";
    if (question.type === "multiple-select" && question.correctIndices.includes(index)) return "correct";
    return selected ? "wrong" : "";
  }

  if (question.type === "multiple-choice") {
    const selectedIndex = value?.type === "multiple-choice" ? value.index : null;
    return (
      <div className="assessment-options" role="radiogroup" aria-label="Answer options">
        {question.options.map((option, index) => {
          const selected = selectedIndex === index;
          return (
            <button
              key={`${question.id}-${index}`}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`option ${optionState(index, selected)}`}
              onClick={() => onChange({ type: "multiple-choice", index })}
              disabled={disabled}
            >
              <span className="opt-letter">{"ABCD"[index]}</span>
              <span>{option}</span>
              {evaluation && index === question.correctIndex && <Icon name="check" size={16} />}
              {evaluation && selected && index !== question.correctIndex && <Icon name="x" size={16} />}
            </button>
          );
        })}
      </div>
    );
  }

  if (question.type === "multiple-select") {
    const selected = value?.type === "multiple-select" ? value.indices : [];
    return (
      <div className="assessment-options" aria-label="Select all that apply">
        <p className="field-help">Select every correct answer.</p>
        {question.options.map((option, index) => {
          const isSelected = selected.includes(index);
          return (
            <button
              key={`${question.id}-${index}`}
              type="button"
              aria-pressed={isSelected}
              className={`option ${optionState(index, isSelected)}`}
              onClick={() => {
                const indices = isSelected
                  ? selected.filter((item) => item !== index)
                  : [...selected, index].sort((a, b) => a - b);
                onChange({ type: "multiple-select", indices });
              }}
              disabled={disabled}
            >
              <span className="opt-letter">{isSelected ? "✓" : "+"}</span>
              <span>{option}</span>
              {evaluation && question.correctIndices.includes(index) && <Icon name="check" size={16} />}
              {evaluation && isSelected && !question.correctIndices.includes(index) && <Icon name="x" size={16} />}
            </button>
          );
        })}
      </div>
    );
  }

  if (question.type === "true-false") {
    const selected = value?.type === "true-false" ? value.value : null;
    return (
      <div className="true-false-grid" role="radiogroup" aria-label="True or false">
        {[true, false].map((choice) => (
          <button
            key={String(choice)}
            type="button"
            role="radio"
            aria-checked={selected === choice}
            className={`option ${selected === choice ? "selected" : ""} ${evaluation && question.correctAnswer === choice ? "correct" : ""} ${evaluation && selected === choice && question.correctAnswer !== choice ? "wrong" : ""}`}
            onClick={() => onChange({ type: "true-false", value: choice })}
            disabled={disabled}
          >
            <span>{choice ? "True" : "False"}</span>
            {evaluation && question.correctAnswer === choice && <Icon name="check" size={16} />}
            {evaluation && selected === choice && question.correctAnswer !== choice && <Icon name="x" size={16} />}
          </button>
        ))}
      </div>
    );
  }

  if (question.type === "numeric") {
    return (
      <label className="answer-field">
        <span>Your answer{question.unit ? ` (${question.unit})` : ""}</span>
        <input
          className="input-full"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value?.type === "numeric" ? value.value : ""}
          onChange={(event) => onChange({ type: "numeric", value: event.target.value })}
          disabled={disabled}
          placeholder="Number, fraction or expression"
        />
      </label>
    );
  }

  if (question.type === "short-text") {
    return (
      <label className="answer-field">
        <span>Your answer</span>
        <input
          className="input-full"
          type="text"
          autoComplete="off"
          value={value?.type === "short-text" ? value.value : ""}
          onChange={(event) => onChange({ type: "short-text", value: event.target.value })}
          disabled={disabled}
          placeholder="Type a short answer"
        />
      </label>
    );
  }

  if (question.type === "matching") {
    const matches = value?.type === "matching" ? value.matches : question.prompts.map(() => -1);
    return (
      <div className="matching-list">
        {question.prompts.map((prompt, index) => (
          <label key={`${question.id}-match-${index}`} className="matching-row">
            <span>{prompt}</span>
            <select
              className="select-full"
              value={matches[index] ?? -1}
              onChange={(event) => {
                const next = [...matches];
                next[index] = Number(event.target.value);
                onChange({ type: "matching", matches: next });
              }}
              disabled={disabled}
            >
              <option value={-1}>Choose a match</option>
              {question.options.map((option, optionIndex) => (
                <option key={option} value={optionIndex}>{option}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
    );
  }

  const order = value?.type === "ordering" ? value.order : question.items.map((_, index) => index);
  function reorder(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return;
    const next = [...order];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange({ type: "ordering", order: next });
  }
  function move(index: number, direction: -1 | 1) {
    reorder(index, index + direction);
  }

  return (
    <ol className="ordering-list" aria-label="Reorder the steps">
      {order.map((itemIndex, index) => (
        <li
          key={`${question.id}-order-${itemIndex}`}
          className={dragIndex === index ? "dragging" : ""}
          draggable={!disabled}
          onDragStart={(event) => {
            setDragIndex(index);
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", String(index));
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const from = dragIndex ?? Number(event.dataTransfer.getData("text/plain"));
            reorder(from, index);
            setDragIndex(null);
          }}
          onDragEnd={() => setDragIndex(null)}
        >
          <span className="drag-handle" aria-hidden="true">⠿</span>
          <span className="opt-letter">{index + 1}</span>
          <span>{question.items[itemIndex]}</span>
          <span className="ordering-controls">
            <button type="button" className="icon-button" onClick={() => move(index, -1)} disabled={disabled || index === 0} aria-label="Move up">↑</button>
            <button type="button" className="icon-button" onClick={() => move(index, 1)} disabled={disabled || index === order.length - 1} aria-label="Move down">↓</button>
          </span>
        </li>
      ))}
    </ol>
  );
}

export function EvaluationFeedback({
  evaluation,
  question,
  showCompanion = false,
}: {
  evaluation: EvaluationResult;
  question: AssessmentQuestion;
  showCompanion?: boolean;
}) {
  const { preferences } = useLearningData();
  const companion = characterFor(preferences.companion);
  const mood = evaluation.correct ? "happy" : evaluation.score > 0 ? "focused" : "thinking";
  return (
    <div className={`feedback ${evaluation.correct ? "good" : "bad"} ${showCompanion ? "with-companion" : ""}`}>
      {showCompanion && (
        <span className="feedback-character">
          <CharacterAvatar character={companion.id} mood={mood} size={52} />
        </span>
      )}
      <div className="feedback-copy">
        <strong>{evaluation.correct ? "Correct" : evaluation.score > 0 ? "Partly correct" : "Not quite"}</strong>
        <p>{evaluation.feedback}</p>
        {!evaluation.correct && <p>Correct answer: <strong>{correctAnswerLabel(question)}</strong></p>}
      </div>
    </div>
  );
}
