// Mixer: PURE choice of a round (plan .pi/plan-mixer.md). No globals, no DOM, no Date, no Math.random: `today` and `rnd` are passed in.
// Reviews first (unfixed and due), then weak / long not played topics, spread over at most 4 subjects. Types: types/mixer.d.ts

const MAX_SUBJECTS = 4;
/** A topic not played for this long is as stale as it gets. */
const STALE_DAYS = 30;

/** Days since 1970-01-01 of `YYYY-MM-DD` (calendar arithmetic, so that no clock is involved). @param {string} iso */
const dayNumber = (iso) => {
  const [y0, m, d] = iso.split('-').map(Number);
  const y = m <= 2 ? y0 - 1 : y0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m > 2 ? m - 3 : m + 9) + 2) / 5) + d - 1;
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
};

/** @param {string} a @param {string} b */
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const idOf = (/** @type {string} */ slug, /** @type {string} */ name) => `${slug} ${name}`;

/**
 * Reviews of one subject: unfixed not answered today, then due, then unfixed answered today.
 * @param {MixSource[]} sources @param {string} today @returns {MixPick[]}
 */
const reviewsOf = (sources, today) => {
  const rank = (/** @type {MixReview} */ r) => (r.status === 'due' ? 1 : r.lastDay === today ? 2 : 0);
  return sources
    .flatMap((source) => source.reviews.map((review) => ({ source, review })))
    .sort(
      (a, b) =>
        rank(a.review) - rank(b.review) ||
        (a.review.status === 'due' ? byText(a.review.dueDay || '', b.review.dueDay || '') : b.review.w - a.review.w) ||
        byText(a.review.key, b.review.key) ||
        byText(a.source.slug, b.source.slug),
    )
    .map(({ source, review }) => ({
      slug: source.slug,
      subject: source.subject,
      topic: review.topic,
      key: review.key,
      why: review.status === 'due' ? 'due' : 'mistake',
    }));
};

/** Topics of one subject with something to give besides its reviews, the best first. */
const topicsOf = (/** @type {MixSource[]} */ sources, /** @type {string} */ today, /** @type {() => number} */ rnd) =>
  sources
    .flatMap((source) => {
      const actionable = new Set(source.reviews.map((r) => r.key));
      return source.topics.map((topic) => {
        const days = topic.lastDay ? Math.max(0, Math.min(STALE_DAYS, dayNumber(today) - dayNumber(topic.lastDay))) : STALE_DAYS;
        return {
          source,
          id: idOf(source.slug, topic.id),
          topic: topic.id,
          tasks: topic.tasks.filter((t) => !actionable.has(t.key)),
          score: topic.weak + days / STALE_DAYS,
          tie: rnd(),
        };
      });
    })
    .filter((t) => t.tasks.length)
    .sort((a, b) => b.score - a.score || a.tie - b.tie);

/**
 * Never twice the same group in a row while another one has tasks left. `first` = the subject to begin with, if it has a task.
 * @param {MixPick[]} picks @param {MixSubject | null} first @returns {MixPick[]}
 */
const spread = (picks, first) => {
  const single = new Set(picks.map((p) => p.subject)).size === 1;
  /** @type {Map<string, { pick: MixPick, at: number }[]>} */
  const groups = new Map();
  picks.forEach((pick, at) => {
    const group = single ? idOf(pick.slug, pick.topic) : pick.subject;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push({ pick, at });
  });
  /** @type {MixPick[]} */
  const out = [];
  let prev = null;
  while (groups.size) {
    const others = [...groups].filter(([group]) => group !== prev);
    // with one subject the groups are topics, and every task is of it anyway
    const [group, list] =
      !out.length && groups.has(first)
        ? [first, groups.get(first)]
        : (others.length ? others : [...groups]).reduce((a, b) =>
            b[1].length > a[1].length || (b[1].length === a[1].length && b[1][0].at < a[1][0].at) ? b : a,
          );
    out.push(list.shift().pick);
    if (!list.length) groups.delete(group);
    prev = group;
  }
  return out;
};

