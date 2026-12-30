// The school on the real home page: the only module that knows the site's globals (KF, KFMistakes, KFKit, KFCatalog).
// It collects the data, mounts the school as the first view and turns album and awards into views with a way back.
// catalog.js starts it when KF.HOME_ON; if anything here fails, the old list of games comes back.
import { ambience } from './places.js';
import { mountSchool } from './school.js';
import { TEXT } from './text.js';
import { playSound } from './ui.js';

const page = document.documentElement;
const text = TEXT[KF.lang] || TEXT.uk;
const HOUR = 3_600_000;

// ---- Data ----

const count = (/** @type {unknown} */ n) => Math.max(0, Math.floor(Number(n)) || 0);

/** The games of this site by their rooms. @returns {{ places: Record<string, SchoolGame[]>, last: SchoolGame | null }} */
const gamesNow = () => {
  const records = KF.get().games || {};
  // the mistake log counts UTC days, like the badges of the list
  const today = new Date().toISOString().slice(0, 10);
  /** @type {Record<string, SchoolGame[]>} */
  const places = {};
  /** @type {SchoolGame | null} */
  let last = null;
  let lastPlayed = 0;
  for (const game of KF.siteGames()) {
    const record = records[game.slug];
    const playable = KF.isPlayable(game);
    const reviews = playable && !!game.reviewRound && !!window.KFMistakes;
    const href = `games/${game.slug}/`;
    /** @type {SchoolGame} */
    const shown = {
      slug: game.slug,
      title: game.title,
      desc: game.desc,
      href,
      reviewHref: reviews ? `${href}?fallos` : null,
      due: reviews ? KFMistakes.reviewRows(KF.mistakes(game.slug), today).length : 0,
      best: game.noRecord ? 0 : count(record?.best),
      max: game.mixedRounds ? 0 : count(record?.max),
      plays: count(record?.plays),
      playable,
      beta: game.status === 'beta',
    };
    places[game.place] ||= [];
    places[game.place].push(shown);
    if (playable && Number(record?.lastPlayed) > lastPlayed) {
      lastPlayed = Number(record.lastPlayed);
      last = shown;
    }
  }
  return { places, last };
};

const playerNow = () => {
  const { user } = KF.auth;
  return user ? { name: user.name, kit: KFKit.parse(user.avatar, user), look: KFKit.parseLook(KF.look) } : null;
};

/** What lies on the map today; a gift knows the name of its game. @returns {SchoolFind[]} */
const findsNow = () => {
  const titles = new Map(KF.siteGames().map(({ slug, title }) => [slug, title]));
  return KF.finds().map((find) => ({ ...find, title: titles.get(find.slug) ?? '' }));
};

/** Set by the preview switches of the test mode. @type {Partial<ReturnType<typeof ambience>>} */
let preview = {};
const ambienceNow = () => ({ ...ambience(new Date()), ...preview });

const dataNow = () => ({
  ...gamesNow(),
  ...ambienceNow(),
  player: playerNow(),
  coins: count(KF.get().coins),
  finds: findsNow(),
  albumNews: count(KFCatalog?.tradeCount),
  sound: !window.KFSfx?.muted,
});

// ---- Styles ----

/** The gate in index.html asked for the styles already; the school must not be measured before they are there. */
const styleReady = (/** @type {string} */ file) => {
  let link = /** @type {HTMLLinkElement | null} */ (document.querySelector(`link[rel=stylesheet][href="home/${file}"]`));
  if (link?.sheet) return Promise.resolve();
  if (!link) {
    link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `home/${file}` });
    document.head.append(link);
  }
  return new Promise((resolve, reject) => {
    link.addEventListener('load', () => resolve(undefined), { once: true });
    link.addEventListener('error', () => reject(new Error(`${file} did not load`)), { once: true });
  });
};

// ---- Views ----

const ALBUMS = ['album', 'football', 'creatures', 'starwars'];
/** The view an address asks for. */
const viewOf = (/** @type {string} */ hash) => {
  const word = hash.slice(1);
  if (ALBUMS.includes(word)) return 'album';
  return word === 'awards' ? 'awards' : 'school';
};

/**
 * Shows the school. Resolves when it is on the screen.
 * @param {() => boolean} wanted false = the list has already been shown instead (it took too long)
 */
