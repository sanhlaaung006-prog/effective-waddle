import { Link } from "react-router-dom";
import type { OpenCourse } from "../../lib/open-course";
import { Icon } from "../ui/Icon";
import { useLearningPath } from "../../features/path/LearningPathContext";
import { ProviderBadge, ReadinessBadge } from "./CatalogBits";

export function CourseCard({ course, compact = false }: { course: OpenCourse; compact?: boolean }) {
  const { isSaved, toggleSaved } = useLearningPath();
  const saved = isSaved(course.id);
  return (
    <article className={`course-card ${compact ? "compact" : ""}`}>
      <div className="course-card-top">
        <ProviderBadge course={course} />
        <ReadinessBadge course={course} />
      </div>
      <div className="course-card-copy">
        <span className="course-subject">{course.subject}</span>
        <h3><Link to={`/course/${course.id}`}>{course.title}</Link></h3>
        <p>{course.description}</p>
      </div>
      {!compact && course.topics.length > 0 && (
        <div className="course-tags" aria-label="Course topics">
          {course.topics.slice(0, 3).map((topic) => <span key={topic}>{topic}</span>)}
        </div>
      )}
      <div className="course-card-meta">
        {course.duration && <span><Icon name="clock" size={13} />{course.duration}</span>}
        <span>{course.free ? "Free to explore" : "Check pricing"}</span>
      </div>
      <div className="course-card-actions">
        <Link className="course-detail-link" to={`/course/${course.id}`}>
          Course guide <Icon name="arrow-right" size={14} />
        </Link>
        <button
          type="button"
          className={`save-course-button ${saved ? "saved" : ""}`}
          aria-pressed={saved}
          onClick={() => toggleSaved(course)}
          aria-label={`${saved ? "Remove" : "Save"} ${course.title} ${saved ? "from" : "to"} my path`}
        >
          <Icon name={saved ? "check" : "bookmark"} size={15} />
          {saved ? "Saved" : "Save"}
        </button>
      </div>
    </article>
  );
}

export function CourseCardSkeleton() {
  return (
    <div className="course-card course-skeleton" aria-hidden="true">
      <span className="skeleton-line short" />
      <span className="skeleton-line title" />
      <span className="skeleton-line" />
      <span className="skeleton-line" />
      <span className="skeleton-line medium" />
    </div>
  );
}