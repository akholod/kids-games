// Keeper Fun Games — mistake log helpers for the mistakes page (window.KFMistakes). Pure data, no DOM at load time.
//   KFMistakes.rows(log, { today, days })   → [{ key, w, s, r, n, days: [{ day, w, s, r }] }]  summed over the window, only keys with w > 0
//   KFMistakes.byDay(log, { today, days })  → [{ day, rows }]  newest day first, only days with some w > 0
// log = KF.mistakes(slug); today = UTC ISO day (YYYY-MM-DD); window = `days` days ending at today (today included).
//   KFMistakes.reviewState(row, today) → { level 0–4, status 'unfixed' | 'fixed' | 'due' | 'learned', dueDay? }  spaced return 1 / 3 / 7 days
//   KFMistakes.reviewRows(log, today)   → the 30-day rows that are unfixed or due: unfixed first, then due (oldest dueDay first)
//   KFMistakes.render(root, { slug, today, log, describe, onBack, lang? })   the «📋 My mistakes» screen inside a game (shared/mistakes.css)
//   KFMistakes.label()     text of the hub button that opens it;  KFMistakes.deepLink()  true when the page URL asks for it (?fallos)
// Texts: own KF.i18n dictionary on KF.lang (made on first use, so nothing runs at load time).
// @ts-check
'use strict';

