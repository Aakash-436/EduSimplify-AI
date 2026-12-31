import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTurnTracker,
  extractReplyInfo,
  extractSentInfo,
  isFlowStatusNotice,
} from '../src/lib/wxoEventParser.ts';
import { parseAndValidateQuiz } from '../src/lib/quizParser.ts';

test('isFlowStatusNotice filters IBM Orchestrate flow notices without dropping real replies', () => {
  assert.equal(
    isFlowStatusNotice(
      'A new flow has started. This chat session is currently dedicated to the flow and will resume once the flow is complete.',
    ),
    true,
  );
  assert.equal(isFlowStatusNotice('The flow has completed.'), true);
  assert.equal(
    isFlowStatusNotice('இயக்க முறைமை: செயல்முறை திட்டமிடல் (Process Scheduling)\n| Algorithm | Best Use |'),
    false,
  );
});

test('extractReplyInfo captures conversational_search PDF answers, Tamil tables, and step_history provenance', () => {
  const info = extractReplyInfo({
    type: 'receive',
    message: {
      messageId: '38070ae8-6d71-4000-8000-000000000001',
      parentMessageId: 'user-msg-1',
      sender: { role: 'assistant' },
      is_message_streaming_in_progress: false,
      content: [
        { response_type: 'thinking', text: 'Internal reasoning step' },
        {
          response_type: 'conversational_search',
          text: 'இயக்க முறைமை\n| Algorithm | Best Use |\n| FCFS | Batch |',
        },
      ],
      step_history: [
        { tool_name: 'chat_with_docs' },
        { name: 'intelligent_text_content_simplification' },
      ],
    },
  });

  assert.equal(info.messageId, '38070ae8-6d71-4000-8000-000000000001');
  assert.equal(info.parentMessageId, 'user-msg-1');
  assert.equal(info.isPartial, false);
  assert.equal(info.isFlowNotice, false);
  assert.equal(info.isDocumentReply, true);
  assert.match(info.text, /இயக்க முறைமை/);
  assert.match(info.text, /FCFS/);
  assert.doesNotMatch(info.text, /Internal reasoning step/);
});

test('createTurnTracker deduplicates multi-event replies, ignores flow notices, and correlates native len=0 PDF turns', () => {
  const tracker = createTurnTracker(2500);

  // Native PDF upload send reports len=0 and no messageId
  const sentInfo = extractSentInfo({
    type: 'send',
    message: {},
  });
  assert.equal(sentInfo.text, '');
  const sendRes = tracker.recordSend(
    sentInfo,
    {
      kind: 'general',
      topic: 'IBM Chat Session',
      prompt: '(Sent directly in IBM chat widget)',
      level: 'Intermediate',
      language: 'Tamil',
    },
    1000,
  );
  assert.equal(sendRes.accepted, true);

  // Flow notice arrives first — must NOT increment or consume metadata
  const notice = extractReplyInfo({
    type: 'receive',
    message: {
      messageId: 'flow-notice-1',
      content: [
        {
          response_type: 'text',
          text: 'A new flow has started. This chat session is currently dedicated to the flow and will resume once the flow is complete.',
        },
      ],
    },
  });
  const noticeDecision = tracker.evaluateReceive(notice, 'Intermediate', 'Tamil', 2000);
  assert.equal(noticeDecision.action, 'ignore');
  assert.equal(noticeDecision.incrementCount, false);
  assert.equal(tracker.getPendingCount(), 1);

  // First completed PDF reply arrives with step_history proving chat_with_docs
  const reply1 = extractReplyInfo({
    type: 'receive',
    message: {
      messageId: 'pdf-reply-1',
      is_message_streaming_in_progress: false,
      content: [{ response_type: 'text', text: '| Algo | Use |\n| RR | Time-sharing |' }],
      step_history: [{ tool_name: 'chat_with_docs' }],
    },
  });
  const d1 = tracker.evaluateReceive(reply1, 'Intermediate', 'Tamil', 3000);
  assert.equal(d1.action, 'commit-new');
  assert.equal(d1.incrementCount, true);
  assert.equal(d1.correlatedMeta?.kind, 'pdf');
  assert.equal(d1.correlatedMeta?.topic, 'Uploaded PDF Summary');

  // Exact duplicate event with same messageId — ignored
  const d2 = tracker.evaluateReceive(reply1, 'Intermediate', 'Tamil', 3100);
  assert.equal(d2.action, 'ignore');
  assert.equal(d2.incrementCount, false);

  // Expanded update for same messageId — updates in place without incrementing count
  const reply1Longer = {
    ...reply1,
    text: '| Algo | Use |\n| RR | Time-sharing |\nதமிழ் விளக்கம்',
  };
  const d3 = tracker.evaluateReceive(reply1Longer, 'Intermediate', 'Tamil', 3200);
  assert.equal(d3.action, 'commit-update');
  assert.equal(d3.incrementCount, false);
  assert.equal(d3.correlatedMeta?.kind, 'pdf');
});

