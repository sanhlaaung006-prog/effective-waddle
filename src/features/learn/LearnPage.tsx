import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { findSubject, findTopic } from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";
import type { Subject, Topic } from "../../data/curriculum";

export function LearnPage() {
  const { topicId, subjectId } = useParams();
  if (topicId) return <ChapterReader key={topicId} topicId={topicId} />;
  if (subjectId) return <SubjectChapters subjectId={subjectId} />;
  return <SubjectLibrary />;
}

function readingMinutes(topic: Topic): number {
  const text = [topic.summary, ...topic.keyPoints, ...topic.formulas, topic.example.question, ...topic.example.working].join(" ");
  return Math.max(3, Math.ceil(text.split(/\s+/).length / 180));
}

function SubjectLibrary() {
  const navigate = useNavigate();
  return (
    <section className="page textbook-library">
      <PageHeader
        eyebrow="THE READING ROOM"
        title="Textbooks, not missions."
        description="Read a full idea from beginning to end. No streak, path animation or gamified stop between you and the text. Caveman is here when a paragraph needs another explanation."
        action={<Link className="btn btn-secondary" to="/read">Read MIT OpenCourseWare <Icon name="arrow-right" size={15} /></Link>}
      />
      <div className="textbook-shelf">
        {["ged-maths", "ged-rla", "ged-science", "igcse-maths", "igcse-cs", "igcse-physics", "igcse-chemistry"].map((id) => {
          const subject = findSubject(id);
          if (!subject) return null;
          const minutes = subject.topics.reduce((sum, topic) => sum + readingMinutes(topic), 0);
          return (
            <button key={id} type="button" className="textbook-card" onClick={() => navigate(`/learn/subject/${id}`)}>
              <span className="textbook-spine" aria-hidden="true"><Icon name="book" size={22} /></span>
              <span className="textbook-card-copy">
                <small>{subject.code}</small>
                <strong>{subject.name}</strong>
                <span>{subject.description}</span>
              </span>
              <span className="textbook-card-meta">
                <span>{subject.topics.length} chapters</span>
                <span>About {minutes} min</span>
                <Icon name="arrow-right" size={16} />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function SubjectChapters({ subjectId }: { subjectId: string }) {
  const navigate = useNavigate();
  const subject = findSubject(subjectId);
  const { completed, toggleTopic } = useStudyData();

  if (!subject) {
    return (
      <section className="page narrow">
        <div className="empty-state card">
          <h2>Book not found</h2>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/learn")}>Back to the reading room</button>
        </div>
      </section>
    );
  }

  const totalMinutes = subject.topics.reduce((sum, topic) => sum + readingMinutes(topic), 0);

  return (
    <section className="page textbook-index">
      <button className="back-link" type="button" onClick={() => navigate("/learn")}>
        <Icon name="arrow-left" size={15} /> The reading room
      </button>
      <header className="textbook-index-head">
        <div>
          <p className="eyebrow">{subject.code} · {subject.topics.length} CHAPTERS · ABOUT {totalMinutes} MINUTES</p>
          <h1>{subject.name}</h1>
          <p>{subject.description}</p>
        </div>
        <button className="btn btn-primary" type="button" onClick={() => navigate(`/learn/${subject.topics[0].id}`)}>
          Start reading <Icon name="arrow-right" size={16} />
        </button>
      </header>

      <ol className="chapter-list">
        {subject.topics.map((topic, index) => {
          const read = Boolean(completed[topic.id]);
          return (
            <li key={topic.id} className={read ? "read" : ""}>
              <span className="chapter-number">{String(index + 1).padStart(2, "0")}</span>
              <button type="button" className="chapter-link" onClick={() => navigate(`/learn/${topic.id}`)}>
                <strong>{topic.title}</strong>
                <span>{topic.summary}</span>
                <small>{readingMinutes(topic)} min read · {topic.keyPoints.length} core ideas{read ? " · Read" : ""}</small>
              </button>
              <button
                type="button"
                className={`chapter-mark ${read ? "done" : ""}`}
                onClick={() => toggleTopic(topic.id)}
                aria-pressed={read}
                aria-label={read ? `Mark ${topic.title} as unread` : `Mark ${topic.title} as read`}
              >
                <Icon name="check" size={16} />
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ChapterReader({ topicId }: { topicId: string }) {
  const navigate = useNavigate();
  const entry = findTopic(topicId);
  const { completed, toggleTopic } = useStudyData();

  if (!entry) {
    return (
      <section className="page narrow">
        <div className="empty-state card">
          <h2>Chapter not found</h2>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/learn")}>Back to the reading room</button>
        </div>
      </section>
    );
  }

  const { subject, topic } = entry;
  const topicIndex = subject.topics.findIndex((item) => item.id === topic.id);
  const nextTopic = subject.topics[topicIndex + 1];
  const read = Boolean(completed[topic.id]);

  const sections = useMemo(() => [
    { id: "overview", title: "Overview", paragraphs: [topic.summary, `This chapter is part of ${subject.name} (${subject.code}). Read it in order, then use the worked example to check that the ideas make sense.`] },
    { id: "core-ideas", title: "Core ideas", paragraphs: topic.keyPoints },
    { id: "notation", title: "Notation and formulas", paragraphs: topic.formulas.length ? topic.formulas : ["This chapter is best understood through the ideas and worked example rather than memorized notation."] },
    { id: "worked-example", title: "Worked example", paragraphs: [topic.example.question, ...topic.example.working, `Answer: ${topic.example.answer}`] },
    { id: "review", title: "Check the ideas", paragraphs: topic.quiz.map((question) => `${question.q} ${question.explanation}`) },
  ], [subject.code, subject.name, topic]);

  const wordCount = sections.flatMap((section) => section.paragraphs).join(" ").split(/\s+/).length;

  function askCaveman() {
    const prompt = `Explain the chapter “${topic.title}” from ${subject.name} in simple natural language. Start with the big idea, use one everyday example, then explain why the worked example works.`;
    navigate("/tutor", { state: { prompt } });
  }

  return (
    <section className="textbook-reader">
      <header className="textbook-reader-bar">
        <button className="back-link" type="button" onClick={() => navigate(`/learn/subject/${subject.id}`)}>
          <Icon name="arrow-left" size={15} /> {subject.name}
        </button>
        <span>Chapter {topicIndex + 1} of {subject.topics.length}</span>
        <button className="btn btn-small btn-secondary" type="button" onClick={askCaveman}>
          <Icon name="tutor" size={15} /> Ask Caveman
        </button>
      </header>

      <div className="textbook-reader-layout">
        <aside className="textbook-toc" aria-label="Chapter contents">
          <span>ON THIS PAGE</span>
          {sections.map((section) => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}
          <div className="textbook-toc-note">
            <Icon name="book" size={16} />
            <span>{wordCount} words · {readingMinutes(topic)} min read</span>
          </div>
        </aside>

        <article className="textbook-article">
          <p className="eyebrow">{subject.code} · CHAPTER {topicIndex + 1}</p>
          <h1>{topic.title}</h1>
          <p className="textbook-standfirst">{topic.summary}</p>
          <div className="textbook-article-meta">
            <span>Long-form reading</span>
            <span>Plain-language help available</span>
            <button type="button" onClick={() => toggleTopic(topic.id)} aria-pressed={read}>
              <Icon name="check" size={14} /> {read ? "Marked as read" : "Mark as read"}
            </button>
          </div>

          {sections.map((section) => (
            <section key={section.id} id={section.id} className="textbook-section">
              <h2>{section.title}</h2>
              {section.paragraphs.map((paragraph, index) => (
                <p key={index} className={section.id === "notation" ? "formula-line" : section.id === "review" ? "review-line" : ""}>
                  {paragraph}
                </p>
              ))}
            </section>
          ))}

          <footer className="textbook-next">
            <div>
              <p className="eyebrow">KEEP READING</p>
              <h2>{nextTopic ? nextTopic.title : "You reached the end of this book."}</h2>
              <p>{nextTopic ? nextTopic.summary : "Choose another subject from the reading room, or bring a difficult paragraph to Caveman."}</p>
            </div>
            <div className="textbook-next-actions">
              {nextTopic && (
                <button className="btn btn-primary" type="button" onClick={() => navigate(`/learn/${nextTopic.id}`)}>
                  Next chapter <Icon name="arrow-right" size={15} />
                </button>
              )}
              <button className="btn btn-secondary" type="button" onClick={askCaveman}>
                Explain this chapter <Icon name="tutor" size={15} />
              </button>
            </div>
          </footer>
        </article>
      </div>
    </section>
  );
}

export type { Subject };