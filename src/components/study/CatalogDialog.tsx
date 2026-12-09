import { useEffect, useMemo, useRef, useState } from "react";
import { SUBJECTS, type ExamBoard, type Subject, type Topic } from "../../data/curriculum";
import { Icon, SubjectIcon } from "../ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";
import { ExamBoardSwitch, findSubject } from "./StudyCatalog";

interface CatalogDialogProps {
  open: boolean;
  title: string;
  mode: "topic" | "subject";
  currentSubjectId?: string;
  allowAll?: boolean;
  onClose: () => void;
  onSelectTopic?: (topic: Topic, subject: Subject) => void;
  onSelectSubject?: (subjectId: string) => void;
}

/** A small, two-step catalogue: choose a subject, then choose a topic. No dense descriptions. */
export function CatalogDialog({
  open,
  title,
  mode,
  currentSubjectId,
  allowAll = false,
  onClose,
  onSelectTopic,
  onSelectSubject,
}: CatalogDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { completed } = useStudyData();
  const initialSubject = findSubject(currentSubjectId);
  const [board, setBoard] = useState<ExamBoard>(initialSubject?.board ?? "IGCSE");
  const [subjectId, setSubjectId] = useState(initialSubject?.id ?? SUBJECTS[0].id);

  const subjects = useMemo(() => SUBJECTS.filter((subject) => subject.board === board), [board]);
  const selectedSubject = findSubject(subjectId) ?? subjects[0] ?? SUBJECTS[0];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const subject = findSubject(currentSubjectId);
    if (subject) {
      setBoard(subject.board);
      setSubjectId(subject.id);
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [currentSubjectId, open]);

  function changeBoard(next: ExamBoard) {
    setBoard(next);
    const first = SUBJECTS.find((subject) => subject.board === next);
    if (first) setSubjectId(first.id);
  }

  function chooseSubject(subject: Subject) {
    if (mode === "subject") {
      onSelectSubject?.(subject.id);
      onClose();
      return;
    }
    setSubjectId(subject.id);
  }

  return (
    <dialog
      ref={dialogRef}
      className="catalog-dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="catalog-dialog-inner">
        <header className="catalog-dialog-head">
          <div>
            <p className="eyebrow">STUDY CATALOGUE</p>
            <h2>{title}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close catalogue">
            <Icon name="plus" size={18} className="close-icon" />
          </button>
        </header>

        <ExamBoardSwitch value={board} onChange={changeBoard} />

        <div className={`catalog-dialog-grid ${mode === "subject" ? "subject-only" : ""}`}>
          <div className="catalog-subject-list" aria-label="Subjects">
            {mode === "subject" && allowAll && (
              <button
                type="button"
                className={`catalog-subject-button ${currentSubjectId === "all" ? "active" : ""}`}
                onClick={() => {
                  onSelectSubject?.("all");
                  onClose();
                }}
              >
                <span className="catalog-subject-icon all"><Icon name="cards" size={18} /></span>
                <span>All subjects</span>
              </button>
            )}
            {subjects.map((subject) => (
              <button
                key={subject.id}
                type="button"
                className={`catalog-subject-button ${selectedSubject.id === subject.id ? "active" : ""}`}
                onClick={() => chooseSubject(subject)}
              >
                <span className="catalog-subject-icon" style={{ "--subject-color": subject.color } as React.CSSProperties}>
                  <SubjectIcon name={subject.icon} size={18} />
                </span>
                <span>{subject.name}</span>
                {mode === "topic" && <Icon name="arrow-right" size={14} />}
              </button>
            ))}
          </div>

          {mode === "topic" && (
            <div className="catalog-topic-list" aria-label={`${selectedSubject.name} topics`}>
              <p className="catalog-list-label">{selectedSubject.name}</p>
              {selectedSubject.topics.map((topic, index) => (
                <button
                  key={topic.id}
                  type="button"
                  className="catalog-topic-button"
                  onClick={() => {
                    onSelectTopic?.(topic, selectedSubject);
                    onClose();
                  }}
                >
                  <span className={`catalog-topic-number ${completed[topic.id] ? "done" : ""}`}>
                    {completed[topic.id] ? <Icon name="check" size={14} /> : index + 1}
                  </span>
                  <span>{topic.title}</span>
                  <Icon name="arrow-right" size={14} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}