import { useMemo, useState } from "react";
import { SUBJECTS } from "../../data/curriculum";
import { skillsForTopic } from "../../domain/learning/skills";
import type { QuestionType } from "../../data/curriculum-registry";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { generateLearningSession, type GenerationVariationConfig } from "../../lib/generation/question-generator";
import {
  generatedAnswerLabel,
  INFINITE_GENERATOR_VERSION,
  operatorDescription,
  operatorLabel,
  traceSummary,
  type InfiniteOperator,
} from "../../lib/generation/infinite-generator";
import { useLearningData } from "../learning/LearningDataContext";

const OPERATORS: InfiniteOperator[] = [
  "scenario",
  "representation",
  "extension",
  "fusion",
  "expression",
];

const FORMATS: { value: QuestionType | "auto"; label: string }[] = [
  { value: "auto", label: "Adaptive format" },
  { value: "multiple-choice", label: "Multiple choice" },
  { value: "numeric", label: "Numeric" },
  { value: "short-text", label: "Short answer" },
  { value: "true-false", label: "True / false" },
];

export function GeneratorPage() {
  const { profile, preferences, hydrated } = useLearningData();
  const firstSubject = SUBJECTS.find((item) => item.board === preferences.qualification) ?? SUBJECTS[0];
  const [subjectId, setSubjectId] = useState(firstSubject.id);
  const subject = SUBJECTS.find((item) => item.id === subjectId) ?? firstSubject;
  const [topicId, setTopicId] = useState(subject.topics[0].id);
  const topic = subject.topics.find((item) => item.id === topicId) ?? subject.topics[0];
  const skills = skillsForTopic(topic.id);
  const [skillId, setSkillId] = useState("adaptive");
  const [count, setCount] = useState(6);
  const [theme, setTheme] = useState("");
  const [seed, setSeed] = useState(() => `lab-${Date.now().toString(36)}`);
  const [auto, setAuto] = useState(true);
  const [operators, setOperators] = useState<InfiniteOperator[]>(["scenario", "representation"]);
  const [format, setFormat] = useState<QuestionType | "auto">("auto");

  const variation = useMemo<GenerationVariationConfig>(() => ({
    mode: "infinite",
    auto,
    operators: auto ? undefined : operators,
    theme: theme.trim() || undefined,
    format: format === "auto" ? undefined : format,
  }), [auto, operators, theme, format]);

  const session = useMemo(
    () => generateLearningSession({
      topicId: topic.id,
      profile,
      seed,
      count,
      mode: "quiz",
      requiredSkillIds: skillId === "adaptive" ? undefined : [skillId],
      variation,
    }),
    // Freeze this generated set while learner evidence changes. A deliberate
    // control change or a new seed materialises the next set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [topic.id, seed, count, skillId, variation, hydrated]
  );

  function changeSubject(nextSubjectId: string) {
    const next = SUBJECTS.find((item) => item.id === nextSubjectId) ?? firstSubject;
    setSubjectId(next.id);
    setTopicId(next.topics[0].id);
    setSkillId("adaptive");
  }

  function changeTopic(nextTopicId: string) {
    setTopicId(nextTopicId);
    setSkillId("adaptive");
  }

  function toggleOperator(operator: InfiniteOperator) {
    setAuto(false);
    setOperators((current) => current.includes(operator)
      ? current.filter((item) => item !== operator)
      : [...current, operator]);
  }

  function regenerate() {
    setSeed(`lab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  }

  function exportSet() {
    const payload = JSON.stringify({
      schemaVersion: 1,
      engine: INFINITE_GENERATOR_VERSION,
      seed,
      topicId: topic.id,
      generatedAt: new Date().toISOString(),
      questions: session.questions,
    }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    const safeSeed = seed.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 64) || "set";
    anchor.download = `tutortwin-${topic.id}-${safeSeed}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="page generator-page">
      <PageHeader
        eyebrow="PROCEDURAL CONTENT LAB"
        title="Infinite practice, verified by design"
        description="Compose a scenario, tune the transformation pipeline and materialise a fresh assessment set. Every published item still passes blueprint, schema and independent answer checks."
        action={<span className="engine-chip"><i /> {INFINITE_GENERATOR_VERSION}</span>}
      />

      <div className="generator-layout">
        <aside className="generator-console card" aria-label="Generation controls">
          <div className="generator-console-head">
            <span><Icon name="shuffle" size={16} /> GENERATION PARAMETERS</span>
            <small>LIVE</small>
          </div>

          <label className="field-label" htmlFor="generator-subject">Subject</label>
          <select id="generator-subject" className="select-full" value={subject.id} onChange={(event) => changeSubject(event.target.value)}>
            {SUBJECTS.map((item) => <option key={item.id} value={item.id}>{item.board} · {item.name}</option>)}
          </select>

          <label className="field-label" htmlFor="generator-topic">Topic</label>
          <select id="generator-topic" className="select-full" value={topic.id} onChange={(event) => changeTopic(event.target.value)}>
            {subject.topics.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>

          <label className="field-label" htmlFor="generator-skill">Skill target</label>
          <select id="generator-skill" className="select-full" value={skillId} onChange={(event) => setSkillId(event.target.value)}>
            <option value="adaptive">Adaptive policy mix</option>
            {skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.title}</option>)}
          </select>

          <label className="field-label" htmlFor="generator-theme">Scenario theme <span>optional</span></label>
          <input
            id="generator-theme"
            className="input-full"
            value={theme}
            onChange={(event) => setTheme(event.target.value)}
            placeholder="e.g. deep sea exploration"
            maxLength={48}
          />

          <div className="generator-control-row">
            <label htmlFor="generator-count">Set size</label>
            <input
              id="generator-count"
              type="number"
              min={1}
              max={12}
              value={count}
              onChange={(event) => setCount(Math.max(1, Math.min(12, Number(event.target.value) || 1)))}
            />
          </div>

          <fieldset className="operator-fieldset">
            <legend>Transformation pipeline</legend>
            <label className="operator-auto">
              <input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} />
              <span><strong>Seeded auto-composition</strong><small>Chooses compatible operators per item.</small></span>
            </label>
            <div className="operator-grid">
              {OPERATORS.map((operator) => (
                <label key={operator} className={!auto && operators.includes(operator) ? "active" : ""}>
                  <input
                    type="checkbox"
                    checked={!auto && operators.includes(operator)}
                    onChange={() => toggleOperator(operator)}
                  />
                  <span><strong>{operatorLabel(operator)}</strong><small>{operatorDescription(operator)}</small></span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="field-label" htmlFor="generator-format">Response format</label>
          <select id="generator-format" className="select-full" value={format} onChange={(event) => setFormat(event.target.value as QuestionType | "auto")}>
            {FORMATS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>

          <label className="field-label" htmlFor="generator-seed">Deterministic seed</label>
          <div className="seed-field">
            <input id="generator-seed" className="input-full" value={seed} onChange={(event) => setSeed(event.target.value)} />
            <button type="button" className="icon-button" onClick={regenerate} aria-label="Generate a new random seed" title="New seed">
              <Icon name="shuffle" size={15} />
            </button>
          </div>
          <button type="button" className="btn btn-primary generator-run" onClick={regenerate}>
            <Icon name="shuffle" size={15} /> Materialise new set
          </button>
          <button type="button" className="btn btn-secondary generator-export" onClick={exportSet}>
            <Icon name="download" size={15} /> Export verified JSON
          </button>
        </aside>

        <div className="generator-output">
          <div className="generator-summary">
            <span><small>ITEMS</small><strong>{session.questions.length}</strong></span>
            <span><small>UNIQUE PROMPTS</small><strong>{new Set(session.questions.map((question) => question.prompt)).size}</strong></span>
            <span><small>DIFFICULTY</small><strong>{session.difficultyRange[0]}–{session.difficultyRange[1]}</strong></span>
            <span><small>VALIDATION</small><strong className="verified"><Icon name="shield" size={13} /> PASSED</strong></span>
          </div>
          <div className="generator-list">
            {session.questions.map((question, index) => (
              <article className="generated-card card" key={question.id} style={{ "--stagger": `${index * 45}ms` } as React.CSSProperties}>
                <div className="generated-card-top">
                  <span className="generated-index">{String(index + 1).padStart(2, "0")}</span>
                  <span className="generated-type">{question.type.replace("-", " ")}</span>
                  <span className="generated-verified"><Icon name="check" size={12} /> independently verified</span>
                </div>
                <h2>{question.prompt}</h2>
                <div className="generated-meta">
                  <span>{question.skillId}</span>
                  <span>{traceSummary(question)}</span>
                </div>
                <details>
                  <summary>Reveal answer and verification</summary>
                  <div className="generated-answer">
                    <strong>{generatedAnswerLabel(question)}</strong>
                    <p>{question.explanation}</p>
                    <small>Blueprint: {question.blueprintId} · Difficulty {question.difficulty} · {question.marks} mark{question.marks === 1 ? "" : "s"}</small>
                  </div>
                </details>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
