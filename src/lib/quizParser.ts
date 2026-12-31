import type { QuizData, QuizQuestion } from '../types/app';

const VALID_OPTIONS = ['A', 'B', 'C', 'D'] as const;
type OptionKey = (typeof VALID_OPTIONS)[number];

function isOptionKey(value: unknown): value is OptionKey {
  return (
    typeof value === 'string' &&
    VALID_OPTIONS.includes(value.trim().toUpperCase() as OptionKey)
  );
}

function normalizeAnswerKey(rawAnswer: unknown): OptionKey | null {
  if (typeof rawAnswer !== 'string') return null;
  const trimmed = rawAnswer.trim();
  if (!trimmed) return null;

  // Match "A", "Option B", "B) ...", "C. ...", "Answer: D"
  const match = trimmed.match(/^(?:(?:option|answer)\s*[:\-]?\s*)?([A-D])(?:\b|[.):\-])/i);
  if (match && isOptionKey(match[1])) {
    return match[1].toUpperCase() as OptionKey;
  }

  const single = trimmed.toUpperCase();
  return isOptionKey(single) ? single : null;
}

function normalizeOptions(raw: unknown): QuizQuestion['options'] | null {
  if (!raw || typeof raw !== 'object') return null;

  if (Array.isArray(raw)) {
    if (raw.length !== 4) return null;
    const mapped: Partial<Record<OptionKey, string>> = {};
    for (let i = 0; i < 4; i++) {
      const entry = raw[i];
      if (typeof entry !== 'string') return null;
      const cleaned = entry.trim();
      if (!cleaned) return null;
      const labelMatch = cleaned.match(/^([A-D])\s*[.):\-]\s*(.+)$/i);
      if (labelMatch && isOptionKey(labelMatch[1])) {
        mapped[labelMatch[1].toUpperCase() as OptionKey] = labelMatch[2].trim();
      } else {
        mapped[VALID_OPTIONS[i]] = cleaned;
      }
    }
    if (!mapped.A || !mapped.B || !mapped.C || !mapped.D) return null;
    return { A: mapped.A, B: mapped.B, C: mapped.C, D: mapped.D };
  }

  const optsRecord = raw as Record<string, unknown>;
  const lookup = (key: OptionKey): string => {
    const direct = optsRecord[key] ?? optsRecord[key.toLowerCase()];
    return typeof direct === 'string' ? direct.trim() : '';
  };

  const A = lookup('A');
  const B = lookup('B');
  const C = lookup('C');
  const D = lookup('D');
  if (!A || !B || !C || !D) return null;
  return { A, B, C, D };
}

function validateQuestion(raw: unknown, fallbackId: number): QuizQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const rawQuestion =
    record.question ?? record.prompt ?? record.stem ?? record.text;
  const questionText = typeof rawQuestion === 'string' ? rawQuestion.trim() : '';
  if (!questionText) return null;

  const options = normalizeOptions(record.options);
  if (!options) return null;

  const normalizedAnswer = normalizeAnswerKey(
    record.correctAnswer ?? record.correct_answer ?? record.answer ?? record.correct,
  );
  if (!normalizedAnswer) return null;

  const rawExplanation =
    record.explanation ??
    record.answer_explanation ??
    record.rationale ??
    record.reason;
  const explanation =
    typeof rawExplanation === 'string' && rawExplanation.trim()
      ? rawExplanation.trim()
      : 'No explanation provided by the agent.';

  const rawId =
    record.id ?? record.question_number ?? record.questionNumber ?? record.number;
  const parsedId =
    typeof rawId === 'number'
      ? rawId
      : typeof rawId === 'string'
        ? Number(rawId)
        : NaN;
  const numericId = Number.isFinite(parsedId)
    ? Math.max(1, Math.round(parsedId))
    : fallbackId;

  return {
    id: numericId,
    question: questionText,
    options,
    correctAnswer: normalizedAnswer,
    explanation,
  };
}

