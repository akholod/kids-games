// Renderers of the speaking task types of «Bedroom» (English Unit 2): window.EB_TYPES = { guessRoom, sorry } → KFExam.mount.
// guessRoom = the teacher's speaking game «guess the room» (role 'ask': the child asks the alien; role 'answer': the alien asks),
// sorry = the «I'm sorry for breaking your …» role play. Speech in with EBSpeak (speak.js), the alien's lines out with KFG.say
// (a clip from shared/audio.js, else a device voice); the room logic is EBRooms (rooms.js), the drawings EBArt (art.js).
// Without a microphone (or after two misses in a turn) the child builds the phrase from word tiles / picks it among options.
// @ts-check
'use strict';

window.EB_TYPES = (() => {
  const S_ES = {
    mic: 'Habla',
    micStop: 'Parar',
    micAria: 'Hablar en inglés',
    kSpace: 'Espacio',
    listening: 'Te escucho…',
    micIdle: 'Toca el micro y habla en inglés.',
    tapStop: 'Te escucho… Toca otra vez para parar.',
    privacy: 'Para entenderte, el navegador puede enviar tu voz a Google o Apple.',
    noMic: 'Sin micrófono: construye la frase con las fichas.',
    noMicPick: 'Sin micrófono: elige tu frase.',
    noSpeech: 'No te he oído. Toca 🎤 y habla otra vez.',
    notUnderstood: ({ t }) => `He oído «${t}», pero no te entiendo. ¡Otra vez!`,
    twoFails: 'Cuesta, ¿eh? Usa las fichas.',
    twoFailsPick: 'Cuesta, ¿eh? Elige tu frase.',
    tiles: 'Fichas',
    tilesAria: 'Construir la frase con fichas',
    almost: 'Casi:',
    sayAgain: '¡Dilo otra vez!',
    ask: 'Preguntar',
    erase: 'Borrar',
    pickNext: 'Elige la primera ficha.',
    pickThing: '¿Qué cosa?',
    pickPrep: '¿Dónde?',
    pickRef: '¿Al lado de qué?',
    pickRoom: '¿Qué habitación?',
    ready: '¡Lista! Pulsa Preguntar.',
    typing: 'El alien piensa…',
    replay: 'Escuchar otra vez',
    roomAria: ({ r }) => `Room ${r}`,
    roomOut: ({ r }) => `Room ${r}, tachada`,
    askHelp: 'El alien ha elegido una habitación en secreto. ¡Pregunta en inglés y adivina cuál es!',
    crossHelp: 'Toca las habitaciones que ya no pueden ser para tacharlas.',
    guessLeft: '¡No! Te queda otra oportunidad.',
    yourRoom: 'Tu habitación',
    answerHelp: 'Contesta en inglés: mira bien tu habitación.',
    lookRoom: 'Mira bien tu habitación y contesta otra vez.',
    answerAgain: ({ t }) => `He oído «${t}». Mira tu habitación y contesta con Yes o No.`,
    lastTurn: 'El alien cree que lo sabe. ¿Tiene razón?',
    orPick: 'O elige tu respuesta:',
    orPickLine: 'O elige tu frase:',
    pick: 'Elige tu respuesta:',
    pickLine: 'Elige tu frase:',
    cueSorry: 'Pide perdón: lo has roto tú.',
    cueWorry: 'Dile que no pasa nada.',
    cueRepair: 'Propón arreglarlo.',
    cueRepairThem: 'Propón arreglarlas.',
    cueHelp: 'Di que es buena idea y quién puede ayudar.',
    cueBroken: 'Se ha roto',
    yourTurn: 'Te toca',
    lookCue: 'Fíjate en la pista y elige otra.',
    seeLine: 'Así se dice:',
    kGuess: 'Espacio: hablar · 1–9, 0, Q–P: fichas · A–D: tachar · Enter: preguntar · ⌫: borrar',
    kGuessVoice: 'Espacio: hablar · A–D: tachar · R: escuchar otra vez',
    kAnswer: 'Espacio: hablar · 1–4: respuesta · R: escuchar otra vez',
    kSorry: 'Espacio: hablar · 1–3: frase · R: escuchar otra vez',
    kSorryVoice: 'Espacio: hablar · R: escuchar otra vez',
    sorryA: 'Tú pides perdón y propones arreglarlo.',
    sorryB: 'Tú dices que no pasa nada y quién puede ayudar.',
  };
  /** @type {typeof S_ES} */
  const S_UK = {
    mic: 'Говори',
    micStop: 'Стоп',
    micAria: 'Говорити англійською',
    kSpace: 'Пробіл',
    listening: 'Слухаю…',
    micIdle: 'Торкнись мікрофона і говори англійською.',
    tapStop: 'Слухаю… Торкнись ще раз, щоб зупинити.',
    privacy: 'Щоб тебе зрозуміти, браузер може надсилати голос до Google чи Apple.',
    noMic: 'Без мікрофона: склади фразу зі слів.',
    noMicPick: 'Без мікрофона: вибери свою фразу.',
    noSpeech: 'Не чую тебе. Торкнись 🎤 і скажи ще раз.',
    notUnderstood: ({ t }) => `Чую «${t}», але не розумію. Ще раз!`,
    twoFails: 'Не виходить голосом? Склади фразу зі слів.',
    twoFailsPick: 'Не виходить голосом? Вибери фразу.',
    tiles: 'Слова',
    tilesAria: 'Скласти фразу зі слів',
    almost: 'Майже:',
    sayAgain: 'Скажи ще раз!',
    ask: 'Запитати',
    erase: 'Стерти',
    pickNext: 'Вибери перше слово.',
    pickThing: 'Яка річ?',
    pickPrep: 'Де?',
    pickRef: 'Біля чого?',
    pickRoom: 'Яка кімната?',
    ready: 'Готово! Натисни «Запитати».',
    typing: 'Прибулець думає…',
    replay: 'Послухати ще раз',
    roomAria: ({ r }) => `Room ${r}`,
    roomOut: ({ r }) => `Room ${r}, закреслена`,
    askHelp: 'Прибулець таємно вибрав кімнату. Питай англійською і вгадай, яку!',
    crossHelp: 'Торкнись кімнат, які вже не підходять, щоб їх закреслити.',
    guessLeft: 'Ні! Ще одна спроба.',
    yourRoom: 'Твоя кімната',
    answerHelp: 'Відповідай англійською: дивись уважно на свою кімнату.',
    lookRoom: 'Подивись уважно на свою кімнату і відповідай ще раз.',
    answerAgain: ({ t }) => `Чую «${t}». Подивись на свою кімнату і відповідай Yes або No.`,
    lastTurn: 'Прибулець думає, що вгадав. Чи так це?',
    orPick: 'Або вибери відповідь:',
    orPickLine: 'Або вибери свою фразу:',
    pick: 'Вибери відповідь:',
    pickLine: 'Вибери свою фразу:',
    cueSorry: 'Попроси вибачення: це зламалося через тебе.',
    cueWorry: 'Скажи, що нічого страшного.',
    cueRepair: 'Запропонуй це полагодити.',
    cueRepairThem: 'Запропонуй їх полагодити.',
    cueHelp: 'Погодься і скажи, хто може допомогти.',
    cueBroken: 'Зламалося',
    yourTurn: 'Твоя черга',
    lookCue: 'Подивись на підказку і вибери іншу.',
    seeLine: 'Ось як це кажуть:',
    kGuess: 'Пробіл: говорити · 1–9, 0, Q–P: слова · A–D: закреслити · Enter: запитати · ⌫: стерти',
    kGuessVoice: 'Пробіл: говорити · A–D: закреслити · R: послухати ще раз',
    kAnswer: 'Пробіл: говорити · 1–4: відповідь · R: послухати ще раз',
    kSorry: 'Пробіл: говорити · 1–3: фраза · R: послухати ще раз',
    kSorryVoice: 'Пробіл: говорити · R: послухати ще раз',
    sorryA: 'Ти просиш вибачення і пропонуєш полагодити.',
    sorryB: 'Ти кажеш, що нічого страшного, і хто може допомогти.',
  };
  const U = KF.i18n({ uk: S_UK, es: S_ES });
  const EN = 'en';
  const NOTE_KEY = 'kf-eb-mic-note';
  /** Keys of the tiles / options, in screen order: the digit row, then the row below it. */
  const KEYS = '1234567890qwertyuiop';
  const HELPERS = /** @type {Record<string, string>} */ ({
    mum: '👩',
    dad: '👨',
    brother: '👦',
    sister: '👧',
    grandad: '👴',
    grandma: '👵',
    friend: '🧒',
    teacher: '🧑‍🏫',
  });
  const MIC_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7"/></svg>';
  const STOP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3"/></svg>';

  const rooms = () => window.EBRooms;
  /** speak.js (window.EBSpeak). */
  const speech = () => window.EBSpeak;
  const rnd = () => Math.random();
  const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, KFG.reduced() ? 0 : ms));
  /** «is there a rug» → «Is there a rug?» (what the mic heard, as a sentence). */
  const pretty = (/** @type {string} */ t, end = '?') => {
    const s = String(t).trim().replace(/\s+/g, ' ');
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1) + (/[.?!]$/.test(s) ? '' : end);
  };
  const noteSeen = () => {
    try {
      return localStorage.getItem(NOTE_KEY) === '1';
    } catch {
      return false;
    }
  };
  const markNoteSeen = () => {
    try {
      localStorage.setItem(NOTE_KEY, '1');
    } catch {
      // private mode
    }
  };
  const say = (/** @type {string} */ text) => {
    if (speech()?.listening()) return;
    KFG.say(text, EN);
  };

  // Esc while the mic listens = stop listening (instead of the engine's «leave the round?»). Capture: before KFG.keys.
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && speech()?.listening()) {
        e.preventDefault();
        e.stopPropagation();
        speech().abort();
      }
    },
    true,
  );

  // The engine's feedback bar is added under the work area: its height (--eb-fb on #play) lets the unit CSS shrink the task by
  // just that much once it shows (index.html: --eb-h), so the page never scrolls after an answer.
  let fbWatched = false;
  const watchFeedback = () => {
    const fb = document.getElementById('feedback');
    const play = document.getElementById('play');
    if (fbWatched || !fb || !play) return;
    fbWatched = true;
    new ResizeObserver(() => play.style.setProperty('--eb-fb', `${fb.offsetHeight}px`)).observe(fb);
  };

  // ---------- the talk panel: chat bubbles + the big mic + a fallback area ----------
  /**
   * @param {ExamRendererCtx} ctx
   * @param {{ onHeard: (texts: string[]) => void, altKind: 'tiles' | 'pick', phrases?: () => string[], kbdVoice: string, kbdAlt: string }} o
   */
  const talk = (ctx, o) => {
    const { h, shake } = ctx;
    const E = speech();
    watchFeedback();
    let fails = 0;
    let off = false;
    let lastThem = '';
    const log = h('div', { class: 'eb-log', id: 'eb-log', role: 'log', 'aria-live': 'polite', lang: EN });
    const micText = h('span', { class: 'eb-mic-text', text: U('mic') });
    const mic = h(
      'button',
      { type: 'button', class: 'eb-mic', id: 'eb-mic', 'data-state': 'idle', 'aria-label': U('micAria'), onclick: () => toggle() },
      h(
        'span',
        { class: 'eb-mic-ico' },
        h('span', { class: 'eb-ico-mic', html: MIC_SVG }),
        h('span', { class: 'eb-ico-stop', html: STOP_SVG }),
      ),
      micText,
      h('kbd', { text: U('kSpace') }),
    );
    // The mic's state line (idle hint / listening / a warning), beside the mic or under the fallback.
    const note = h('p', { class: 'eb-note', id: 'eb-note', role: 'status' });
    const privacy = noteSeen() ? null : h('p', { class: 'eb-privacy', text: U('privacy') });
    const alt = h('div', { class: 'eb-alt', id: 'eb-alt', hidden: true });
    const altBtn = h(
      'button',
      {
        type: 'button',
        class: 'eb-alt-btn',
        id: 'eb-alt-btn',
        'aria-expanded': 'false',
        'aria-controls': 'eb-alt',
        'aria-label': U('tilesAria'),
        onclick: () => showAlt(!!alt.hidden),
      },
      h('span', { 'aria-hidden': 'true', text: '🧩' }),
      U('tiles'),
    );
    const kbd = ctx.kbdHint(o.kbdVoice);
    const el = h('div', { class: 'eb-talk' }, log, h('div', { class: 'eb-controls' }, mic, note, altBtn, alt, privacy, kbd));
    // The chat keeps its last line in view when the controls below it grow (the fallback opens) or shrink.
    new ResizeObserver(() => (log.scrollTop = log.scrollHeight)).observe(log);
    /** @type {HTMLElement | null} the live text while the mic listens: a pale bubble of the child's */
    let ghost = null;

    const setNote = (/** @type {string} */ text, tone = '') => {
      note.textContent = text || (off || el.classList.contains('is-locked') ? '' : U('micIdle'));
      note.dataset.tone = text ? tone : '';
    };
    const showAlt = (/** @type {boolean} */ on) => {
      alt.hidden = !on;
      altBtn.setAttribute('aria-expanded', String(on));
      el.classList.toggle('alt-open', on);
      kbd.textContent = on ? o.kbdAlt : o.kbdVoice;
    };
    const goOff = () => {
      off = true;
      el.classList.add('mic-off');
      mic.hidden = true;
      altBtn.hidden = true;
      privacy?.remove();
      showAlt(true);
      kbd.textContent = o.kbdAlt.split(' · ').slice(1).join(' · ');
      setNote(U(o.altKind === 'tiles' ? 'noMic' : 'noMicPick'), 'off');
    };
    const setState = (/** @type {'idle' | 'listening'} */ s) => {
      mic.dataset.state = s;
      micText.textContent = U(s === 'listening' ? 'micStop' : 'mic');
      mic.setAttribute('aria-pressed', String(s === 'listening'));
      el.classList.toggle('is-listening', s === 'listening');
    };
    const dropGhost = () => {
      ghost?.remove();
      ghost = null;
    };
    const toggle = () => {
      if (off || ctx.answered() || el.classList.contains('is-locked')) return;
      if (E.listening()) {
        E.stop();
        return;
      }
      if (!E.supported()) return goOff();
      if (privacy) markNoteSeen();
      setState('listening');
      setNote(U('tapStop'), 'live');
      dropGhost();
      ghost = bubble('eb-me is-ghost', h('span', { class: 'eb-say', text: U('listening') }));
      E.listen({
        lang: 'en-GB',
        alts: 5,
        timeoutMs: 7000,
        phrases: o.phrases?.() || [],
        onInterim: (t) => {
          if (ghost) ghost.firstElementChild.textContent = t;
          log.scrollTop = log.scrollHeight;
        },
      }).then((res) => {
        setState('idle');
        dropGhost();
        if (!el.isConnected || ctx.answered()) return;
        if ('error' in res) {
          if (res.error === 'aborted') return setNote('');
          if (E.blocked()) return goOff();
          setNote(U('noSpeech'), 'warn');
          return fail();
        }
        setNote('');
        o.onHeard(res.texts);
      });
    };
    /** A turn the mic did not get: after the 2nd one the fallback opens. */
    const fail = () => {
      fails++;
      shake(mic);
      if (fails >= 2 && alt.hidden) {
        showAlt(true);
        setNote(U(o.altKind === 'tiles' ? 'twoFails' : 'twoFailsPick'), 'warn');
      }
    };
    const bubble = (/** @type {string} */ cls, /** @type {KFGKid[]} */ ...kids) => {
      const b = h('div', { class: `eb-b ${cls}` }, ...kids);
      if (ghost && ghost !== b && ghost.parentNode === log) log.insertBefore(b, ghost);
      else log.append(b);
      log.scrollTop = log.scrollHeight;
      return b;
    };
    /** The alien says a line: thinking dots, then the bubble and its clip. */
    const them = async (/** @type {string} */ text, think = 550) => {
      if (think && !KFG.reduced()) {
        const dots = bubble('eb-them eb-typing', h('span', { 'aria-label': U('typing') }, h('i'), h('i'), h('i')));
        await wait(think);
        dots.remove();
      }
      if (!el.isConnected) return;
      lastThem = text;
      bubble(
        'eb-them',
        h('span', { class: 'eb-ava', 'aria-hidden': 'true', text: '👽' }),
        h('span', { class: 'eb-say', text }),
        h(
          'button',
          { type: 'button', class: 'eb-replay', 'aria-label': U('replay'), title: U('replay'), onclick: () => say(text) },
          h('span', { 'aria-hidden': 'true', text: '🔊' }),
        ),
      );
      say(text);
    };
    /** The child's line: ok = green, almost = amber, unknown = not understood, shown = the right line after a miss. */
    const me = (/** @type {string} */ text, /** @type {'' | 'ok' | 'almost' | 'wrong' | 'unknown' | 'shown'} */ tone = 'ok') =>
      bubble(`eb-me${tone ? ` is-${tone}` : ''}`, h('span', { class: 'eb-say', text }));
    /** A coach line (UI language): «Casi: Are there lights?». */
    const coach = (/** @type {KFGKid[]} */ ...kids) => bubble('eb-coach', ...kids);
    const lock = (/** @type {boolean} */ on) => {
      el.classList.toggle('is-locked', on);
      if (!note.dataset.tone) setNote('');
    };
    const end = () => {
      E?.abort();
      lock(true);
      el.classList.add('is-ended');
      mic.disabled = true;
      altBtn.disabled = true;
      alt.hidden = true;
      el.classList.remove('alt-open');
      note.textContent = '';
    };
    setNote('');

    if (!E?.supported()) setTimeout(goOff);
    return {
      el,
      alt,
      mic,
      toggle,
      fail,
      setNote,
      showAlt,
      them,
      me,
      coach,
      lock,
      end,
      noteTone: () => note.dataset.tone || '',
      turnDone: () => {
        fails = 0;
      },
      replay: () => lastThem && say(lastThem),
      isOff: () => off,
      altOpen: () => !alt.hidden,
    };
  };

  /** Space anywhere in the task (but on the mic itself, whose click does it) = the mic; R = the alien's last line again. */
  const wireKeys = (/** @type {HTMLElement} */ root, /** @type {ReturnType<typeof talk>} */ t) => {
    root.addEventListener('keydown', (e) => {
      if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey || e.target === t.mic) return;
      e.preventDefault();
      e.stopPropagation();
      t.toggle();
    });
  };

  /** «Or pick …» beside a working mic, «Pick …» without one (CSS shows one of the two). */
  const pickLabel = (/** @type {KFGAPI['h']} */ h, /** @type {string} */ withMic, /** @type {string} */ noMic) =>
    h('p', { class: 'eb-step' }, h('span', { class: 'eb-with-mic', text: U(withMic) }), h('span', { class: 'eb-no-mic', text: U(noMic) }));

  /** Numbered chip buttons (key label on each). */
  const chips = (
    /** @type {KFGAPI['h']} */ h,
    /** @type {{ text: string, value: string, cls?: string }[]} */ items,
    /** @type {(value: string, i: number) => void} */ onPick,
  ) =>
    items.map((it, i) =>
      h(
        'button',
        {
          type: 'button',
          class: `eb-chip${it.cls ? ` ${it.cls}` : ''}`,
          'data-value': it.value,
          'data-key': KEYS[i] || '',
          onclick: () => onPick(it.value, i),
        },
        KEYS[i] && h('kbd', { text: KEYS[i].toUpperCase() }),
        h('span', { text: it.text }),
      ),
    );
  const keyIndex = (/** @type {KeyboardEvent} */ e) => KEYS.indexOf(e.key.toLowerCase());

  // ---------- the four rooms ----------
  /**
   * @param {ExamRendererCtx} ctx
   * @param {readonly EBRoom[]} list
   * @param {{ secret?: string, onTap?: (id: string) => void }} o
   */
  const roomGrid = (ctx, list, o) => {
    const { h } = ctx;
    /** @type {Record<string, HTMLElement>} */
    const els = {};
    const grid = h(
      'div',
      { class: `eb-rooms${o.onTap ? ' can-cross' : ''}`, role: o.onTap ? 'group' : null },
      list.map((room) => {
        const art = ctx.art?.room?.(room, { small: true });
        const kids = [
          h(
            'span',
            { class: 'eb-rcard-art' },
            art || h('span', { class: 'eb-rcard-missing', text: `Room ${room.id}: ${room.things.join(', ')}` }),
          ),
          room.id === o.secret && h('span', { class: 'eb-rcard-you', text: `★ ${U('yourRoom')}` }),
          h('span', { class: 'eb-x', 'aria-hidden': 'true' }),
        ];
        const el = o.onTap
          ? h(
              'button',
              {
                type: 'button',
                class: 'eb-rcard',
                'data-room': room.id,
                'aria-pressed': 'false',
                'aria-label': U('roomAria', { r: room.id }),
                onclick: () => o.onTap?.(room.id),
              },
              h('kbd', { text: room.id }),
              kids,
            )
          : h('div', { class: 'eb-rcard', 'data-room': room.id, role: 'img', 'aria-label': U('roomAria', { r: room.id }) }, kids);
        if (room.id === o.secret) el.classList.add('is-secret');
        els[room.id] = el;
        return el;
      }),
    );
    /** by: 'me' = the child's cross, 'them' = the alien's */
    const cross = (/** @type {string} */ id, /** @type {boolean} */ on, by = 'me') => {
      const el = els[id];
      if (!el) return;
      el.classList.toggle('is-out', on);
      el.dataset.by = on ? by : '';
      if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(on));
      el.setAttribute('aria-label', U(on ? 'roomOut' : 'roomAria', { r: id }));
    };
    const isOut = (/** @type {string} */ id) => !!els[id]?.classList.contains('is-out');
    return { grid, els, cross, isOut };
  };

  /** Rooms of the task: the teacher's sheet or a fresh random four. */
  const roomsOf = (/** @type {EBGuessRoomTask} */ task, /** @type {ExamArt | undefined} */ art) => {
    const R = rooms();
    // Only rooms the drawing shows exactly as specified (no thing missing, none extra), when art.js can tell.
    const check = typeof art?.roomCheck === 'function' ? art.roomCheck : null;
    /** @type {((r: EBRoom) => boolean) | undefined} */
    const accept = check
      ? (r) => {
          const c = check(r);
          return !c?.extra?.length && !c?.missing?.length;
        }
      : undefined;
    /** @type {readonly EBRoom[]} */
    let list = R.EXAM_ROOMS;
    if (task.set !== 'exam') {
      try {
        list = R.makeRooms(rnd, accept);
      } catch (e) {
        console.warn('EB: random rooms failed, the sheet rooms instead', e);
      }
    }
    return list;
  };
  const thingEn = (/** @type {string} */ key) => rooms().THINGS[key]?.en || key.replace(/-/g, ' ');
  const thingsOf = (/** @type {readonly EBRoom[]} */ list) => {
    const keys = new Set(list.flatMap((r) => [...r.things, ...(r.rel || []).flatMap((x) => [x.thing, x.ref, x.ref2 || x.ref])]));
    return Object.keys(rooms().THINGS).filter((k) => keys.has(k));
  };

  // ---------- guessRoom ----------
  /** @type {ExamRenderer<EBGuessRoomTask>} */
  const guessRoom = (task, work, ctx) => {
    const R = rooms();
    if (!R || !ctx.art?.room)
      return ctx.fallback(task, work, [
        { text: 'Are there lights?', ok: true },
        { text: 'Is there lights?', ok: false },
        { text: 'Are there a lights?', ok: false },
      ]);
    speech()?.abort();
    KFG.hush();
    const { h } = ctx;
    const list = roomsOf(task, ctx.art);
    const role = task.role === 'answer' ? 'answer' : 'ask';
    const secret = ctx.pick(list);
    const root = h('div', { class: 'eb-game eb-guess', 'data-role': role, 'data-phase': 'play' });
    if (KF.TEST_MODE) root.dataset.secret = secret.id;
    if (role === 'ask') playAsk(work, ctx, root, list, secret, R);
    else playAnswer(work, ctx, root, list, secret, R);
  };

  /**
   * Role 'ask': the child asks, the alien answers about its secret room.
   * @param {HTMLElement} work @param {ExamRendererCtx} ctx @param {HTMLElement} root
   * @param {readonly EBRoom[]} list @param {EBRoom} secret @param {EBRoomsApi} R
   */
  const playAsk = (work, ctx, root, list, secret, R) => {
    const { h, resolve, answered, setKeys, shake } = ctx;
    let guesses = 0;
    let crossedOnce = false;
    let asked = 0;
    const rg = roomGrid(ctx, list, {
      onTap: (id) => {
        if (answered()) return;
        rg.cross(id, !rg.isOut(id));
        crossedOnce = true;
        if (t.noteTone() === 'tip') t.setNote('');
      },
    });
    const things = thingsOf(list);

    // The tile builder: one step at a time (start → thing → prep → ref [→ ref2] | start → room).
    /** @type {{ kind: string, value: string, text: string }[]} */
    let built = [];
    const strip = h('p', { class: 'eb-strip', id: 'eb-strip', lang: 'en', 'aria-live': 'polite' });
    const stepLabel = h('p', { class: 'eb-step' });
    const chipBox = h('div', { class: 'eb-chips', id: 'eb-chips', lang: 'en' });
    const eraseBtn = h(
      'button',
      { type: 'button', class: 'btn btn-light eb-erase', 'aria-label': U('erase'), title: U('erase'), onclick: () => erase() },
      h('span', { 'aria-hidden': 'true', text: '⌫' }),
    );
    const askBtn = h(
      'button',
      { type: 'button', class: 'btn btn-dark eb-ask', id: 'eb-ask', onclick: () => submitTiles() },
      `${U('ask')} ✓`,
    );
    const STARTS = [
      { text: 'Is there a', value: 'is-a' },
      { text: 'Is there an', value: 'is-an' },
      { text: 'Are there', value: 'are' },
      { text: 'Is the', value: 'is-the' },
      { text: 'Are the', value: 'are-the' },
      { text: 'It is Room', value: 'room', cls: 'is-guess' },
    ];
    const head = () => built[0]?.value;
    /** What comes next: the step name, or '' when the question is complete. */
    const step = () => {
      const n = built.length;
      if (!n) return 'start';
      if (head() === 'room') return n < 2 ? 'room' : '';
      if (head() === 'is-the' || head() === 'are-the') {
        if (n === 1) return 'thing';
        if (n === 2) return 'prep';
        if (n === 3) return 'ref';
        if (n === 4 && built[2].value === 'between') return 'ref2';
        return '';
      }
      return n < 2 ? 'thing' : '';
    };
    const sentence = () => {
      if (!built.length) return '';
      const words = built.map((b, i) =>
        b.kind === 'ref' ? `the ${b.text}` : b.kind === 'ref2' ? `and the ${b.text}` : i === 0 ? b.text : b.text,
      );
      return words.join(' ') + (step() ? '' : head() === 'room' ? '!' : '?');
    };
    const options = () => {
      const s = step();
      if (s === 'start') return STARTS;
      if (s === 'thing' || s === 'ref' || s === 'ref2')
        return things
          .filter((k) => !(s !== 'thing' && built.some((b) => b.kind === 'thing' && b.value === k)))
          .map((k) => ({ text: thingEn(k), value: k }));
      if (s === 'prep') return Object.keys(R.PREPS).map((k) => ({ text: R.PREPS[k].en, value: k }));
      if (s === 'room') return list.map((r) => ({ text: r.id, value: r.id }));
      return [];
    };
    const drawTiles = () => {
      const s = step();
      strip.replaceChildren(
        ...built.map((b) =>
          h('span', {
            class: `eb-word is-${b.kind}`,
            text: b.kind === 'ref' ? `the ${b.text}` : b.kind === 'ref2' ? `and the ${b.text}` : b.text,
          }),
        ),
        s
          ? h('span', { class: 'eb-caret', 'aria-hidden': 'true' })
          : h('span', { class: 'eb-word is-end', text: head() === 'room' ? '!' : '?' }),
      );
      strip.classList.toggle('is-empty', !built.length);
      stepLabel.textContent = U(
        { start: 'pickNext', thing: 'pickThing', prep: 'pickPrep', ref: 'pickRef', ref2: 'pickRef', room: 'pickRoom', '': 'ready' }[s],
      );
      chipBox.replaceChildren(...chips(h, options(), (v) => put(v)));
      chipBox.dataset.step = s || 'done';
      eraseBtn.disabled = !built.length;
      askBtn.disabled = !!s;
      root.dataset.step = s || 'done';
    };
    const put = (/** @type {string} */ v) => {
      if (answered()) return;
      const s = step();
      const o = options().find((x) => x.value === v);
      if (!s || !o) return;
      built.push({ kind: s, value: v, text: o.text });
      drawTiles();
      if (!step()) askBtn.focus({ preventScroll: true });
    };
    const erase = () => {
      if (answered() || !built.length) return;
      built.pop();
      drawTiles();
    };
    const submitTiles = () => {
      if (answered() || step()) return shake(strip);
      const text = sentence();
      built = [];
      drawTiles();
      handle([text], true);
    };
    const t = talk(ctx, {
      onHeard: (texts) => handle(texts, false),
      altKind: 'tiles',
      phrases: () => ['Is there a', 'Are there', 'Is the', 'It is Room', ...things.map(thingEn)],
      kbdVoice: U('kGuessVoice'),
      kbdAlt: U('kGuess'),
    });
    t.alt.append(h('div', { class: 'eb-strip-row' }, strip, eraseBtn, askBtn), stepLabel, chipBox);
    drawTiles();

    /** A question (or a guess) from the mic (several alternatives) or the tiles (one text). */
    const handle = (/** @type {string[]} */ texts, /** @type {boolean} */ tiles) => {
      if (answered() || root.dataset.phase !== 'play') return;
      const q = R.bestQuestion(texts);
      if (!q) {
        t.me(pretty(texts[0]), 'unknown');
        t.setNote(U('notUnderstood', { t: texts[0] }), 'warn');
        if (!tiles) t.fail();
        return;
      }
      if (q.kind === 'guess') return guess(q, tiles);
      if (!q.ok) {
        t.me(pretty(q.heard), 'almost');
        t.coach(h('b', { text: `${U('almost')} ` }), h('span', { lang: 'en', class: 'eb-fix', text: q.fix || '' }), ` ${U('sayAgain')}`);
        if (q.fix) KFG.say(q.fix, EN);
        if (!tiles) t.fail();
        return;
      }
      t.turnDone();
      t.me(tiles ? R.questionText(q) : pretty(q.heard), 'ok');
      asked++;
      root.dataset.asked = String(asked);
      const ans = R.answer(secret, q);
      void t.them(ans).then(() => {
        if (!crossedOnce && asked === 1 && root.isConnected && !answered()) {
          t.setNote(U('crossHelp'), 'tip');
        }
      });
    };
    const guess = (/** @type {EBQuestion & { heard: string }} */ q, /** @type {boolean} */ tiles) => {
      const id = q.room;
      const reply = R.answer(secret, q);
      guesses++;
      t.turnDone();
      t.me(tiles || !/\broom\b/i.test(q.heard) ? `It is Room ${id}!` : pretty(q.heard, '!'), 'ok');
      if (id === secret.id) {
        root.dataset.phase = 'won';
        rg.els[id]?.classList.add('is-found');
        t.end();
        void t
          .them(reply)
          .then(() => wait(500))
          .then(() => resolve(true, { soft: guesses > 1 }));
        return;
      }
      rg.cross(id, true, 'them');
      if (guesses < 2) {
        void t.them(reply);
        t.setNote(U('guessLeft'), 'warn');
        return;
      }
      root.dataset.phase = 'lost';
      t.end();
      rg.els[secret.id]?.classList.add('is-found');
      for (const r of list) if (r.id !== secret.id) rg.cross(r.id, true, rg.isOut(r.id) ? rg.els[r.id].dataset.by || 'me' : 'them');
      void t
        .them(reply)
        .then(() => wait(400))
        .then(() => resolve(false, { answer: `Room ${secret.id}` }));
    };

    const side = h('div', { class: 'eb-side' }, h('p', { class: 'eb-help', text: U('askHelp') }), t.el);
    root.append(rg.grid, side);
    work.append(root);
    wireKeys(root, t);
    setKeys((e) => {
      if (answered()) return false;
      if (e.key === ' ') return t.toggle(), true;
      const k = e.key.toLowerCase();
      if ('abcd'.includes(k) && k.length === 1 && rg.els[k.toUpperCase()]) {
        rg.els[k.toUpperCase()].click();
        return true;
      }
      if (k === 'r' && !t.altOpen()) return t.replay(), true;
      if (!t.altOpen()) return false;
      if (e.key === 'Enter') return submitTiles(), true;
      if (e.key === 'Backspace' || e.key === 'Delete') return erase(), true;
      const i = keyIndex(e);
      const o = options()[i];
      if (i >= 0 && o) return put(o.value), true;
      return false;
    });
  };

  /** The two short answers of a form. */
  const SHORT = /** @type {Record<string, [string, string]>} */ ({
    'there is': ['Yes, there is.', "No, there isn't."],
    'there are': ['Yes, there are.', "No, there aren't."],
    'it is': ['Yes, it is.', "No, it isn't."],
    'they are': ['Yes, they are.', "No, they aren't."],
    'i have': ['Yes, I have.', "No, I haven't."],
  });
  const OTHER = /** @type {Record<string, string>} */ ({
    'there is': 'there are',
    'there are': 'there is',
    'it is': 'there is',
    'they are': 'there are',
    'i have': 'there is',
  });

  /**
   * Role 'answer': the alien asks about the child's room (askPlan), the child answers; then the alien guesses.
   * @param {HTMLElement} work @param {ExamRendererCtx} ctx @param {HTMLElement} root
   * @param {readonly EBRoom[]} list @param {EBRoom} secret @param {EBRoomsApi} R
   */
  const playAnswer = (work, ctx, root, list, secret, R) => {
    const { h, resolve, answered, setKeys, shake } = ctx;
    const rg = roomGrid(ctx, list, { secret: secret.id });
    /** @type {EBPlanStep[]} */
    let plan = [];
    try {
      plan = R.askPlan(secret, [...list], rnd);
    } catch (e) {
      // never seen with rooms that makeRooms accepts; the alien then goes straight to its guess
      console.warn('EB: no question plan', e);
    }
    let qi = -1;
    let tries = 0;
    let allOk = true;
    let soft = false;
    let busy = true;
    /** @type {{ text: string, ok: boolean }[]} */
    let opts = [];
    /** @type {{ yes: boolean, form: EBShortForm | null } | null} */
    let want = null;
    const answerBox = h('div', { class: 'eb-answers', id: 'eb-answers', lang: 'en' });
    const t = talk(ctx, {
      onHeard: (texts) => onVoice(texts),
      altKind: 'pick',
      phrases: () => opts.map((o) => o.text),
      kbdVoice: U('kAnswer'),
      kbdAlt: U('kAnswer'),
    });
    // The short answers are always on screen (2 × 2): the mic is the big way, the buttons the quiet one.
    t.alt.append(pickLabel(h, 'orPick', 'pick'), answerBox);
    t.showAlt(true);
    t.el.classList.add('alt-fixed');

    const drawAnswers = () => {
      answerBox.replaceChildren(
        ...opts.map((o, i) =>
          h(
            'button',
            { type: 'button', class: 'eb-chip eb-short', 'data-ok': KF.TEST_MODE ? String(o.ok) : null, onclick: () => choose(i) },
            h('kbd', { text: String(i + 1) }),
            h('span', { text: o.text }),
          ),
        ),
      );
    };
    const setTurn = (/** @type {string} */ expected, /** @type {boolean} */ final) => {
      want = R.parseShort(expected);
      if (final) {
        opts = [
          { text: 'Yes, it is! Great job!', ok: true },
          { text: "No, it isn't!", ok: false },
        ];
      } else {
        const form = want?.form || 'there is';
        const other = OTHER[form] || 'it is';
        const rows = ctx.shuffle([form, other]);
        opts = rows.flatMap((f) => SHORT[f].map((text, i) => ({ text, ok: f === form && (i === 0) === !!want?.yes })));
      }
      drawAnswers();
      busy = false;
      root.dataset.turn = String(qi);
    };
    /** Rooms the alien can now rule out (their answer differs from the child's room's). */
    const alienCross = (/** @type {EBQuestion} */ q) => {
      const right = R.isYes(R.answer(secret, q));
      for (const r of list) if (r.id !== secret.id && !rg.isOut(r.id) && R.isYes(R.answer(r, q)) !== right) rg.cross(r.id, true, 'them');
    };
    const next = async () => {
      qi++;
      tries = 0;
      busy = true;
      answerBox.replaceChildren();
      t.turnDone();
      if (qi < plan.length) {
        await t.them(plan[qi].text);
        if (root.isConnected) setTurn(plan[qi].expected, false);
        return;
      }
      if (qi === plan.length) {
        for (const r of list) if (r.id !== secret.id) rg.cross(r.id, true, 'them');
        await t.them(R.guessLine(secret.id), 900);
        if (!root.isConnected) return;
        t.setNote(U('lastTurn'));
        return setTurn('Yes, it is.', true);
      }
      // done
      root.dataset.phase = allOk ? 'won' : 'lost';
      rg.els[secret.id]?.classList.add('is-found');
      t.end();
      await wait(300);
      resolve(allOk, allOk ? { soft } : { note: U('lookRoom') });
    };
    const expectedText = () => (qi < plan.length ? plan[qi].expected : 'Yes, it is! Great job!');
    /** ok / almost (right yes-no, wrong form) / wrong */
    const judge = (/** @type {{ yes: boolean, form: EBShortForm | null } | null} */ got) => {
      if (!got || !want) return 'wrong';
      if (got.yes !== want.yes) return 'wrong';
      return got.form === want.form ? 'ok' : 'almost';
    };
    /** Only «yes» / «no» was said: ask for the whole short answer, no try lost. */
    const short = (/** @type {string} */ shown) => {
      t.me(shown, 'almost');
      t.coach(h('b', { text: `${U('almost')} ` }), h('span', { lang: 'en', class: 'eb-fix', text: expectedText() }), ` ${U('sayAgain')}`);
      t.fail();
    };
    const settle = (/** @type {'ok' | 'almost' | 'wrong'} */ verdict, /** @type {string} */ shown) => {
      if (verdict === 'ok') {
        t.me(shown, 'ok');
        if (tries > 0) soft = true;
        return after();
      }
      tries++;
      t.me(shown, verdict === 'almost' ? 'almost' : 'wrong');
      if (verdict === 'almost')
        t.coach(h('b', { text: `${U('almost')} ` }), h('span', { lang: 'en', class: 'eb-fix', text: expectedText() }), ` ${U('sayAgain')}`);
      else if (tries < 2) t.coach(U('lookRoom'));
      shake(answerBox);
      if (tries >= 2) {
        allOk = false;
        t.coach(h('b', { text: `${U('seeLine')} ` }), h('span', { lang: 'en', class: 'eb-fix', text: expectedText() }));
        t.me(expectedText(), 'shown');
        answerBox.children[opts.findIndex((x) => x.ok)]?.classList.add('right');
        return after();
      }
    };
    const after = () => {
      busy = true;
      answerBox.querySelectorAll('button').forEach((b) => (b.disabled = true));
      if (qi < plan.length) alienCross(plan[qi].q);
      void wait(450).then(() => root.isConnected && !answered() && next());
    };
    const choose = (/** @type {number} */ i) => {
      if (busy || answered() || !opts[i]) return;
      const o = opts[i];
      const btn = answerBox.children[i];
      if (o.ok) {
        btn?.classList.add('right');
        return settle('ok', o.text);
      }
      btn?.classList.add('wrong');
      settle(qi < plan.length ? judge(R.parseShort(o.text)) : 'wrong', o.text);
      if (!busy) answerBox.children[i]?.setAttribute('disabled', '');
    };
    const onVoice = (/** @type {string[]} */ texts) => {
      if (busy || answered()) return;
      const c = R.checkShort(expectedText(), texts);
      // Nothing like a short answer («I don't know», «not sure», noise): no yes / no read into it, no try lost — say it again.
      if (!c?.heard || c.yes === null) {
        t.me(pretty(texts[0], '.'), 'unknown');
        t.setNote(U('answerAgain', { t: texts[0] }), 'warn');
        return t.fail();
      }
      const shown = pretty(c.heard, '.');
      if (c.ok && !c.exact) return short(shown);
      settle(c.ok ? 'ok' : c.yes === want?.yes ? 'almost' : 'wrong', shown);
    };

    const tag = h('p', { class: 'eb-help eb-yours' }, h('b', { text: `★ ${U('yourRoom')}: Room ${secret.id}` }), ' · ', U('answerHelp'));
    root.append(rg.grid, h('div', { class: 'eb-side' }, tag, t.el));
    work.append(root);
    wireKeys(root, t);
    setKeys((e) => {
      if (answered()) return false;
      if (e.key === ' ') return t.toggle(), true;
      if (e.key.toLowerCase() === 'r') return t.replay(), true;
      const n = Number(e.key);
      if (n >= 1 && n <= opts.length) return choose(n - 1), true;
      return false;
    });
    void next();
  };

  // ---------- sorry: the role play ----------
  /** Which line of the script: sorry / worry / repair / help. */
  const lineKind = (/** @type {string} */ line) =>
    /sorry/i.test(line) ? 'sorry' : /worry/i.test(line) ? 'worry' : /repair/i.test(line) ? 'repair' : 'help';
  /** The thing key named in a line (longest name first: «alarm clock» before «clock»). */
  const thingIn = (/** @type {string} */ line) => {
    const T = rooms().THINGS;
    const keys = Object.keys(T).sort((a, b) => T[b].en.length - T[a].en.length);
    return keys.find((k) => line.toLowerCase().includes(T[k].en.toLowerCase())) || null;
  };
  const helperIn = (/** @type {string} */ line) => Object.keys(HELPERS).find((k) => new RegExp(`\\b${k}\\b`, 'i').test(line)) || null;
  /** Wrong versions of a line: another thing / helper, it ↔ them. */
  const mutate = (/** @type {string} */ line, /** @type {string[]} */ pool) => {
    const out = [];
    const th = thingIn(line);
    if (th) {
      const T = rooms().THINGS;
      const other = pool.filter((k) => k !== th && T[k]);
      if (other.length) out.push(line.replace(new RegExp(T[th].en, 'i'), T[KFG.pick(other)].en));
    }
    const hp = helperIn(line);
    if (hp) out.push(line.replace(new RegExp(`\\b${hp}\\b`, 'i'), KFG.pick(Object.keys(HELPERS).filter((k) => k !== hp))));
    if (/repair it\b/i.test(line)) out.push(line.replace(/repair it\b/i, 'repair them'));
    else if (/repair them\b/i.test(line)) out.push(line.replace(/repair them\b/i, 'repair it'));
    return out;
  };
  /** The line with its missing key words marked. */
  const marked = (/** @type {KFGAPI['h']} */ h, /** @type {string} */ line, /** @type {string[]} */ missing) => {
    const keys = missing.filter(Boolean).map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!keys.length) return [line];
    const re = new RegExp(`\\b(${keys.join('|')})\\b`, 'ig');
    return line.split(re).map((part, i) => (i % 2 ? h('mark', { text: part }) : part));
  };

  /** @type {ExamRenderer<EBSorryTask>} */
  const sorry = (task, work, ctx) => {
    const R = rooms();
    if (!R?.sorryScript)
      return ctx.fallback(task, work, [
        { text: "I'm sorry for breaking your guitar.", ok: true },
        { text: "I'm sorry for break your guitar.", ok: false },
        { text: "I'm sorry for breaking you guitar.", ok: false },
      ]);
    speech()?.abort();
    KFG.hush();
    const { h, resolve, answered, setKeys, shake } = ctx;
    const role = task.role === 'B' ? 'B' : 'A';
    const script = R.sorryScript(rnd, role);
    const thing = script[0].thing;
    const helper = script[0].helper;
    const pool = R.SORRY_THINGS;
    let ti = -1;
    let tries = 0;
    let allOk = true;
    let soft = false;
    let busy = true;
    /** @type {{ text: string, ok: boolean }[]} */
    let opts = [];

    // The picture: the broken thing (+ the helper on the last line of role B).
    const pic = ctx.art?.thing?.(thing);
    const scene = h(
      'div',
      { class: 'eb-broken', 'data-thing': thing },
      h(
        'div',
        { class: 'eb-broken-pic' },
        pic || h('span', { class: 'eb-broken-emoji', text: '📦' }),
        h('span', { class: 'eb-crack', 'aria-hidden': 'true' }),
      ),
      h('p', { class: 'eb-broken-cap' }, h('span', { text: U('cueBroken') }), ' ', h('b', { lang: 'en', text: `${thingEn(thing)} 💥` })),
    );
    const cue = h('div', { class: 'eb-cue', id: 'eb-cue', hidden: true });
    const optBox = h('div', { class: 'eb-lines', id: 'eb-lines', lang: 'en' });
    const t = talk(ctx, {
      onHeard: (texts) => onVoice(texts),
      altKind: 'pick',
      phrases: () => (ti >= 0 && script[ti] ? [script[ti].line] : []),
      kbdVoice: U('kSorryVoice'),
      kbdAlt: U('kSorry'),
    });
    t.alt.append(pickLabel(h, 'orPickLine', 'pickLine'), optBox);

    const drawCue = (/** @type {string} */ line) => {
      const k = lineKind(line);
      const plural = !!R.THINGS[thing]?.plural;
      const text = U(
        k === 'sorry' ? 'cueSorry' : k === 'worry' ? 'cueWorry' : k === 'repair' ? (plural ? 'cueRepairThem' : 'cueRepair') : 'cueHelp',
      );
      const kids = [h('span', { class: 'eb-cue-tag', text: U('yourTurn') }), h('span', { class: 'eb-cue-text', text })];
      if (k === 'help' && helper)
        kids.push(
          h('span', { class: 'eb-cue-who', lang: 'en' }, h('span', { 'aria-hidden': 'true', text: HELPERS[helper] }), ` my ${helper}`),
        );
      cue.replaceChildren(...kids);
      cue.hidden = false;
      cue.dataset.kind = k;
    };
    const drawOpts = (/** @type {number} */ i) => {
      const line = script[i].line;
      const others = script.filter((s, j) => j !== i).map((s) => s.line);
      const wrong = [...mutate(line, pool), ...ctx.shuffle(others)].filter((x, j, a) => x !== line && a.indexOf(x) === j).slice(0, 2);
      opts = ctx.shuffle([{ text: line, ok: true }, ...wrong.map((text) => ({ text, ok: false }))]);
      optBox.replaceChildren(
        ...opts.map((o, j) =>
          h(
            'button',
            { type: 'button', class: 'eb-chip eb-line', 'data-ok': KF.TEST_MODE ? String(o.ok) : null, onclick: () => choose(j) },
            h('kbd', { text: String(j + 1) }),
            h('span', { text: o.text }),
          ),
        ),
      );
    };
    const next = async () => {
      ti++;
      tries = 0;
      wrongPicks = 0;
      busy = true;
      t.turnDone();
      cue.hidden = true;
      optBox.replaceChildren();
      root.dataset.turn = String(ti);
      if (ti >= script.length) {
        root.dataset.phase = allOk ? 'won' : 'lost';
        t.end();
        await wait(KFG.speaking() ? 900 : 300);
        return resolve(
          allOk,
          allOk
            ? { soft }
            : {
                answer: script
                  .filter((s) => s.who === role)
                  .map((s) => s.line)
                  .join(' / '),
              },
        );
      }
      const turn = script[ti];
      if (turn.who !== role) {
        t.lock(true);
        await t.them(turn.line, ti === 0 ? 300 : 650);
        t.lock(false);
        if (root.isConnected) void next();
        return;
      }
      drawCue(turn.line);
      drawOpts(ti);
      root.dataset.who = 'me';
      busy = false;
    };
    const done = (/** @type {boolean} */ ok, /** @type {string} */ shown) => {
      busy = true;
      if (ok) {
        if (tries > 0) soft = true;
        t.me(shown, 'ok');
      } else {
        allOk = false;
        t.me(script[ti].line, 'shown');
      }
      optBox.querySelectorAll('button').forEach((b) => (b.disabled = true));
      void wait(500).then(() => root.isConnected && !answered() && next());
    };
    const miss = (/** @type {string} */ heard, /** @type {string[]} */ missing) => {
      tries++;
      t.me(heard, 'almost');
      t.coach(
        h('b', { text: `${U('almost')} ` }),
        h('span', { lang: 'en', class: 'eb-fix' }, marked(h, script[ti].line, missing)),
        ` ${U('sayAgain')}`,
      );
      shake(cue);
    };
    const onVoice = (/** @type {string[]} */ texts) => {
      if (busy || answered()) return;
      const best = R.bestLine(script[ti], texts);
      if (best.ok) return done(true, pretty(best.text, '.'));
      miss(pretty(best.text || texts[0], '.'), best.missing);
      t.fail();
    };
    // Options: a wrong pick = one more pick; the second wrong pick shows the line (the turn is lost).
    let wrongPicks = 0;
    const choose = (/** @type {number} */ j) => {
      if (busy || answered() || !opts[j]) return;
      const btn = optBox.children[j];
      if (opts[j].ok) {
        btn.classList.add('right');
        return done(true, opts[j].text);
      }
      btn.classList.add('wrong');
      btn.setAttribute('disabled', '');
      shake(btn);
      tries++;
      if (++wrongPicks >= 2) {
        optBox.children[opts.findIndex((o) => o.ok)]?.classList.add('right');
        return done(false, '');
      }
      t.coach(U('lookCue'));
    };

    const root = h(
      'div',
      { class: 'eb-game eb-sorry', 'data-role': role, 'data-phase': 'play', 'data-turn': '0' },
      h('div', { class: 'eb-stage' }, scene, cue),
      h('div', { class: 'eb-side' }, h('p', { class: 'eb-help', text: U(role === 'A' ? 'sorryA' : 'sorryB') }), t.el),
    );
    work.append(root);
    wireKeys(root, t);
    setKeys((e) => {
      if (answered()) return false;
      if (e.key === ' ') return t.toggle(), true;
      if (e.key.toLowerCase() === 'r') return t.replay(), true;
      const n = Number(e.key);
      if (!t.altOpen() || busy) return false;
      if (n >= 1 && n <= opts.length) return choose(n - 1), true;
      return false;
    });
    void next();
  };

  // Short answers for the mistakes page (KFExam.describe).
  guessRoom.describe = (task) => ({
    ctx: '',
    q: task.q,
    a:
      task.role === 'answer'
        ? "Yes, there is. / No, there isn't. / Yes, there are. / No, there aren't. / Yes, it is. / No, it isn't."
        : 'Is there a …? / Are there …? / Is the … next to the …? → It is Room …!',
  });
  sorry.describe = (task) => ({
    ctx: '',
    a: task.role === 'B' ? "Don't worry! / Good idea! Maybe my … can help." : "Oh no! I'm sorry for breaking your … / Let's repair it.",
  });

  return { guessRoom, sorry };
})();
