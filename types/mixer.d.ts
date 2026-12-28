/* Types of the task mixer (shared/mixer/*, plan .pi/plan-mixer.md). Ambient: no import/export. */

type MixSubject = 'math' | 'english' | 'lengua' | 'naturales' | 'sociales' | 'cultura' | 'religion';
// Why a task was picked: unfixed mistake, time to repeat, weak / long not played topic.
type MixWhy = 'mistake' | 'due' | 'topic';

interface MixReview {
  key: string;
  topic: string;
  status: 'unfixed' | 'due';
  w: number;
  dueDay?: string;
  lastDay: string;
}

interface MixTopic {
  id: string;
  weak: number; // 0..1
  lastDay: string | null; // last UTC day with an answer in the 30-day log
  tasks: { key: string; lastDay: string | null }[]; // everything that can be shown, actionable reviews included
}

interface MixSource {
  slug: string;
  subject: MixSubject;
  lastAt: number; // epoch seconds, 0 = not in the log
  topics: MixTopic[];
  reviews: MixReview[];
}

interface MixPick {
  slug: string;
  subject: MixSubject;
  topic: string;
  key: string;
  why: MixWhy;
}

interface MixMathTask {
  kind: 'choice' | 'number' | 'column' | 'problem';
  q: string; // Spanish text of the task
  hint?: string; // explanation in the site language, shown on request (opened before answering = soft)
  uk?: string; // Ukrainian translation, if the game has one
  choices?: { value: number; label: string }[]; // choice
  column?: { op: '+' | '-' | '×'; a: number; b: number }; // column and problem (problem: the child picks + or − first)
  answer: number;
  answerText: string;
  example: { q: string; a: string; code?: string }; // for the mistake log; a wrong check() adds its code
  check(value: number): { ok: boolean; note?: string; code?: string }; // note: in the site language
  checkOp?(op: '+' | '-'): { ok: boolean; note?: string }; // problem only
}

interface MixItem extends MixPick {
  topicTitle: string;
  topicIcon: string;
  exam?: { unit: ExamUnit; art: ExamArt; task: ExamTask }; // exactly one of exam / math
  math?: MixMathTask;
}

interface MixView {
  el: HTMLElement;
  lang: string;
  destroy(): void;
}
