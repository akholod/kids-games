// Microphone helper of «Bedroom» (window.EBSpeak): one short Web Speech API recognition at a time, in English.
// Gotchas handled here (researcher run r-652cf811):
// - the class is read at call time (window.SpeechRecognition || webkitSpeechRecognition), so an e2e fake can stub it;
// - start only from a user gesture (the caller's click/keydown) and never while a clip plays: listen() hushes KFG first;
// - continuous = false, interimResults = true (live text only), maxAlternatives = 5 (Safari may ignore it), lang en-GB;
// - never restarts itself from onend; a safety timeout stops it (Safari sometimes never ends);
// - a session that ends with only interim text (Safari) returns that text;
// - errors that will not go away (no permission, no service, no network, no language, no mic) block the mic for the page:
//   the game then switches to tiles; `no-speech` is a soft miss.
// - optional phrase biasing (SpeechRecognitionPhrase) only where it exists, inside try/catch.
// @ts-check
'use strict';

window.EBSpeak = /** @type {EBSpeakApi} */ (
  (() => {
    /** Errors that block the mic for the rest of the page. */
    const HARD = ['not-allowed', 'service-not-allowed', 'network', 'language-not-supported', 'audio-capture', 'unsupported'];
    /** @type {string | null} why the mic is off for this page */
    let blocked = null;
    /** @type {any} the running recognition */
    let active = null;
    /** @type {(() => void) | null} ends the running listen() */
    let finishActive = null;

    const ctor = () => {
      const w = /** @type {any} */ (window);
      return w.SpeechRecognition || w.webkitSpeechRecognition || null;
    };
    const supported = () => !blocked && typeof ctor() === 'function';

    /** Stops the running recognition (its listen() resolves with what was heard so far). */
    const stop = () => {
      const r = active;
      if (!r) return;
      try {
        r.stop();
      } catch {
        // not started yet / already ended
      }
    };
    /** Stops it at once and drops what was heard (listen() resolves { error: 'aborted' }). */
    const abort = () => {
      const r = active;
      if (!r) return;
      try {
        r.abort();
      } catch {
        // already ended
      }
      finishActive?.();
    };

    /**
     * One recognition. Call it right inside a click / keydown handler.
     * @param {EBListenOptions} [opts]
     * @returns {Promise<EBListenResult>}
     */
    const listen = ({ lang = 'en-GB', alts = 5, timeoutMs = 7000, phrases = [], onInterim, onStart } = {}) => {
      abort();
      const Ctor = ctor();
      if (blocked) return Promise.resolve({ error: blocked });
      if (typeof Ctor !== 'function') {
        blocked = 'unsupported';
        return Promise.resolve({ error: 'unsupported' });
      }
      // A clip or the device voice must not be heard by the mic (and Safari fails right after playback otherwise).
      try {
        window.KFG?.hush();
      } catch {
        // no KFG on the page
      }
      return new Promise((resolve) => {
        /** No sound effects while the mic is open: the recogniser would hear them. */
        const release = window.KFSfx?.duck();
        /** @type {any} */
        let rec;
        try {
          rec = new Ctor();
        } catch {
          blocked = 'unsupported';
          release?.();
          resolve({ error: 'unsupported' });
          return;
        }
        /** @type {string[]} */
        let finals = [];
        let interim = '';
        /** @type {string | null} */
        let error = null;
        let done = false;
        let safety = 0;
        let hard = 0;
        const finish = () => {
          if (done) return;
          done = true;
          release?.();
          clearTimeout(safety);
          clearTimeout(hard);
          if (active === rec) {
            active = null;
            finishActive = null;
          }
          rec.onresult = rec.onerror = rec.onend = rec.onstart = null;
          if (error && HARD.includes(error)) blocked = error;
          const texts = [...new Set((finals.length ? finals : interim ? [interim] : []).map((t) => t.trim()).filter(Boolean))];
          if (texts.length) resolve({ texts });
          else resolve({ error: error || 'no-speech' });
        };
        rec.lang = lang;
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = alts;
        if (phrases.length && typeof (/** @type {any} */ (window).SpeechRecognitionPhrase) === 'function') {
          try {
            const P = /** @type {any} */ (window).SpeechRecognitionPhrase;
            rec.phrases = phrases.map((p) => new P(p, 5));
          } catch {
            // biasing is a bonus
          }
        }
        rec.onstart = () => onStart?.();
        rec.onresult = (/** @type {any} */ e) => {
          /** @type {string[]} */
          const fin = [];
          let live = '';
          for (let i = 0; i < e.results.length; i++) {
            const res = e.results[i];
            if (res.isFinal) {
              for (let j = 0; j < res.length; j++) if (res[j]?.transcript) fin.push(res[j].transcript);
            } else live += res[0]?.transcript || '';
          }
          if (fin.length) finals = fin;
          interim = live || fin[0] || interim;
          try {
            onInterim?.(interim);
          } catch {
            // the UI may be gone
          }
          // One final result is all we need: end now instead of waiting for silence.
          if (fin.length) stop();
        };
        rec.onerror = (/** @type {any} */ e) => {
          error = e?.error || 'error';
        };
        rec.onend = finish;
        active = rec;
        finishActive = () => {
          error = error || 'aborted';
          finish();
        };
        // Safety: stop after timeoutMs; if even that does not end the session, give up 2 s later.
        safety = window.setTimeout(() => {
          stop();
          hard = window.setTimeout(finish, 2000);
        }, timeoutMs);
        try {
          rec.start();
        } catch (e) {
          error = /** @type {any} */ (e)?.name === 'NotAllowedError' ? 'not-allowed' : 'start-failed';
          finish();
        }
      });
    };

    return {
      supported,
      listen,
      stop,
      abort,
      /** Running now? */
      listening: () => !!active,
      /** Why the mic is off for this page (null = not blocked). */
      blocked: () => blocked,
    };
  })()
);