/**
 * @param {{ sources: MixSource[], today: string, rnd: () => number, size?: number, subject?: MixSubject | null,
 *   first?: MixSubject | null }} options `first`: a started subject that is surely in the round and opens it
 * @returns {MixPick[]}
 */
export const planRound = ({ sources, today, rnd, size = 8, subject = null, first = null }) => {
  /** @type {Map<MixSubject, MixSource[]>} */
  const bySubject = new Map();
  for (const source of sources || []) {
    if (subject && source.subject !== subject) continue;
    if (!bySubject.has(source.subject)) bySubject.set(source.subject, []);
    bySubject.get(source.subject).push(source);
  }

  // subjects of the round: those with reviews (longest not practised first), then by their best topic
  const ranked = [...bySubject]
    .map(([id, list]) => ({
      id,
      reviews: reviewsOf(list, today),
      topics: topicsOf(list, today, rnd),
      lastAt: Math.max(...list.map((s) => s.lastAt)),
      tie: rnd(),
      picks: 0,
    }))
    .filter((s) => s.reviews.length || s.topics.length)
    .sort(
      (a, b) =>
        Number(!a.reviews.length) - Number(!b.reviews.length) ||
        (a.reviews.length ? a.lastAt - b.lastAt : b.topics[0].score - a.topics[0].score) ||
        a.tie - b.tie,
    );
  const chosen = ranked.slice(0, Math.max(0, Math.min(MAX_SUBJECTS, size)));
  // `first` takes the last place when it did not get one
  const wanted = ranked.find((s) => s.id === first);
  if (wanted && chosen.length && !chosen.includes(wanted)) chosen[chosen.length - 1] = wanted;
  if (!chosen.length) return [];
  let cap = chosen.length >= 3 ? 3 : chosen.length === 2 ? 4 : size;

  /** @type {MixPick[]} */
  const picks = [];
  const taken = new Set();
  const take = (/** @type {(typeof chosen)[number]} */ s, /** @type {MixPick} */ pick) => {
    picks.push(pick);
    taken.add(idOf(pick.slug, pick.key));
    s.picks++;
  };

  // one review per subject in turn
  const review = (/** @type {number} */ limit) => {
    for (let more = true; more; ) {
      more = false;
      for (const s of chosen) {
        if (picks.length >= limit) return;
        if (s.picks >= cap) continue;
        while (s.reviews.length && taken.has(idOf(s.reviews[0].slug, s.reviews[0].key))) s.reviews.shift();
        if (!s.reviews.length) continue;
        take(s, s.reviews.shift());
        more = true;
      }
    }
  };

  const used = new Set();
  const free = (/** @type {(typeof chosen)[number]['topics'][number]} */ t) =>
    t.tasks.filter((task) => !taken.has(idOf(t.source.slug, task.key)));
  const fromTopics = () => {
    while (picks.length < size) {
      const open = chosen.filter((s) => s.picks < cap && s.topics.some((t) => free(t).length));
      if (!open.length) return;
      const s = open.reduce((a, b) => (b.picks < a.picks ? b : a));
      const left = s.topics.filter((t) => free(t).length);
      let topic = left.find((t) => !used.has(t.id));
      if (!topic) {
        for (const t of s.topics) used.delete(t.id);
        topic = left[0];
      }
      used.add(topic.id);
      // never answered first, then the longest ago
      const [best] = free(topic)
        .map((task) => ({ task, tie: rnd() }))
        .sort((a, b) => byText(a.task.lastDay || '', b.task.lastDay || '') || a.tie - b.tie);
      take(s, { slug: topic.source.slug, subject: s.id, topic: topic.topic, key: best.task.key, why: 'topic' });
    }
  };

  // a place stays for every subject without reviews: each chosen subject gets at least one task
  const withReviews = chosen.filter((s) => s.reviews.length).length;
  review(Math.max(size - (chosen.length - withReviews), Math.min(size, withReviews)));
  fromTopics();
  if (picks.length < size) {
    cap = size;
    review(size);
    fromTopics();
  }
  return spread(picks, first);
};
