import type {
  LearningLanguage,
  LearningLevel,
  NoteStyle,
} from '../types/app';

function languageInstruction(language: LearningLanguage): string {
  switch (language) {
    case 'Tamil':
      return 'Respond in clear, natural Tamil (தமிழ்) while keeping essential technical terms in parentheses in English.';
    case 'Tanglish':
      return 'Respond in friendly Tanglish (Tamil written in English letters mixed with simple English technical terms), easy for students to understand.';
    default:
      return 'Respond in clear, simple English.';
  }
}

function levelInstruction(level: LearningLevel): string {
  switch (level) {
    case 'Beginner':
      return 'Target a Beginner level: assume no prior background, avoid jargon, and use relatable real-world analogies.';
    case 'Intermediate':
      return 'Target an Intermediate level: balance intuition with accurate terminology, structured steps, and practical examples.';
    case 'Advanced':
      return 'Target an Advanced level: give rigorous depth, edge cases, formal reasoning, and exam/industry nuances.';
  }
}

export function buildTutorPrompt(
  topic: string,
  level: LearningLevel,
  language: LearningLanguage,
  customQuestion?: string,
): string {
  const cleanTopic = topic.trim();
  const cleanQuestion = customQuestion?.trim();
  const header = cleanQuestion
    ? `Act as my EduSimplify AI tutor. Answer this question about "${cleanTopic}": ${cleanQuestion}`
    : `Act as my EduSimplify AI tutor and teach me the topic "${cleanTopic}" clearly.`;

  return [
    header,
    levelInstruction(level),
    languageInstruction(language),
    'Format cleanly in Markdown using headings, bullet points, comparison tables where helpful, fenced code blocks for code, and LaTeX ($...$ or $$...$$) for mathematical formulas.',
    'Include: (1) core idea in simple words, (2) a concrete example, (3) common mistakes to avoid, and (4) one quick check-for-understanding question.',
  ].join('\n');
}

export type PdfPromptMode =
  | 'simple-summary'
  | 'key-takeaways'
  | 'glossary'
  | 'exam-qa'
  | 'eli5';

export function buildPdfPrompt(
  mode: PdfPromptMode,
  level: LearningLevel,
  language: LearningLanguage,
  focusArea?: string,
  fileName?: string,
): string {
  const fileLine = fileName?.trim()
    ? `Uploaded document filename: "${fileName.trim()}".`
    : 'Refer strictly to the PDF/document I uploaded in this chat.';
  const focus = focusArea?.trim()
    ? `Focus especially on: ${focusArea.trim()}.`
    : 'Cover the entire uploaded PDF/document thoroughly.';

  const taskMap: Record<PdfPromptMode, string> = {
    'simple-summary':
      'Simplify the uploaded PDF into a clear, easy-to-read summary organized with Markdown headings and concise paragraphs.',
    'key-takeaways':
      'Extract the most important key takeaways, concepts, tables, and formulas (using LaTeX) from the uploaded PDF as structured bullet points.',
    glossary:
      'Build a student-friendly glossary table (Term | Simple Definition | Example) of all difficult terms and acronyms from the uploaded PDF.',
    'exam-qa':
      'Generate exam-ready questions (2-mark short questions and 5/13-mark structured questions) with crisp model answers based strictly on the uploaded PDF.',
    eli5: 'Explain the main concepts in the uploaded PDF as if I am learning them for the very first time, using everyday analogies.',
  };

  return [
    taskMap[mode],
    fileLine,
    focus,
    'Whenever page numbers or section headings are visible in the source document, cite them clearly (e.g., "[Page 3, Section 2.1]"). If a page number is not visible in the document, do not invent one.',
    levelInstruction(level),
    languageInstruction(language),
  ].join('\n');
}

