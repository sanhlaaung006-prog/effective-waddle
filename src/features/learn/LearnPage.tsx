import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ExamBoard } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import {
  ExamBoardSwitch,
  SubjectGrid,
  TopicChoiceGrid,
  findSubject,
  findTopic,
} from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";

export function LearnPage() {
  const { topicId, subjectId } = useParams();
  if (topicId) return <LessonView topicId={topicId} />;
  if (subjectId) return <SubjectTopics subjectId={subjectId} />;
  return <SubjectPicker />;
}

function SubjectPicker() {
  const navigate = useNavigate();
  const [board, setBoard] = useState<ExamBoard>("IGCSE");

  return (
    <section className="page">
      <PageHeader
        eyebrow="LEARN"
        title="What would you like to learn?"
        description="Choose a subject, then a topic. Each lesson is short and focused."
        action={<ExamBoardSwitch value={board} onChange={setBoard} />}
      />
      <SubjectGrid board={board} onSelect={(subject) => navigate(`/learn/subject/${subject.id}`)} />
    </section>
  );
}

function SubjectTopics({ subjectId }: { subjectId: string }) {
  const navigate = useNavigate();
  const subject = findSubject(subjectId);
  const { completed } = useStudyData();

  if (!subject) {
    return (
      <section className="page narrow">
        <div className="empty-state card">
          <h2>Subject not found</h2>
          <p>Choose another subject from the catalogue.</p>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/learn")}>Browse subjects</button>
        </div>
      </section>
    );
  }

  const nextTopic = subject.topics.find((topic) => !completed[topic.id]) ?? subject.topics[0];

  return (
    <section className="page">
      <button className="back-link" type="button" onClick={() => navigate("/learn")}>
        <Icon name="arrow-left" size={15} /> All subjects
      </button>
      <PageHeader
        eyebrow={`${subject.board} · ${subject.code}`}
        title={subject.name}
        description={`${subject.topics.length} bite-size topics. Choose one to begin.`}
        action={
          <button className="btn btn-primary" type="button" onClick={() => navigate(`/learn/${nextTopic.id}`)}>
            {completed[nextTopic.id] ? "Review first topic" : "Start first topic"}
            <Icon name="arrow-right" size={16} />
          </button>
        }
      />
      <TopicChoiceGrid subject={subject} onSelect={(topic) => navigate(`/learn/${topic.id}`)} />
    </section>
  );
}

function LessonView({ topicId }: { topicId: string }) {
  const navigate = useNavigate();
  const { completed, toggleTopic } = useStudyData();
  const entry = findTopic(topicId);

  if (!entry) {
    return (
      <section className="page narrow">
        <div className="empty-state card">
          <h2>Topic not found</h2>
          <p>This lesson may have moved.</p>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/learn")}>Browse subjects</button>
        </div>
      </section>
    );
  }

  const { subject, topic } = entry;
  const topicIndex = subject.topics.findIndex((item) => item.id === topic.id);
  const nextTopic = subject.topics[topicIndex + 1];
  const isDone = Boolean(completed[topic.id]);

  return (
    <section className="page lesson-page">
      <button className="back-link" type="button" onClick={() => navigate(`/learn/subject/${subject.id}`)}>
        <Icon name="arrow-left" size={15} /> {subject.name}
      </button>

      <article className="lesson-card">
        <header className="lesson-header">
          <div>
            <p className="eyebrow">TOPIC {topicIndex + 1} OF {subject.topics.length}</p>
            <h1>{topic.title}</h1>
            <p className="lesson-summary">{topic.summary}</p>
          </div>
          <span className={`done-pill ${isDone ? "on" : ""}`}>
            {isDone ? <><Icon name="check" size={13} /> Complete</> : "In progress"}
          </span>
        </header>

        <section className="lesson-section">
          <h2>The key ideas</h2>
          <ul className="keypoints">
            {topic.keyPoints.map((point) => <li key={point}>{point}</li>)}
          </ul>
        </section>

        {topic.formulas.length > 0 && (
          <section className="lesson-section">
            <h2>Formulas to remember</h2>
            <div className="formula-row">
              {topic.formulas.map((formula) => <code key={formula} className="formula-chip">{formula}</code>)}
            </div>
          </section>
        )}

        <section className="lesson-section">
          <h2>See it in action</h2>
          <div className="example-box">
            <p className="example-q">{topic.example.question}</p>
            <ol>
              {topic.example.working.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <p className="example-a">Answer: <strong>{topic.example.answer}</strong></p>
          </div>
        </section>

        <footer className="lesson-footer">
          <button className="btn btn-primary" type="button" onClick={() => toggleTopic(topic.id)}>
            {isDone ? <><Icon name="check" size={15} /> Completed</> : "Mark as complete"}
          </button>
          <button className="btn btn-secondary" type="button" onClick={() => navigate(`/quiz/${topic.id}`)}>
            Practice this topic <Icon name="arrow-right" size={15} />
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => navigate("/tutor", { state: { prompt: `Explain "${topic.title}" with a simple example` } })}
          >
            <Icon name="tutor" size={16} /> Explain it to me
          </button>
        </footer>
      </article>

      <div className="lesson-next">
        {nextTopic ? (
          <button type="button" onClick={() => navigate(`/learn/${nextTopic.id}`)}>
            <span><small>Next topic</small><strong>{nextTopic.title}</strong></span>
            <Icon name="arrow-right" size={19} />
          </button>
        ) : (
          <button type="button" onClick={() => navigate(`/learn/subject/${subject.id}`)}>
            <span><small>Subject complete</small><strong>Review all topics</strong></span>
            <Icon name="arrow-right" size={19} />
          </button>
        )}
      </div>
    </section>
  );
}