test('extractSentInfo captures native attachments from IBM Web Chat data.input shape', () => {
  const sent = extractSentInfo({
    type: 'send',
    data: {
      id: 'webchat-send-1',
      input: {
        text: 'Summarize this PDF',
        attachments: [{ name: 'os_notes.pdf' }],
      },
    },
  });
  assert.equal(sent.messageId, 'webchat-send-1');
  assert.equal(sent.text, 'Summarize this PDF');
  assert.equal(sent.attachmentCount, 1);
  assert.deepEqual(sent.attachmentNames, ['os_notes.pdf']);
  assert.equal(sent.hasDocumentHint, true);
});

test('parseAndValidateQuiz accepts valid Tanglish JSON quizzes and skips invalid entries strictly', () => {
  const raw = [
    'Here is your quiz:',
    '```json',
    JSON.stringify({
      title: 'TCP vs UDP',
      questions: [
        {
          id: 1,
          question: 'Which protocol is connection-oriented?',
          options: { A: 'TCP', B: 'UDP', C: 'DNS', D: 'IP' },
          correctAnswer: 'A',
          explanation: 'TCP uses a 3-way handshake.',
        },
        {
          id: 2,
          question: 'Broken question missing answer',
          options: { A: 'One', B: 'Two', C: 'Three', D: 'Four' },
        },
      ],
    }),
    '```',
  ].join('\n');

  const { quiz, error } = parseAndValidateQuiz(raw, 'Fallback');
  assert.equal(error, null);
  assert.ok(quiz);
  assert.equal(quiz.title, 'TCP vs UDP');
  assert.equal(quiz.source, 'json');
  assert.equal(quiz.questions.length, 1);
  assert.equal(quiz.questions[0].correctAnswer, 'A');
  assert.equal(quiz.warnings.length, 1);

  const bad = parseAndValidateQuiz('Just a regular paragraph with no MCQs.', 'Fallback');
  assert.equal(bad.quiz, null);
  assert.ok(bad.error);
});

test('parseAndValidateQuiz handles real IBM snake_case, array options, and nested sections shapes', () => {
  // Shape 1: mcqs + question_number + correct_answer + answer_explanation
  const s1 = parseAndValidateQuiz(
    JSON.stringify({
      mcqs: [
        {
          question_number: 1,
          question: 'BST left child rule?',
          options: { A: 'Smaller', B: 'Larger', C: 'Equal', D: 'Random' },
          correct_answer: 'A',
          answer_explanation: 'Left subtree values are smaller.',
        },
      ],
    }),
    'BST Quiz',
  );
  assert.equal(s1.quiz?.questions.length, 1);
  assert.equal(s1.quiz?.questions[0].correctAnswer, 'A');
  assert.equal(s1.quiz?.questions[0].explanation, 'Left subtree values are smaller.');

  // Shape 2: questions + array options + correct_answer
  const s2 = parseAndValidateQuiz(
    JSON.stringify({
      questions: [
        {
          id: 1,
          question: 'BST search average complexity?',
          options: ['A) O(1)', 'B) O(log n)', 'C) O(n^2)', 'D) O(2^n)'],
          correct_answer: 'B) O(log n)',
          answer_explanation: 'Balanced BST halves search space each step.',
        },
      ],
    }),
    'BST Complexity',
  );
  assert.equal(s2.quiz?.questions.length, 1);
  assert.equal(s2.quiz?.questions[0].options.B, 'O(log n)');
  assert.equal(s2.quiz?.questions[0].correctAnswer, 'B');

  // Shape 3: nested sections.practice_mcqs
  const s3 = parseAndValidateQuiz(
    JSON.stringify({
      sections: {
        overview: 'Intro',
        practice_mcqs: [
          {
            question_number: 1,
            question: 'In-order traversal of BST yields?',
            options: { A: 'Random', B: 'Reverse', C: 'Sorted ascending', D: 'Level order' },
            correct_answer: 'C',
            answer_explanation: 'Left-Root-Right visits keys in ascending order.',
          },
        ],
      },
    }),
    'BST Traversal',
  );
  assert.equal(s3.quiz?.questions.length, 1);
  assert.equal(s3.quiz?.questions[0].correctAnswer, 'C');
});