export function buildQuizPrompt(
  topic: string,
  mcqCount: number,
  level: LearningLevel,
  language: LearningLanguage,
  extraFocus?: string,
): string {
  const cleanTopic = topic.trim();
  const focusLine = extraFocus?.trim()
    ? `Special focus or syllabus scope: ${extraFocus.trim()}.`
    : '';

  return [
    `Create an interactive practice quiz with exactly ${mcqCount} multiple-choice question${mcqCount === 1 ? '' : 's'} (MCQs) on "${cleanTopic}".`,
    levelInstruction(level),
    languageInstruction(language),
    focusLine,
    'Return the quiz inside ONE valid fenced ```json code block using this exact schema (no trailing commas, no comments):',
    '```json',
    '{',
    `  "title": "${cleanTopic.replace(/"/g, '\\"')}",`,
    '  "questions": [',
    '    {',
    '      "id": 1,',
    '      "question": "Clear question text",',
    '      "options": { "A": "Option A", "B": "Option B", "C": "Option C", "D": "Option D" },',
    '      "correctAnswer": "A",',
    '      "explanation": "Concise 1-2 sentence explanation"',
    '    }',
    '  ]',
    '}',
    '```',
    'Ensure every question has 4 distinct options A, B, C, D and exactly one valid correctAnswer ("A", "B", "C", or "D").',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildRevisionNotesPrompt(
  topic: string,
  style: NoteStyle,
  level: LearningLevel,
  language: LearningLanguage,
  extraContext?: string,
): string {
  const cleanTopic = topic.trim();
  const styleInstruction: Record<NoteStyle, string> = {
    Summary:
      'Structure the revision notes as crisp headings with digestible paragraphs, key formulas in LaTeX, a comparison table where useful, and important definitions.',
    'Bullet Points':
      'Structure the revision notes as clean hierarchical bullet points grouped by subtopic, including key formulas (LaTeX) and highlighted definitions.',
    'Key Definitions':
      'Structure the revision notes as a Markdown table of important terms, formal + simple definitions, formulas where applicable, and one short example per term.',
    'Exam Cheat Sheet':
      'Structure the revision notes as a compact Exam Cheat Sheet with headings, core formulas ($$...$$), comparison tables, mnemonics, and last-minute mistakes to avoid.',
    '2-Mark Answer':
      'Write concise exam-ready 2-mark answers (definition + 1 key point/formula/example, ~3–5 lines each) covering the most important exam questions on this topic.',
    '5-Mark Answer':
      'Write a well-structured 5-mark university exam answer with: (1) Definition, (2) Core concept/steps or neat diagram explanation, (3) Formula/Table/Example, and (4) 2-line conclusion.',
    '13-Mark Answer':
      'Write a comprehensive 13-mark university exam answer with: Introduction & Definition, Architecture/Working Principle in numbered subheadings, Key Equations/Tables/Code (if applicable), Advantages/Limitations table, Real-world Application, and Conclusion.',
    '16-Mark Answer':
      'Write a detailed 16-mark university exam answer suitable for top marks: Clear Introduction, Formal Definition & Notation, Step-by-Step Derivation/Algorithm/Architecture, Worked Numerical or Code Example, Comparison Table (Pros/Cons/Use-cases), Edge Cases, and crisp Summary.',
  };

  return [
    `Generate **${style}** revision notes for "${cleanTopic}".`,
    styleInstruction[style],
    'Use clean Markdown formatting with headings (## / ###), bold key terms, tables, code blocks where relevant, and LaTeX math ($...$ / $$...$$).',
    levelInstruction(level),
    languageInstruction(language),
    extraContext?.trim() ? `Additional exam context: ${extraContext.trim()}.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildQuickActionPrompt(
  kind: 'explain' | 'summarize' | 'quiz' | 'study-plan',
  level: LearningLevel,
  language: LearningLanguage,
  mcqCount: number,
): string {
  const base: Record<typeof kind, string> = {
    explain:
      'I want to understand a difficult concept clearly. Ask me what topic I am studying, then explain it step by step with an analogy, table or example, and a quick check question.',
    summarize:
      'I want to simplify my study notes or an uploaded PDF. Guide me to paste my notes or attach my PDF so you can turn it into simple, structured points with page references where visible.',
    quiz: `I am ready to test my knowledge. Ask me which topic I want, then generate ${mcqCount} multiple-choice questions with an answer key and brief explanations.`,
    'study-plan':
      'Help me create a realistic, stress-free 7-day study plan as a clean Markdown table. First ask me my exam date, subjects, and daily available hours.',
  };

  return [base[kind], levelInstruction(level), languageInstruction(language)].join(
    '\n',
  );
}