export const start = async (wanted = () => true) => {
  await Promise.all([styleReady('school.css'), styleReady('home.css')]);
  if (!wanted()) return;

  const root = Object.assign(document.createElement('div'), { id: 'school', className: 'school' });
  // the way back of the site's header (kf.css); a button: it uses the history
  const back = Object.assign(document.createElement('button'), { type: 'button', className: 'kf-back home-back' });
  back.append(Object.assign(document.createElement('span'), { textContent: text.toSchool }));
  document.body.prepend(root);
  // a failed stylesheet may look loaded: without its rules the list is better than a heap of buttons
  if (!getComputedStyle(root).getPropertyValue('--u')) {
    root.remove();
    throw new Error('school.css has no rules');
  }
  root.className = '';
  /** @type {SchoolHandle | null} */
  let school = null;
  let view = '';
  /** The control that opened the view: the focus goes back to it. @type {HTMLElement | null} */
  let opener = null;
  /** The address is being followed: rooms open and close without new history entries. */
  let following = false;

  /** History entries made here: { home: 'view' } for album and awards, { home: 'room', room } for an open room or the map ('map'). */
  const openView = (/** @type {string} */ name) => {
    playSound('page');
    // the hall chosen on the map leads to the awards: they take the entry of the map
    const isFromMap = history.state?.home === 'room' && history.state.room === 'map';
    history[isFromMap ? 'replaceState' : 'pushState']({ home: 'view' }, '', `#${name}`);
    follow();
  };
  /** The entry of a closed room is on its way out; a room opened meanwhile waits for that. */
  let closing = false;
  /** @type {string | null} */
  let nextRoom = null;
  const onRoom = (/** @type {string | null} */ id) => {
    if (following) return;
    if (closing) nextRoom = id;
    // a place chosen on the map takes the entry of the map
    else if (id && history.state?.home === 'room') history.replaceState({ home: 'room', room: id }, '');
    else if (id) history.pushState({ home: 'room', room: id }, '');
    else if (history.state?.home === 'room') {
      closing = true;
      history.back();
    }
  };

  /** The gift that is opening on the map. @type {Extract<KFFindTaken, { kind: 'gift' }> | null} */
  let gift = null;
  /** The card from it in the big card window. It is his already: without the window he finds it in the album. */
  const showGift = () => {
    const taken = gift;
    gift = null;
    if (!taken || view !== 'school') return;
    try {
      KFCatalog.showGift(taken);
    } catch (error) {
      console.warn('The card of the gift is in the album:', error);
    }
  };

  /** The school is built on its first view: a link to the album does not have to wait for it. */
  const mount = () => {
    school = mountSchool(root, {
      lang: KF.lang,
      ...dataNow(),
      onAlbum: () => openView('album'),
      onAwards: () => openView('awards'),
      onProfile: () => KFCatalog.player(),
      onRoom,
      onFind: (id) => {
        const taken = KF.takeFind(id);
        if (taken?.kind === 'gift') gift = taken;
        return !!taken;
      },
      onGift: showGift,
      // the sounds of the whole site; without shared/sfx.js there is no button
      ...(window.KFSfx ? { onSound: (/** @type {boolean} */ on) => KFSfx.setMuted(!on) } : {}),
    });
  };

  /** The bar over the page (Android, the app without an address bar) takes the colour of the sky; album and awards keep that of their header. */
  const bar = /** @type {HTMLMetaElement} */ (document.querySelector('meta[name="theme-color"]'));
  const wall = bar.content;
  const paintBar = () => {
    bar.content = view !== 'school' ? wall : ambienceNow().evening ? '#1b1830' : '#6cc8ee';
  };

  const showSchool = () => {
    page.dataset.home = 'school';
    if (!school) mount();
    else school.update({ ...dataNow(), paused: false });
    const to = opener?.isConnected ? opener : null;
    opener = null;
    to?.focus({ preventScroll: true });
  };
  const showPage = (/** @type {string} */ name) => {
    const active = /** @type {HTMLElement} */ (document.activeElement);
    if (view === 'school') opener = root.contains(active) ? active : null;
    page.dataset.home = name;
    school?.update({ paused: true });
    const panel = document.getElementById(`panel-${name}`);
    if (panel.hidden) document.getElementById(`tab-${name}`).click();
    else KFCatalog.buildAlbums();
    scrollTo({ top: 0, behavior: 'instant' });
    if (view) back.focus({ preventScroll: true }); // not on a direct link: nothing had the focus
  };

  /** The school broke down after a direct link to the album had already opened the page: the list, as in catalog.js. */
  const giveUp = (/** @type {unknown} */ error) => {
    console.warn('The school did not open, here is the list:', error);
    broken = true;
    KFCatalog.toSchool = null;
    back.remove();
    root.remove();
    delete page.dataset.home;
    bar.content = wall;
    document.getElementById('tab-games').click();
  };
  let broken = false;

  /** Shows what the address and the history entry say. */
  const follow = () => {
    if (broken) return;
    leaving = closing = false;
    if (nextRoom) {
      history.pushState({ home: 'room', room: nextRoom }, '');
      nextRoom = null;
    }
    const next = viewOf(location.hash);
    // a plain link (news) led here from the school: «back» may use the history
    if (view === 'school' && next !== 'school' && !history.state) history.replaceState({ home: 'view' }, '');
    following = true;
    if (next !== view) {
      if (next !== 'school') showPage(next);
      else if (!view) showSchool();
      else {
        try {
          showSchool();
        } catch (error) {
          giveUp(error);
          return;
        }
      }
      view = next;
      paintBar();
    }
    if (view === 'school') {
      const room = history.state?.home === 'room' ? history.state.room : null;
      if (room) school.openPlace(room);
      else school.closePlace();
    }
    following = false;
  };
  /** One press = one step back, however fast the next press comes. */
  let leaving = false;
  const toSchool = () => {
    if (leaving) return;
    if (history.state?.home === 'view') {
      leaving = true;
      history.back();
    } else {
      history.replaceState(null, '', location.pathname + location.search);
      follow();
    }
  };

  // ---- The first view; an error up to here brings the list back, with nothing left behind ----

  document.querySelector('.header-inner').prepend(back);
  try {
    follow();
  } catch (error) {
    back.remove();
    root.remove();
    throw error;
  }
  addEventListener('popstate', follow);
  addEventListener('hashchange', follow);
  back.addEventListener('click', toSchool);
  KFCatalog.toSchool = toSchool;
  document.addEventListener('keydown', (event) => {
    const target = /** @type {Element} */ (event.target);
    if (event.key !== 'Escape' || event.defaultPrevented || view === 'school' || broken) return;
    // Esc belongs to an open dialog, an open menu and a field first
    if (document.querySelector('dialog[open], #who-menu:not([hidden])') || target.closest?.('dialog, input, textarea, select')) return;
    toSchool();
  });

  if (KF.TEST_MODE)
    import('./preview.js').then(({ mountPreview }) =>
      mountPreview(text.test, (next) => {
        preview = next;
        if (view === 'school') school.update(ambienceNow());
      }),
    );

  // ---- Live data ----

  let queued = 0;
  /** Several changes in a row make one update. Behind the album the school waits: it is updated when it is shown again. */
  const refresh = () => {
    if (queued) return;
    queued = window.setTimeout(() => {
      queued = 0;
      if (view === 'school') school.update(dataNow());
      paintBar();
    });
  };
  KF.on('change', refresh);
  KF.on('auth', refresh);
  KFCatalog.onTrade = refresh;
  window.KFSfx?.onChange((muted) => school?.update({ sound: !muted })); // also from another tab and another button
  addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
  // a closed dialog leaves the school awake again (close does not bubble)
  document.addEventListener('close', () => setTimeout(() => view === 'school' && school.update({ paused: false })), true);

  /** Evening, snow, the tree and the review numbers change on the hour (local hours and UTC midnight). */
  const armClock = () => {
    const now = new Date();
    const nextHour = HOUR - ((now.getMinutes() * 60 + now.getSeconds()) * 1000 + now.getMilliseconds());
    const nextUtcHour = HOUR - (now.getTime() % HOUR);
    setTimeout(() => {
      refresh();
      armClock();
    }, Math.min(nextHour, nextUtcHour) + 500);
  };
  armClock();
};