(() => {
  const DAY_MS = 86400000;
  const DATA_DAYS = 30;

  /** ISO day `n` days before `day`. @param {string} day @param {number} n @returns {string} */
  const back = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) - n * DAY_MS).toISOString().slice(0, 10);

  /** @param {any} x */
  const num = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);

  /**
   * Rows of the days given (an array of [day, entries]): w desc, then w/n desc, then key asc.
   * @param {[string, Record<string, any>][]} dayList
   * @returns {MistakeRow[]}
   */
  const build = (dayList) => {
    /** @type {Map<string, MistakeRow>} */
    const map = new Map();
    for (const [day, entries] of dayList) {
      for (const [key, e] of Object.entries(entries || {})) {
        /** @type {MistakeRow['days'][number]} */
        const c = { day, w: num(e?.w), s: num(e?.s), r: num(e?.r) };
        if (c.w + c.s + c.r === 0) continue;
        if (Number.isFinite(e?.lr) && e.lr >= 0) c.lr = Math.floor(e.lr);
        if (Number.isFinite(e?.lw) && e.lw >= 0) c.lw = Math.floor(e.lw);
        let row = map.get(key);
        if (!row) map.set(key, (row = { key, w: 0, s: 0, r: 0, n: 0, days: [] }));
        row.w += c.w;
        row.s += c.s;
        row.r += c.r;
        row.n += c.w + c.s + c.r;
        row.days.push(c);
      }
    }
    return [...map.values()]
      .filter((r) => r.w > 0)
      .map((r) => ({ ...r, days: r.days.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)) }))
      .sort((a, b) => b.w - a.w || b.w / b.n - a.w / a.n || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  };

  /** The log's days inside the window. @param {MistakeLog | undefined} log @param {MistakeWindow} win @returns {[string, Record<string, any>][]} */
  const inWindow = (log, { today, days }) => {
    const from = back(today, Math.max(1, Math.floor(days)) - 1);
    return Object.entries(log?.days || {}).filter(([d]) => d >= from && d <= today);
  };

  /** @param {MistakeLog | undefined} log @param {MistakeWindow} win */
  const rows = (log, win) => build(inWindow(log, win));

  /** @param {MistakeLog | undefined} log @param {MistakeWindow} win */
  const byDay = (log, win) =>
    inWindow(log, win)
      .sort((/** @type {[string, any]} */ a, /** @type {[string, any]} */ b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
      .map(([day, entries]) => ({ day, rows: build([[day, entries]]) }))
      .filter((d) => d.rows.length > 0);

  /**
   * Is the task fixed: its last outcome (in the newest day with any count) is a clean right answer. Derived, never stored.
   * With order stamps: lr > lw. Only lr (no wrong / hint in the day): r > 0. No stamps (old data): a day of clean rights only.
   * @param {Pick<MistakeRow, 'days'>} row
   */
  const isFixed = (row) => {
    const d = (row?.days || []).find((x) => x.r + x.s + x.w > 0);
    if (!d) return false;
    const hasR = Number.isFinite(d.lr);
    const hasW = Number.isFinite(d.lw);
    if (hasR && hasW) return /** @type {number} */ (d.lr) > /** @type {number} */ (d.lw);
    if (hasR) return d.w + d.s === 0 && d.r > 0;
    if (hasW) return false;
    return d.r > 0 && d.s === 0 && d.w === 0;
  };

  // ---------- Spaced review (derived from the 30-day log, never stored) ----------
  const RETURN_DAYS = [0, 1, 3, 7]; // days after the fix (level 1), the 1st and the 2nd clean return

  /**
   * Where a task stands in the spaced review. Walks its days oldest first: a wrong / helped answer resets to level 0; a day that ends
   * clean (isFixed of that day) makes level 1 (anchor = that day), and from level 1–3 moves one level up when that day is on or after
   * the due day (anchor + 1 / 3 / 7 days). Level 4 = learned. Clean answers before the due day neither advance nor postpone.
   * @param {MistakeRow} row a row of rows(log, { today, days: 30 })
   * @param {string} today UTC ISO day
   * @returns {MistakeReviewState}
   */
  const reviewState = (row, today) => {
    /** @type {number} */
    let level = 0;
    let dueDay = '';
    for (const d of [...(row?.days || [])].reverse()) {
      if (d.w + d.s + d.r === 0) continue;
      if (d.w > 0 || d.s > 0) level = 0;
      if (!isFixed({ days: [d] })) continue;
      if (level === 0 || (level < 4 && d.day >= dueDay)) {
        level += 1;
        dueDay = level < 4 ? back(d.day, -RETURN_DAYS[level]) : '';
      }
    }
    if (level === 0) return { level: 0, status: 'unfixed' };
    if (level === 4) return { level: 4, status: 'learned' };
    return { level: /** @type {1 | 2 | 3} */ (level), status: today >= dueDay ? 'due' : 'fixed', dueDay };
  };

  /** @param {MistakeLog | undefined} log @param {string} today @returns {MistakeRow[]} */
  const reviewRows = (log, today) => {
    /** @type {{ row: MistakeRow, due: string }[]} */
    const unfixed = [];
    /** @type {{ row: MistakeRow, due: string }[]} */
    const due = [];
    for (const row of rows(log, { today, days: DATA_DAYS })) {
      const st = reviewState(row, today);
      if (st.status === 'unfixed') unfixed.push({ row, due: '' });
      else if (st.status === 'due') due.push({ row, due: st.dueDay || '' });
    }
    due.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0)); // stable: ties keep the ranking
    return [...unfixed, ...due].map((x) => x.row);
  };

  // ---------- Screen ----------
  const VIEWS = /** @type {const} */ (['day', '7', '30']);

  /** Ukrainian plural form of n: 1 / 2–4 / 5+. @param {number} n @param {string} one @param {string} few @param {string} many */
  const ukForm = (n, one, few, many) => {
    const a = n % 10;
    const b = n % 100;
    return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
  };
  /** «5 помилок» / «1 помилка». @param {number} n */
  const ukWrong = (n) => `${n} ${ukForm(n, 'помилка', 'помилки', 'помилок')}`;
  /** «у 3 завданнях» / «в 1 завданні». @param {number} n */
  const ukTasks = (n) => `${n} ${ukForm(n, 'завданні', 'завданнях', 'завданнях')}`;
  /** @param {number} n */
  const esWrong = (n) => `${n} ${n === 1 ? 'fallo' : 'fallos'}`;
  /** @param {number} n */
  const esTasks = (n) => `${n} ${n === 1 ? 'pregunta' : 'preguntas'}`;

  /** @type {{ uk: KFDict, es: KFDict }} */
  const DICT = {
    uk: {
      open: '📋 Мої помилки',
      eyebrow: 'Що варто потренувати',
      title: '📋 Мої помилки',
      back: 'Назад',
      views: 'Період',
      'view.day': 'По днях',
      'view.7': '7 днів',
      'view.30': '30 днів',
      days: 'Дні',
      today: 'сьогодні',
      yesterday: 'вчора',
      dayChip: (/** @type {any} */ v) => `${v.date}: ${ukWrong(v.n)}`,
      dayList: (/** @type {any} */ v) => `${v.date}: ${ukWrong(v.w)} у ${ukTasks(v.k)}`,
      top: 'Найчастіші помилки за {n} днів',
      topSum: (/** @type {any} */ v) => `${ukWrong(v.w)} у ${ukTasks(v.k)}`,
      // «5 помилок із 7 спроб», «1 помилка з 1 спроби», «2 помилки з 3 спроб»
      tries: (/** @type {any} */ v) => {
        const w = ukWrong(v.w);
        return `${w} ${w.endsWith('к') ? 'із' : 'з'} ${v.n} ${ukForm(v.n, 'спроби', 'спроб', 'спроб')}`;
      },
      soft: 'з підказкою: {n}',
      answer: 'Правильна відповідь:',
      tip: '💪 Повтори ці завдання на станціях.',
      emptyTitle: 'Чистий аркуш ✨',
      emptyText: 'Тут з’являться завдання, які варто потренувати. Поки все добре!',
      emptyPeriod: 'За {n} днів помилок немає. Так тримати! ⭐',
      prev: 'Попередня сторінка',
      next: 'Наступна сторінка',
      page: 'Сторінка {page} з {pages}',
      fixed: '✓ Виправлено',
      fixedHelp: '✓ Виправлено: останній раз — правильно і без підказки.',
      due: '🔁 Пора повторити',
      dueHelp: 'Повтори ці питання, щоб краще запам’ятати.',
      reviewStart: (/** @type {any} */ v) => `🔁 Потренувати помилки (${v.n})`,
    },
    es: {
      open: '📋 Mis fallos',
      eyebrow: 'Lo que toca practicar',
      title: '📋 Mis fallos',
      back: 'Volver',
      views: 'Periodo',
      'view.day': 'Por días',
      'view.7': '7 días',
      'view.30': '30 días',
      days: 'Días',
      today: 'hoy',
      yesterday: 'ayer',
      dayChip: (/** @type {any} */ v) => `${v.date}: ${esWrong(v.n)}`,
      dayList: (/** @type {any} */ v) => `${v.date}: ${esWrong(v.w)} en ${esTasks(v.k)}`,
      top: 'Los fallos más repetidos en {n} días',
      topSum: (/** @type {any} */ v) => `${esWrong(v.w)} en ${esTasks(v.k)}`,
      tries: (/** @type {any} */ v) => `${esWrong(v.w)} de ${v.n} ${v.n === 1 ? 'intento' : 'intentos'}`,
      soft: 'con ayuda: {n}',
      answer: 'Respuesta correcta:',
      tip: '💪 Repasa estas preguntas en las estaciones.',
      emptyTitle: 'Hoja en blanco ✨',
      emptyText: 'Aquí saldrán las preguntas que te conviene practicar. ¡De momento, todo bien!',
      emptyPeriod: 'En {n} días no hay fallos. ¡Sigue así! ⭐',
      prev: 'Página anterior',
      next: 'Página siguiente',
      page: 'Página {page} de {pages}',
      fixed: '✓ Corregido',
      fixedHelp: '✓ Corregido: la última vez, bien y sin ayuda.',
      due: '🔁 Toca repasar',
      dueHelp: 'Repasa estas preguntas para recordarlas mejor.',
      reviewStart: (/** @type {any} */ v) => `🔁 Repasar mis fallos (${v.n})`,
    },
  };
  /** @type {KFT | null} */
  let dict = null;
  /** @param {string} key @param {Record<string, any>} [vars] @returns {string} */
  const T = (key, vars) => {
    dict ||= KF.i18n(DICT);
    return dict(key, vars);
  };

  const label = () => T('open');
  const deepLink = () => {
    try {
      return new URLSearchParams(location.search).has('fallos');
    } catch {
      return false;
    }
  };

  /** @param {string} s */
  const cap = (s) => (s ? s[0].toLocaleUpperCase() + s.slice(1) : s);
  /** «сьогодні» / «вчора» / «23 листопада» (short: «23 лист.»), UTC. @param {string} day @param {string} today @param {boolean} [short] */
  const dayName = (day, today, short = false) => {
    if (day === today) return T('today');
    if (day === back(today, 1)) return T('yesterday');
    try {
      const locale = KF.lang === 'es' ? 'es-ES' : 'uk-UA';
      return new Intl.DateTimeFormat(locale, { day: 'numeric', month: short ? 'short' : 'long', timeZone: 'UTC' }).format(
        new Date(`${day}T00:00:00Z`),
      );
    } catch {
      return day;
    }
  };

  /** Cards per page: two columns on wide screens, as many rows as the window height allows (a laptop gets 2, a tall screen up to 4). */
  const perPage = () => {
    if (!matchMedia('(min-width: 760px)').matches) return 4;
    return 2 * Math.max(2, Math.min(4, Math.floor((innerHeight - 297) / 141)));
  };

  /** @type {WeakMap<HTMLElement, () => void>} redraw of the screen in a root (for resize) */
  const redraws = new WeakMap();
  let resizeWired = false;

  /**
   * Draws the mistakes screen into `root` (an empty section the game shows and hides). Views: «by day» (a day strip, newest first;
   * the day's mistakes, most first) and the most frequent ones over 7 / 30 days. Rows whose describe() is null are hidden.
   * Keys: Tab / Enter, arrows (Home / End) inside the view tabs and the day strip. Esc belongs to the game (it calls onBack itself).
   * @param {HTMLElement} root
   * @param {KFMistakesRenderOptions} opts
   */
  const render = (root, opts) => {
    const { h } = KFG;
    const { today, log } = opts;
    /** @type {Map<string, MistakeInfo | null>} */
    const infoCache = new Map();
    const info = (/** @type {string} */ key) => {
      if (!infoCache.has(key)) {
        let d = null;
        try {
          d = opts.describe(key) || null;
        } catch (e) {
          console.warn('KFMistakes.describe', key, e);
        }
        infoCache.set(key, d && typeof d.q === 'string' && d.q ? d : null);
      }
      return infoCache.get(key);
    };
    const shown = (/** @type {MistakeRow[]} */ list) => list.filter((r) => info(r.key));
    const dayList = byDay(log, { today, days: DATA_DAYS })
      .map((d) => ({ day: d.day, rows: shown(d.rows) }))
      .filter((d) => d.rows.length > 0);
    const periods = { 7: shown(rows(log, { today, days: 7 })), 30: shown(rows(log, { today, days: DATA_DAYS })) };
    const sum = (/** @type {MistakeRow[]} */ list) => list.reduce((n, r) => n + r.w, 0);

    // Review option (school units): which tasks are fixed, judged on the full 30 days, not on the selected tab.
    const review = opts.review;
    /** @type {Map<string, MistakeReviewState['status']>} */
    const status = new Map(review ? rows(log, { today, days: DATA_DAYS }).map((r) => [r.key, reviewState(r, today).status]) : []);
    const isDone = (/** @type {string} */ key) => status.get(key) === 'fixed' || status.get(key) === 'learned';
    const isDue = (/** @type {string} */ key) => status.get(key) === 'due';
    const anyFixed = dayList.some((d) => d.rows.some((r) => isDone(r.key)));
    const anyDue = dayList.some((d) => d.rows.some((r) => isDue(r.key)));

    const state = { view: /** @type {'day' | '7' | '30'} */ ('day'), day: dayList[0]?.day || today, page: 0, enter: true };

    /** Roving focus + arrows for a row of [role=tab] buttons. @param {HTMLElement} list @param {(btn: HTMLElement) => void} pick */
    const roving = (list, pick) =>
      list.addEventListener('keydown', (e) => {
        const tabs = /** @type {HTMLElement[]} */ ([...list.querySelectorAll('[role=tab]')]);
        const i = tabs.indexOf(/** @type {HTMLElement} */ (document.activeElement));
        if (i < 0) return;
        const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        const btn = tabs[(to + tabs.length) % tabs.length];
        pick(btn);
        /** @type {HTMLElement | null} */ (list.querySelector(`[data-v="${btn.dataset.v}"]`))?.focus();
      });

    const tabs = h(
      'div',
      { class: 'kfm-tabs', role: 'tablist', 'aria-label': T('views') },
      VIEWS.map((v) =>
        h('button', {
          type: 'button',
          class: 'kfm-tab',
          role: 'tab',
          id: `kfm-tab-${v}`,
          'data-v': v,
          'aria-controls': 'kfm-panel',
          text: T(`view.${v}`),
          onclick: () => setView(v),
        }),
      ),
    );
    roving(tabs, (btn) => setView(/** @type {any} */ (btn.dataset.v)));
    const bar = h('div', { class: 'kfm-bar' });
    const list = h('ol', { class: 'kfm-list' });
    const prev = h('button', { type: 'button', class: 'kfm-pg', 'aria-label': T('prev'), text: '←', onclick: () => turn(-1) });
    const next = h('button', { type: 'button', class: 'kfm-pg', 'aria-label': T('next'), text: '→', onclick: () => turn(1) });
    const pnum = h('span', { class: 'kfm-pnum', 'aria-live': 'polite' });
    const pager = h('div', { class: 'kfm-pager' }, prev, pnum, next);
    const go =
      review && review.count > 0
        ? h(
            'button',
            {
              type: 'button',
              class: 'kfm-review',
              id: 'kfm-review',
              onclick: () => review.onStart(),
            },
            window.KFUI?.icons(T('reviewStart', { n: review.count })) ?? T('reviewStart', { n: review.count }),
          )
        : null;
    const foot = h(
      'div',
      { class: 'kfm-foot-bar' },
      (anyFixed || !anyDue) && h('p', { class: 'kfm-tip', text: anyFixed ? T('fixedHelp') : T('tip') }),
      anyDue && h('p', { class: 'kfm-tip kfm-tip-due', text: T('dueHelp') }),
      pager,
      go,
    );
    const panel = h('div', { class: 'kfm-panel', id: 'kfm-panel', role: 'tabpanel' }, bar, list);
    const empty = !dayList.length;

    root.classList.add('kfm');
    root.dataset.slug = opts.slug;
    root.setAttribute('aria-labelledby', 'kfm-title');
    root.replaceChildren(
      h(
        'div',
        { class: 'kfm-head' },
        // the header's sign shows the title, its button leads back
        h(
          'div',
          { class: 'kfm-title kf-sr' },
          h('p', { class: 'eyebrow', text: T('eyebrow') }),
          h('h1', { id: 'kfm-title', text: T('title') }),
        ),
        !empty && tabs,
      ),
      ...(empty
        ? [
            h(
              'div',
              { class: 'kfm-empty' },
              h('span', { class: 'kfm-empty-ico', 'aria-hidden': 'true', text: '📋' }),
              h('h2', { text: T('emptyTitle') }),
              h('p', { text: T('emptyText') }),
            ),
          ]
        : [panel, foot]),
    );

    /** One row: count, topic chip, question (+ context), right answer, counters. @param {MistakeRow} r @param {number} i */
    const rowEl = (r, i) => {
      const d = info(r.key);
      const lang = opts.lang ? { lang: opts.lang } : {};
      // 7 / 30 days: on which days it went wrong (newest first, at most three)
      const daysOff = state.view === 'day' ? [] : r.days.filter((x) => x.w > 0);
      const extra = [
        r.s > 0 && T('soft', { n: r.s }),
        daysOff.length > 1 &&
          daysOff
            .slice(0, 3)
            .map((x) => `${dayName(x.day, today, true)}: ${x.w}`)
            .join(' · ') + (daysOff.length > 3 ? ' · …' : ''),
      ].filter(Boolean);
      const fixed = isDone(r.key);
      const due = isDue(r.key);
      return h(
        'li',
        {
          class: `kfm-row${fixed ? ' is-fixed' : ''}${due ? ' is-due' : ''}`,
          'data-fixed': fixed ? 'true' : null,
          'data-due': due ? 'true' : null,
          style: `--i:${i}${d.topic?.hue ? `;--hue:${d.topic.hue}` : ''}`,
        },
        h('span', { class: 'kfm-n', 'aria-hidden': 'true' }, String(r.w), h('small', { text: '×' })),
        h(
          'div',
          { class: 'kfm-top' },
          d.topic &&
            h(
              'span',
              { class: 'kfm-topic', title: d.topic.title },
              d.topic.icon && h('span', { 'aria-hidden': 'true', text: d.topic.icon }),
              h('span', { text: d.topic.title }),
            ),
          h('span', { class: 'kfm-count', text: T('tries', { w: r.w, n: r.n }) }),
        ),
        h('p', { class: 'kfm-q', title: d.q, ...lang, text: d.q }),
        d.ctx && h('p', { class: 'kfm-ctx', title: d.ctx, ...lang, text: d.ctx }),
        (d.a || extra.length > 0 || fixed || due) &&
          h(
            'div',
            { class: 'kfm-foot' },
            d.a &&
              h(
                'span',
                { class: 'kfm-a', title: d.a },
                h('b', { 'aria-hidden': 'true', text: '✓' }),
                h('span', { class: 'kfm-sr', text: T('answer') }),
                h('span', { ...lang, text: d.a }),
              ),
            fixed && h('span', { class: 'kfm-fixed', text: T('fixed') }),
            due && h('span', { class: 'kfm-due' }, window.KFUI?.icons(T('due')) ?? T('due')),
            extra.length > 0 && h('span', { class: 'kfm-extra', text: extra.join(' · ') }),
          ),
      );
    };

    const draw = () => {
      if (empty) return;
      const focusIn = (/** @type {Element} */ el) => el.contains(document.activeElement);
      const hadPager = focusIn(pager) ? (document.activeElement === prev ? prev : next) : null;
      const hadDays = focusIn(bar);
      for (const t of /** @type {HTMLElement[]} */ ([...tabs.children])) {
        const on = t.dataset.v === state.view;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      }
      panel.setAttribute('aria-labelledby', `kfm-tab-${state.view}`);
      /** @type {MistakeRow[]} */
      let items;
      if (state.view === 'day') {
        const cur = dayList.find((d) => d.day === state.day) || dayList[0];
        state.day = cur.day;
        items = cur.rows;
        const strip = h(
          'div',
          { class: 'kfm-days', role: 'tablist', 'aria-label': T('days') },
          dayList.map((d) => {
            const on = d.day === cur.day;
            const n = sum(d.rows);
            return h(
              'button',
              {
                type: 'button',
                class: 'kfm-day',
                role: 'tab',
                'data-v': d.day,
                'aria-selected': String(on),
                tabindex: on ? '0' : '-1',
                'aria-label': T('dayChip', { date: cap(dayName(d.day, today)), n }),
                onclick: () => setDay(d.day),
              },
              h('span', { text: cap(dayName(d.day, today, true)) }),
              h('b', { text: String(n) }),
            );
          }),
        );
        roving(strip, (btn) => setDay(btn.dataset.v));
        bar.replaceChildren(strip);
        list.setAttribute('aria-label', T('dayList', { date: cap(dayName(cur.day, today)), w: sum(items), k: items.length }));
        if (hadDays) /** @type {HTMLElement} */ (strip.querySelector('[aria-selected=true]'))?.focus();
        /** @type {HTMLElement} */ (strip.querySelector('[aria-selected=true]'))?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        const n = Number(state.view);
        items = periods[n];
        bar.replaceChildren(
          items.length
            ? h('p', { class: 'kfm-cap' }, T('top', { n }), h('span', { text: ` · ${T('topSum', { w: sum(items), k: items.length })}` }))
            : h('p', { class: 'kfm-cap kfm-none', text: T('emptyPeriod', { n }) }),
        );
        list.setAttribute('aria-label', T('top', { n }));
      }
      const size = perPage();
      const pages = Math.max(1, Math.ceil(items.length / size));
      state.page = Math.min(Math.max(0, state.page), pages - 1);
      const from = state.page * size;
      list.classList.toggle('is-enter', state.enter);
      state.enter = false;
      list.replaceChildren(...items.slice(from, from + size).map(rowEl));
      pager.hidden = pages < 2;
      prev.disabled = state.page === 0;
      next.disabled = state.page >= pages - 1;
      pnum.textContent = `${state.page + 1} / ${pages}`;
      pnum.setAttribute('aria-label', T('page', { page: state.page + 1, pages }));
      if (hadPager) (hadPager.disabled ? (hadPager === prev ? next : prev) : hadPager).focus();
    };
    /** @param {'day' | '7' | '30'} v */
    const setView = (v) => {
      if (v === state.view) return;
      state.view = v;
      state.page = 0;
      draw();
    };
    /** @param {string} day */
    const setDay = (day) => {
      if (day === state.day) return;
      state.day = day;
      state.page = 0;
      draw();
    };
    /** @param {number} d */
    const turn = (d) => {
      state.page += d;
      draw();
    };

    window.KFUI?.setBack({ label: T('back'), run: () => opts.onBack() });
    window.KFUI?.setTitle(T('title'));
    draw();
    redraws.set(root, draw);
    if (!resizeWired) {
      resizeWired = true;
      let pending = 0;
      addEventListener('resize', () => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(() => {
          for (const el of document.querySelectorAll('.kfm')) if (el instanceof HTMLElement && !el.hidden) redraws.get(el)?.();
        });
      });
    }
    const first = /** @type {HTMLElement | null} */ (
      root.querySelector('.kfm-tab[aria-selected=true]') || document.querySelector('.site-header a.kf-back')
    );
    if (opts.focus !== false) first?.focus();
  };

  window.KFMistakes = { rows, byDay, isFixed, reviewState, reviewRows, render, label, deepLink };
})();