function findQuizArray(value: unknown, depth = 0): unknown[] | null {
  if (!value || depth > 3) return null;
  if (Array.isArray(value)) return value.length > 0 ? value : null;
  if (typeof value !== 'object') return null;

  const rec = value as Record<string, unknown>;
  const preferredKeys = [
    'questions',
    'mcqs',
    'practice_mcqs',
    'practiceMcqs',
    'items',
    'quiz',
  ];

  for (const key of preferredKeys) {
    const candidate = rec[key];
    if (Array.isArray(candidate) && candidate.length > 0) {
      return candidate;
    }
    if (candidate && typeof candidate === 'object') {
      const nested = findQuizArray(candidate, depth + 1);
      if (nested) return nested;
    }
  }

  // Handle IBM's wrapped `sections: { ..., practice_mcqs: [...] }` shape
  if (rec.sections && typeof rec.sections === 'object') {
    const nested = findQuizArray(rec.sections, depth + 1);
    if (nested) return nested;
  }

  // Last resort: check any direct child array whose first element looks like an MCQ
  for (const val of Object.values(rec)) {
    if (
      Array.isArray(val) &&
      val.length > 0 &&
      val[0] &&
      typeof val[0] === 'object' &&
      'options' in (val[0] as Record<string, unknown>)
    ) {
      return val;
    }
  }

  return null;
}

function extractJsonCandidates(text: string): string[] {
  const candidates: string[] = [];

  const fencedRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = fencedRegex.exec(text)) !== null) {
    if (match[1]?.trim()) candidates.push(match[1].trim());
  }

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(text.slice(firstBrace, lastBrace + 1));
  }

  return candidates;
}

function tryParseJsonQuiz(text: string, fallbackTitle: string): QuizData | null {
  const candidates = extractJsonCandidates(text);

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      const list = findQuizArray(parsed);
      if (!list || list.length === 0) continue;

      const warnings: string[] = [];
      const valid: QuizQuestion[] = [];
      const usedIds = new Set<number>();

      list.forEach((item, index) => {
        const validated = validateQuestion(item, index + 1);
        if (!validated) {
          warnings.push(
            `Skipped question #${index + 1} because required fields or valid A–D answer were missing.`,
          );
          return;
        }
        let uniqueId = validated.id;
        while (usedIds.has(uniqueId)) uniqueId += 1;
        usedIds.add(uniqueId);
        valid.push({ ...validated, id: uniqueId });
      });

      if (valid.length === 0) continue;

      const rec = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
      const titleCandidate =
        typeof rec.title === 'string' && rec.title.trim()
          ? rec.title.trim()
          : typeof rec.topic === 'string' && rec.topic.trim()
            ? rec.topic.trim()
            : fallbackTitle;

      return {
        title: titleCandidate,
        questions: valid.slice(0, 10),
        source: 'json',
        warnings,
      };
    } catch {
      // Try next candidate or fall through to strict Markdown parser
    }
  }

  return null;
}

