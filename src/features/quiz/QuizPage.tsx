import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { SUBJECTS, type ExamBoard } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { CatalogDialog } from "../../components/study/CatalogDialog";
import {
  ExamBoardSwitch,
  SubjectGrid,
  TopicChoiceGrid,
  findSubject,
  findTopic,
} from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";

export function QuizPage() {
  const { topicId, subjectId } = useParams();
  if (topicId) return <QuizRunner topicId={topicId} />;
  if (subjectId) return <QuizSubject subjectId={subjectId} />;
  return <QuizPicker />;
}

function QuizPicker() {
  const navigate = useNavigate();
  const [board, setBoard] = useState<ExamBoard>("IGCSE");
  return (
    <section className="page">
      <PageHeader
        eyebrow="PRACTICE"
        title="Choose a quick quiz"
        description="A few questions, instant feedback, and a simple score at the end."
        action={<ExamBoardSwitch value={board} onChange={setBoard} />}
      />
      <SubjectGrid board={board} onSelect={(subject) => navigate(`/quiz/subject/${subject.id}`)} />
    </section>
  );
}

function QuizSubject({ subjectId }: { subjectId: string }) {
  const navigate = useNavigate();
  const subject = findSubject(subjectId);
  if (!subject) {
    return (
      <section className="page narrow">
        <div className="empty-state card">
          <h2>Subject not found</h2>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/quiz")}>Choose a subject</button>
        </div>
      </section>
    );
  }
  return (
    <section className="page">
      <button className="back-link" type="button" onClick={() => navigate("/quiz")}>
        <Icon name="arrow-left" size={15} /> All subjects
      </button>
      <PageHeader
        eyebrow={subject.board}
        title={`${subject.name} quizzes`}
        description="Pick a topic. You can retry as often as you like."
      />
      <TopicChoiceGrid
        subject={subject}
        action="Start"
        onSelect={(topic) => navigate(`/quiz/${topic.id}`)}
      />
    </section>
  );
}

function QuizRunner({ topicId }: { topicId: string }) {
  const navigate = useNavigate();
  const { quizBest, recordQuiz } = useStudyData();
  const entry = findTopic(topicId);
  const quizEntry = entry ?? { subject: SUBJECTS[0], topic: SUBJECTS[0].topics[0] };
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const question = quizEntry.topic.quiz[index];
  const total = quizEntry.topic.quiz.length;

  useEffect(() => {
    setIndex(0);
    setChosen(null);
    setScore(0);
    setDone(false);
  }, [quizEntry.topic.id]);

  function reset() {
    setIndex(0);
    setChosen(null);
    setScore(0);
    setDone(false);
  }

  function answer(optionIndex: number) {
    if (chosen !== null || !question) return;
    setChosen(optionIndex);
    if (optionIndex === question.answer) setScore((current) => current + 1);
  }

  function next() {
    if (!question) return;
    if (index + 1 >= total) {
      recordQuiz(quizEntry.topic.id, Math.round((score / total) * 100));
      setDone(true);
      return;
    }
    setIndex((current) => current + 1);
    setChosen(null);
  }

  return (
    <section className="page quiz-page">
      <button className="quiz-topic-switcher" type="button" onClick={() => setPickerOpen(true)}>
        <span>
          <small>{quizEntry.subject.name}</small>
          <strong>{quizEntry.topic.title}</strong>
        </span>
        <span className="change-topic">Change topic <Icon name="arrow-right" size={14} /></span>
      </button>

      {!done && question ? (
        <div className="card quiz-card">
          <div className="quiz-meta">
            <span>Question {index + 1} of {total}</span>
            <span>{score} correct so far</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${((index + (chosen !== null ? 1 : 0)) / total) * 100}%` }}
            />
          </div>
          <h1 className="quiz-question">{question.q}</h1>
          <div className="options">
            {question.options.map((option, optionIndex) => {
              let className = "option";
              if (chosen !== null) {
                if (optionIndex === question.answer) className += " correct";
                else if (optionIndex === chosen) className += " wrong";
              }
              return (
                <button
                  key={option}
                  type="button"
                  className={className}
                  onClick={() => answer(optionIndex)}
                  disabled={chosen !== null}
                >
                  <span className="opt-letter">{"ABCD"[optionIndex]}</span>
                  {option}
                </button>
              );
            })}
          </div>
          {chosen !== null && (
            <div className={`feedback ${chosen === question.answer ? "good" : "bad"}`}>
              <strong>{chosen === question.answer ? "That’s right." : "Not quite."}</strong>{" "}
              {question.explanation}
            </div>
          )}
          {chosen !== null && (
            <button className="btn btn-primary quiz-next" type="button" onClick={next}>
              {index + 1 >= total ? "See my result" : "Next question"}
              <Icon name="arrow-right" size={16} />
            </button>
          )}
        </div>
      ) : (
        <div className="card quiz-result">
          <div className="result-score">
            <strong>{Math.round((score / total) * 100)}%</strong>
            <span>your score</span>
          </div>
          <p className="eyebrow">NICE WORK</p>
          <h1>{score} out of {total} correct</h1>
          <p className="page-description">Best for this topic: {quizBest[quizEntry.topic.id] ?? 0}%</p>
          <div className="lesson-actions center">
            <button className="btn btn-primary" type="button" onClick={reset}>
              <Icon name="shuffle" size={15} /> Try again
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => navigate("/tutor", { state: { prompt: `I scored ${score}/${total} on ${quizEntry.topic.title}. Explain it again with a different example.` } })}
            >
              <Icon name="tutor" size={16} /> Review with tutor
            </button>
          </div>
        </div>
      )}

      <CatalogDialog
        open={pickerOpen}
        title="Choose a quiz"
        mode="topic"
        currentSubjectId={quizEntry.subject.id}
        onClose={() => setPickerOpen(false)}
        onSelectTopic={(topic) => {
          reset();
          navigate(`/quiz/${topic.id}`);
        }}
      />
    </section>
  );
}