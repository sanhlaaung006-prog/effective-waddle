export interface MitReaderCourse {
  title: string;
  url: string;
  subject: string;
  description: string;
}

/**
 * OCW Scholar courses with substantial HTML reading. Kept in a client-safe
 * module so the home page can link directly without bundling server parsers.
 */
export const MIT_READER_COURSES: MitReaderCourse[] = [
  {
    title: "Single Variable Calculus",
    url: "https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/",
    subject: "Mathematics",
    description: "Derivatives, integrals and infinite series in MIT's full Scholar course text.",
  },
  {
    title: "Linear Algebra",
    url: "https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/",
    subject: "Mathematics",
    description: "Systems of equations, vector spaces, eigenvalues and linear transformations.",
  },
  {
    title: "Classical Mechanics",
    url: "https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/",
    subject: "Physics",
    description: "Motion, Newton's laws, momentum, energy and rotation with worked readings.",
  },
  {
    title: "Principles of Chemical Science",
    url: "https://ocw.mit.edu/courses/5-111sc-principles-of-chemical-science-fall-2014/",
    subject: "Chemistry",
    description: "Atomic structure, bonding, thermodynamics and chemical reactions.",
  },
  {
    title: "Fundamentals of Biology",
    url: "https://ocw.mit.edu/courses/7-01sc-fundamentals-of-biology-fall-2011/",
    subject: "Biology",
    description: "Biochemistry, genetics, molecular biology and cell biology.",
  },
];