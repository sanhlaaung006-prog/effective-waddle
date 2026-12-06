import type { ReactNode } from "react";
import { SUBJECTS, subjectProgress, type ExamBoard, type Subject, type Topic } from "../../data/curriculum";
import { useStudyData } from "../../state/StudyDataContext";
import { Icon, SubjectIcon } from "../ui/Icon";

const TAGLINES: Record<string, string> = {
  "igcse-maths": "Numbers, algebra and geometry",
  "igcse-cs": "Algorithms, programming and systems",
  "igcse-physics": "Motion, energy and electricity",
  "igcse-chemistry": "Atoms, bonding and reactions",
  "ged-maths": "Everyday maths and word problems",
  "ged-science": "Life, physical and earth science",
  "ged-rla": "Reading, writing and analysis",
};

export function ExamBoardSwitch({
  value,
  onChange,
}: {
  value: ExamBoard;
  onChange: (board: ExamBoard) => void;
}) {
  return (
    <div className="segmented" aria-label="Exam board">
      {(["IGCSE", "GED"] as ExamBoard[]).map((board) => (
        <button
          key={board}
          type="button"
          className={value === board ? "active" : ""}
          onClick={() => onChange(board)}
          aria-pressed={value === board}
        >
          {board}
        </button>
      ))}
    </div>
  );
}

export function SubjectGrid({
  board,
  onSelect,
}: {
  board: ExamBoard;
  onSelect: (subject: Subject) => void;
}) {
  const { completed } = useStudyData();
  const subjects = SUBJECTS.filter((subject) => subject.board === board);

  return (
    <div className="subject-grid">
      {subjects.map((subject, index) => {
        const percent = subjectProgress(subject, completed);
        return (
          <button
            key={subject.id}
            type="button"
            className="subject-card"
            style={{
              "--subject-color": subject.color,
              "--stagger": `${index * 55}ms`,
            } as React.CSSProperties}
            onClick={() => onSelect(subject)}
            aria-label={`${subject.name}, ${subject.topics.length} topics, ${percent}% complete`}
          >
            <span className="subject-watermark" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <span className="subject-card-top">
              <span className="subject-icon"><SubjectIcon name={subject.icon} size={22} /></span>
              <span className="subject-arrow"><Icon name="arrow-right" size={17} /></span>
            </span>
            <span className="subject-card-copy">
              <strong>{subject.name}</strong>
              <small>{TAGLINES[subject.id] ?? subject.code}</small>
            </span>
            <span className="subject-card-meta">
              <span>{subject.topics.length} topics</span>
              <span>{percent > 0 ? `${percent}% complete` : "Start here"}</span>
            </span>
            <span className="subject-progress" aria-hidden="true">
              <span style={{ width: `${percent}%` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function TopicChoiceGrid({
  subject,
  onSelect,
  action = "Start",
}: {
  subject: Subject;
  onSelect: (topic: Topic) => void;
  action?: string;
}) {
  const { completed, quizBest } = useStudyData();

  return (
    <div className="topic-choice-grid">
      {subject.topics.map((topic, index) => {
        const done = Boolean(completed[topic.id]);
        return (
          <button key={topic.id} type="button" className="topic-choice" onClick={() => onSelect(topic)}>
            <span className={`topic-choice-index ${done ? "done" : ""}`}>
              {done ? <Icon name="check" size={16} /> : String(index + 1).padStart(2, "0")}
            </span>
            <span className="topic-choice-copy">
              <strong>{topic.title}</strong>
              <small>
                {topic.quiz.length} quick questions
                {quizBest[topic.id] !== undefined ? ` · Best ${quizBest[topic.id]}%` : ""}
              </small>
            </span>
            <span className="topic-choice-action">
              {done ? "Review" : action}
              <Icon name="arrow-right" size={15} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function findSubject(subjectId?: string): Subject | undefined {
  return SUBJECTS.find((subject) => subject.id === subjectId);
}

export function findTopic(topicId?: string): { subject: Subject; topic: Topic } | undefined {
  for (const subject of SUBJECTS) {
    const topic = subject.topics.find((item) => item.id === topicId);
    if (topic) return { subject, topic };
  }
  return undefined;
}