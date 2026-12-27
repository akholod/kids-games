// Club shirts (BACKEND.md «Club shirts»): `clubShirts`, `freeClub` and the price paid live in progress.state and are written
// here only. A purchase is one conditional write on progress.rev; (user, shirt) makes a repeated request free.
import '../shared/kit.js';

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Does the stored state give this club shirt (KFKit.CLUBS entry)? */
export const ownsClubShirt = (state, club) =>
  club.tier === 'prize' ? !!state?.achievements?.[club.need] : Array.isArray(state?.clubShirts) && state.clubShirts.includes(club.id);

/** An ordinary progress PUT: the wardrobe stays the stored one; the look stays when the body has none or nonsense. Edits `next`. */
export function keepWardrobe(next, stored) {
  const has = (k) => isObj(stored) && Object.hasOwn(stored, k);
  for (const k of ['clubShirts', 'freeClub']) {
    if (has(k)) next[k] = stored[k];
    else delete next[k];
  }
  if (next.look === null || globalThis.KFKit.validLook(next.look)) return;
  if (has('look')) next.look = stored.look;
  else delete next.look;
}

/** POST /api/me/club-shirt { id, mode: 'free' | 'buy', expectedPrice, baseRev } */
export async function handleClubShirt({ request, env, session, now, readJson, json, err }) {
  const body = await readJson(request);
  if (!isObj(body)) return err('bad_request', 400);
  const { id, mode, expectedPrice, baseRev } = body;
  const club = globalThis.KFKit.club(id);
  if (!club || (mode !== 'free' && mode !== 'buy') || !Number.isSafeInteger(expectedPrice)) return err('bad_request', 400);
  if (!Number.isSafeInteger(baseRev) || baseRev < 0) return err('bad_request', 400);

  const uid = session.user.id;
  const read = () => env.DB.prepare('SELECT state, rev FROM progress WHERE user_id = ?').bind(uid).first();
  const row = await read();
  const rev = row?.rev ?? 0;
  const state = row ? JSON.parse(row.state) : null;
  const refuse = (code, status = 409) => err(code, status, { rev, state });
  const owned = Array.isArray(state?.clubShirts) ? state.clubShirts : [];
  if (club.tier === 'prize') return refuse('locked', 403);
  // before the revision check: a repeated request (lost answer) succeeds whatever the client has seen since
  if (owned.includes(id)) return json({ ok: true, id, charged: 0, alreadyOwned: true, rev, state });
  // like the exchanger: never charge on progress the client has not seen
  if (rev !== baseRev) return refuse('conflict');
  const coins = Number(state?.coins) || 0;
  if (mode === 'free') {
    if (state?.freeClub) return refuse('free_used');
  } else if (expectedPrice !== club.price) return refuse('price_changed');
  else if (coins < club.price) return refuse('insufficient_coins');

  const charged = mode === 'free' ? 0 : club.price;
  const next = { ...(state ?? { v: 1 }), clubShirts: [...owned, id] };
  if (charged) next.coins = coins - charged;
  else next.freeClub = id;
  // write_ack is left alone: a lost PUT response must still be recognised afterwards
  const save = row
    ? env.DB.prepare('UPDATE progress SET state = ?, rev = rev + 1, updated_at = ? WHERE user_id = ? AND rev = ?').bind(
        JSON.stringify(next),
        now,
        uid,
        rev,
      )
    : env.DB.prepare('INSERT OR IGNORE INTO progress (user_id, state, rev, updated_at) VALUES (?, ?, 1, ?)').bind(
        uid,
        JSON.stringify(next),
        now,
      );
  if ((await save.run()).meta.changes === 1) return json({ ok: true, id, charged, alreadyOwned: false, rev: rev + 1, state: next });
  // another write got in between the read and this one
  const latest = await read();
  return err('conflict', 409, { rev: latest?.rev ?? 0, state: latest ? JSON.parse(latest.state) : null });
}
