import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { retrieve } from "../../lib/rag";
import { useStudyData } from "../../state/StudyDataContext";
import { useToast } from "../../state/ToastContext";

export function LibraryPage() {
  const { docs, allChunks, addDocument, removeDocument } = useStudyData();
  const { notify } = useToast();
  const [dragging, setDragging] = useState(false);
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
    const supported = Array.from(files).filter((file) => /\.(txt|md|text)$/i.test(file.name));
    if (!supported.length) {
      notify("Choose a .txt, .md or .text file.", "info");
      return;
    }
    for (const file of supported) {
      addDocument(file.name.replace(/\.(txt|md|text)$/i, ""), await file.text());
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  function addPastedNote() {
    if (!text.trim()) return;
    addDocument(title, text);
    setTitle("");
    setText("");
  }

  return (
    <section className="page">
      <PageHeader
        eyebrow="YOUR RAG LIBRARY"
        title="Reading Caveman can use"
        description="MIT pages and your notes are split into overlapping chunks on this device. Caveman retrieves the relevant pieces and shows the source, instead of answering from a black box."
        action={<Link className="btn btn-secondary" to="/read">Read MIT text <Icon name="arrow-right" size={15} /></Link>}
      />

      <div className="library-grid">
        <section
          className={`card library-card ${dragging ? "dragging" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void onFiles(event.dataTransfer.files);
          }}
        >
          {dragging && <div className="drop-overlay">Drop files to add them to your library</div>}
          <div className="library-card-head">
            <span className="feature-icon"><Icon name="file" size={20} /></span>
            <div>
              <h2>Add study material</h2>
              <p>Paste text or choose a text file.</p>
            </div>
          </div>

          <input
            type="text"
            className="input-full"
            placeholder="Title, e.g. Physics study notes"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-label="Document title"
          />
          <textarea
            className="textarea-full"
            rows={6}
            placeholder="Paste your notes or paper text here…"
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-label="Document text"
          />
          <div className="library-actions">
            <button className="btn btn-primary" type="button" disabled={!text.trim()} onClick={addPastedNote}>
              Add to library <Icon name="plus" size={15} />
            </button>
            <button className="btn btn-secondary" type="button" onClick={() => fileRef.current?.click()}>
              Choose a file
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.text"
              multiple
              hidden
              onChange={(event) => void onFiles(event.target.files)}
            />
          </div>
          <p className="field-help">Drop files here, or choose them manually. Supports .txt, .md and .text.</p>
        </section>

        <section className="card library-card">
          <div className="library-card-head">
            <span className="feature-icon"><Icon name="search" size={20} /></span>
            <div>
              <h2>Find a passage</h2>
              <p>Search your notes and built-in lessons.</p>
            </div>
          </div>
          <div className="search-field">
            <Icon name="search" size={16} />
            <input
              type="search"
              className="input-full"
              placeholder="Try “Newton’s second law”"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search study material"
            />
          </div>
          {search.trim() && (
            <div className="retrieval-results">
              {hits.length === 0 ? (
                <p className="empty-search">No matching passage. Try a shorter phrase or another keyword.</p>
              ) : (
                hits.map((hit) => (
                  <article key={hit.chunk.id} className="retrieval-item">
                    <strong>{hit.chunk.sourceTitle}</strong>
                    <p>{hit.chunk.text.slice(0, 260)}{hit.chunk.text.length > 260 ? "…" : ""}</p>
                    {hit.chunk.sourceUrl && (
                      <a className="text-link" href={hit.chunk.sourceUrl} target="_blank" rel="noreferrer">
                        Open original source <Icon name="arrow-up" size={13} />
                      </a>
                    )}
                  </article>
                ))
              )}
            </div>
          )}
        </section>
      </div>

      <section className="library-documents">
        <div className="section-head">
          <div>
            <p className="eyebrow">SAVED ON THIS DEVICE</p>
            <h2>Your documents</h2>
          </div>
          <span className="count-pill">{docs.length}</span>
        </div>

        {docs.length === 0 ? (
          <div className="empty-state card compact">
            <Icon name="book" size={24} />
            <h3>Your library is ready when you are</h3>
            <p>Read an MIT page or index six readings for Caveman. You can also add notes above.</p>
          </div>
        ) : (
          <div className="document-list">
            {docs.map((doc) => (
              <article key={doc.id} className="document-item">
                <span className="document-icon"><Icon name="file" size={18} /></span>
                <span className="document-copy">
                  <strong>{doc.title}</strong>
                  <small>
                    {doc.provider === "mit" ? "MIT OpenCourseWare" : "Your notes"} · {doc.chunks.length} retrieval chunks · {new Date(doc.addedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </small>
                  {doc.sourceUrl && (
                    <a href={doc.sourceUrl} target="_blank" rel="noreferrer">Open original source</a>
                  )}
                </span>
                <button className="icon-button danger" type="button" onClick={() => removeDocument(doc.id)} aria-label={`Remove ${doc.title}`}>
                  <Icon name="trash" size={16} />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}