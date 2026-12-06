import { useMemo, useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { retrieve } from "../../lib/rag";
import { useStudyData } from "../../state/StudyDataContext";

export function LibraryPage() {
  const { docs, allChunks, chunkCount, addDocument, removeDocument } = useStudyData();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const hits = useMemo(
    () => (search.trim() ? retrieve(search, allChunks, 5) : []),
    [search, allChunks]
  );

  async function onFiles(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      addDocument(file.name.replace(/\.(txt|md|text)$/i, ""), await file.text());
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <section className="page">
      <div className="section-head">
        <div>
          <h2>Library</h2>
          <p className="muted">
            Import papers or notes as plain text. They are chunked and indexed in your browser,
            then retrieved as context when you ask the tutor a question.
          </p>
        </div>
      </div>

      <div className="stat-row three">
        <div className="stat card"><strong>{docs.length}</strong><span>Documents imported</span></div>
        <div className="stat card"><strong>{chunkCount}</strong><span>Chunks indexed</span></div>
        <div className="stat card"><strong>{allChunks.length}</strong><span>Total searchable chunks</span></div>
      </div>
      <p className="muted small-note">Includes the 25 built-in curriculum lessons.</p>

      <div className="card panel-block">
        <h3>Import a paper</h3>
        <div className="import-row">
          <button className="btn btn-primary" type="button" onClick={() => fileRef.current?.click()}>
            <Icon name="file" size={16} /> Choose text files
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.md,.text"
            multiple
            hidden
            onChange={(event) => void onFiles(event.target.files)}
          />
          <span className="muted">.txt, .md or .text — or paste text below</span>
        </div>
        <input
          type="text"
          className="input-full"
          placeholder="Title — e.g. IGCSE Physics 0625 Paper 2 notes"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-label="Document title"
        />
        <textarea
          className="textarea-full"
          rows={6}
          placeholder="Paste paper text or your notes here. The tutor will retrieve relevant passages when answering."
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label="Document text"
        />
        <button
          className="btn btn-ghost"
          type="button"
          disabled={!text.trim()}
          onClick={() => {
            addDocument(title, text);
            setTitle("");
            setText("");
          }}
        >
          Index this text <Icon name="arrow-right" size={16} />
        </button>

        {docs.length > 0 && (
          <ul className="doc-list">
            {docs.map((doc) => (
              <li key={doc.id} className="doc-item">
                <div>
                  <strong>{doc.title}</strong>
                  <small>
                    {doc.chunks.length} chunks · {(doc.chars / 1000).toFixed(1)}k chars · {new Date(doc.addedAt).toLocaleDateString("en-GB")}
                  </small>
                </div>
                <button className="btn btn-ghost btn-small danger" type="button" onClick={() => removeDocument(doc.id)}>
                  <Icon name="trash" size={14} /> Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card panel-block">
        <h3>Test retrieval</h3>
        <p className="muted">See which passages would be supplied to the tutor as context.</p>
        <div className="search-field">
          <Icon name="search" size={16} />
          <input
            type="search"
            className="input-full"
            placeholder="e.g. Newton's second law"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Test retrieval"
          />
        </div>
        {search.trim() && (
          <div className="retrieval-results">
            {hits.length === 0 ? (
              <p className="muted">No chunks matched. Import a paper on this topic, or try different keywords.</p>
            ) : (
              hits.map((hit, index) => (
                <div key={hit.chunk.id} className="retrieval-item">
                  <strong>#{index + 1} {hit.chunk.sourceTitle}</strong>
                  <small>score {hit.score.toFixed(1)}</small>
                  <p>{hit.chunk.text.slice(0, 300)}{hit.chunk.text.length > 300 ? "…" : ""}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <div className="card panel-block">
        <h3>From prototype to platform</h3>
        <ol className="roadmap">
          <li><strong>Web MVP:</strong> curriculum, quizzes, flashcards and browser-based retrieval.</li>
          <li><strong>Online platform:</strong> accounts, cloud sync, semantic search and a secure AI proxy.</li>
          <li><strong>Mobile packaging:</strong> wrap the validated product with Capacitor for Android.</li>
          <li><strong>Optional model work:</strong> evaluate a small model distilled from original Q&amp;A.</li>
        </ol>
      </div>
    </section>
  );
}