function tryParseMarkdownQuiz(text: string, fallbackTitle: string): QuizData | null {
  const answerMap = new Map<number, { answer: OptionKey; explanation: string }>();
  const answerSectionMatch = text.match(
    /(?:answer\s*key|solutions?|correct\s*answers?)[\s\S]*$/i,
  );
  const answerSource = answerSectionMatch ? answerSectionMatch[0] : '';

  if (answerSource) {
    const ansLineRegex =
      /(?:^|\n)\s*(?:Q\.?\s*)?(\d+)\s*[.):\-–]\s*\*?\*?(?:Option\s*)?([A-D])\*?\*?(?:\s*[-–—:.)]?\s*([^\n]*))?/gi;
    let ansMatch: RegExpExecArray | null;
    while ((ansMatch = ansLineRegex.exec(answerSource)) !== null) {
      const qNum = Number(ansMatch[1]);
      const ansLetter = ansMatch[2]?.toUpperCase();
      if (Number.isFinite(qNum) && isOptionKey(ansLetter)) {
        answerMap.set(qNum, {
          answer: ansLetter,
          explanation: (ansMatch[3] || '').replace(/^\*+|\*+$/g, '').trim(),
        });
      }
    }
  }

  const body = answerSectionMatch
    ? text.slice(0, answerSectionMatch.index).trim()
    : text.trim();

  const questionBlockRegex =
    /(?:^|\n)\s*(?:\*\*)?(?:Q\.?\s*|Question\s*)?(\d+)\s*[.)]\s*\*?\*?\s*([\s\S]*?)(?=(?:\n\s*(?:\*\*)?(?:Q\.?\s*|Question\s*)?\d+\s*[.)])|$)/gi;

  const questions: QuizQuestion[] = [];
  const warnings: string[] = [];
  let qMatch: RegExpExecArray | null;

  while ((qMatch = questionBlockRegex.exec(body)) !== null) {
    const qNum = Number(qMatch[1]);
    const rawBlock = (qMatch[2] || '').trim();
    if (!Number.isFinite(qNum) || !rawBlock) continue;

    const optionMatches = new Map<OptionKey, string>();
    const optRegex = /(?:^|\n)\s*(?:[-*]\s*)?\*?\*?([A-D])\*?\*?\s*[.):]\s*([^\n]+)/g;
    let firstOptIndex = rawBlock.length;
    let optMatch: RegExpExecArray | null;

    while ((optMatch = optRegex.exec(rawBlock)) !== null) {
      const key = optMatch[1]?.toUpperCase();
      const val = optMatch[2]?.trim();
      if (isOptionKey(key) && val) {
        optionMatches.set(key, val);
        firstOptIndex = Math.min(firstOptIndex, optMatch.index);
      }
    }

    const questionText = rawBlock.slice(0, firstOptIndex).replace(/\*\*/g, '').trim();
    if (
      !questionText ||
      !optionMatches.get('A') ||
      !optionMatches.get('B') ||
      !optionMatches.get('C') ||
      !optionMatches.get('D')
    ) {
      continue;
    }

    const inlineAns = rawBlock.match(
      /(?:answer|correct\s*answer)\s*[:\-]\s*\*?\*?([A-D])\*?\*?(?:\s*[-–—:]\s*([^\n]+))?/i,
    );
    const keyEntry =
      answerMap.get(qNum) ||
      (inlineAns && isOptionKey(inlineAns[1])
        ? {
            answer: inlineAns[1].toUpperCase() as OptionKey,
            explanation: (inlineAns[2] || '').trim(),
          }
        : undefined);

    if (!keyEntry) {
      warnings.push(`Question #${qNum} skipped: missing verifiable answer key entry.`);
      continue;
    }

    questions.push({
      id: qNum,
      question: questionText,
      options: {
        A: optionMatches.get('A')!,
        B: optionMatches.get('B')!,
        C: optionMatches.get('C')!,
        D: optionMatches.get('D')!,
      },
      correctAnswer: keyEntry.answer,
      explanation: keyEntry.explanation || 'Explanation not provided by the agent.',
    });
  }

  if (questions.length === 0) return null;

  return {
    title: fallbackTitle,
    questions: questions.slice(0, 10),
    source: 'markdown',
    warnings,
  };
}

/**
 * Strictly parses and validates a REAL IBM agent quiz reply (JSON preferred,
 * supporting snake_case/camelCase/array-options/nested sections shapes, plus
 * deterministic Markdown fallback). Never fabricates missing options or answers.
 */
export function parseAndValidateQuiz(
  rawText: string,
  fallbackTitle = 'Practice Quiz',
): { quiz: QuizData | null; error: string | null } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { quiz: null, error: 'Response text is empty.' };
  }

  const fromJson = tryParseJsonQuiz(trimmed, fallbackTitle);
  if (fromJson) {
    return { quiz: fromJson, error: null };
  }

  const fromMarkdown = tryParseMarkdownQuiz(trimmed, fallbackTitle);
  if (fromMarkdown) {
    return { quiz: fromMarkdown, error: null };
  }

  return {
    quiz: null,
    error:
      'Could not validate structured A–D MCQs with an answer key from this response. Expand the raw reply below if needed or ask the agent to return JSON format.',
  };
}
