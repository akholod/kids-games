// Religión Católica 3.º («Gente generosa 3»), temas 1–3 (1.er trimestre) — exam unit «El arca de Noé».
// Source: books/religion.pdf (not in git), notes in .pi/book-re/temas1-3.md; the section «Verified key answers» there is the source of truth
// for the 12 guide questions of the «Prueba de Religión Católica» (martes 1 dic 2026). Plan: .pi/plan-religion.md.
// Plain data, no logic (two tiny helpers below): window.RE_CONTENT is an ExamUnit (types/exam.d.ts, engine in shared/exam/).
// No own task types: choice (also `pics`), tf, sort, order, pairs, label, fill, pick (shared/exam/types.js).
// The readings and the sentences are our own words; only the key definitions keep the book's wording (the guide questions' answers).
// The book's p. 8 calls the man with the tablets «Abrahán»: that is a mistake of the book, this game says Moisés and never asks it.
// `vocab` = the station's key words in Ukrainian (shown only on the Ukrainian site). `fact` = one short sentence after the answer.
//
// CONTRACT WITH art.js (window.REArt):
//   art keys used by `pics` choices ... paloma, arcoiris, diluvio, estrella, angel, bautismo, manos, tablas, monte-sinai,
//                                      corona-adviento, calendario-adviento, vela, tarjeta, corazon, estrella, magos, pastor
//   label scene `belen` spots used ..... nino, maria, jose, estrella, angel, mula-buey
//
// COVERAGE MATRIX (guide question → tasks; numbers = task order in the station).
//  1 ¿De qué avisa Dios a Noé? …        noe 1 choice (verbatim), 5 order, 10 choice · preguntas q1-build (order), q1-key (fill)
//  2 ¿Qué es la «vocación»? …           vocacion 1 choice (verbatim), 2 fill, 6 choice · preguntas q2-build, q2-key
//  3 ¿Qué es la vocación cristiana?     vocacion 3 choice (verbatim), 4 fill, 5 choice · preguntas q3-build, q3-key
//  4 ¿Qué es un «compromiso»?           compromiso 1 choice (verbatim), 2 fill, 3 choice, 4 tf · preguntas q4-build, q4-key
//  5 ¿Qué hizo Moisés …? ¿cuándo bajó?  alianza 1 choice (verbatim), 2 order, 3 fill, 5 tf, 11 pick · preguntas q5-build, q5-key
//  6 ¿A qué se llama historia de salv.? alianza 8 choice (verbatim), 9 fill, 7 pairs, 10 choice · preguntas q6-build, q6-key
//  7 ¿En quién confiamos los cristianos? compromiso 5 choice (verbatim), 6 fill, 9 tf · preguntas q7-build, q7-key
//  8 ¿Cuándo una persona es responsable? compromiso 7 choice (verbatim), 8 sort, 12 pick · preguntas q8-build, q8-key
//  9 ¿Qué es el Adviento? ¿Qué significa? adviento 1 choice (verbatim), 2 fill, 3 tf, 4–10 corona y calendario · preguntas q9-build, q9-key
// 10 ¿Qué celebramos en Navidad?        nacimiento 1 choice (verbatim), 6 choice, 11 tf · preguntas q10-build, q10-key
// 11 ¿Cuándo es Nochebuena? …           nacimiento 2 choice (verbatim), 3 fill, 4–5 tf, 13 tf · preguntas q11-build, q11-key
// 12 ¿De qué maneras podemos celebrar…? celebrar 1 choice (verbatim), 2 sort, 3 pairs, 4 fill, 5–6 tf · preguntas q12-build, q12-key
// Also: Noé (misión, vocación, 40 días, paloma, arcoíris), Greta / Madre Teresa / papa Francisco / padre Usera (vocacion 11 pairs),
// Isaías y Ezequiel (alianza 7), María, Gabriel, Isabel, pastores (nacimiento 7–9, 14), el belén y los Magos (celebrar 7–12).
// Not asked on purpose: the book's p. 8 «Abrahán», the ages of the people of vocacion 11, personal activities and open questions.
'use strict';

window.RE_CONTENT = /** @type {ExamUnit} */ (
  (() => {
    /** True / false task: `fix` = the correct sentence after a false statement. */
    const tf = (
      /** @type {string} */ q,
      /** @type {boolean} */ truth,
      /** @type {string} */ fact,
      /** @type {string | undefined} */ fix = undefined,
    ) => (fix ? { type: 'tf', q, truth, fix, fact } : { type: 'tf', q, truth, fact });
    /** Text choice: the right option is `options[answer]`. */
    const ch = (
      /** @type {string} */ q,
      /** @type {string[]} */ options,
      /** @type {number} */ answer,
      /** @type {string} */ fact,
      /** @type {Record<string, any>} */ extra = {},
    ) => ({ type: 'choice', q, options, answer, fact, ...extra });
    /** Picture choice: options are art keys, `labels` their names. */
    const pic = (
      /** @type {string} */ q,
      /** @type {string[]} */ options,
      /** @type {string[]} */ labels,
      /** @type {number} */ answer,
      /** @type {string} */ fact,
    ) => ({ type: 'choice', q, options, labels, pics: true, answer, fact });
    const fill = (/** @type {string} */ q, /** @type {string} */ text, /** @type {string} */ answer, /** @type {string} */ fact) => ({
      type: 'fill',
      q,
      text,
      answer,
      fact,
    });

    // The twelve guide questions of the exam, verbatim.
    const Q = [
      '',
      '¿De qué avisa Dios a Noé? ¿Qué tiene que hacer Noé?',
      '¿Qué es la «vocación»? ¿Qué significa la palabra «vocación»?',
      '¿Qué es la vocación cristiana?',
      '¿Qué es un «compromiso»?',
      '¿Qué hizo Moisés al salir de Egipto? ¿Y cuándo bajó del monte Sinaí?',
      '¿A qué se llama historia de salvación?',
      '¿En quién confiamos los cristianos?',
      '¿Cuándo una persona es responsable?',
      '¿Qué es el Adviento? ¿Qué significa?',
      '¿Qué celebramos los cristianos en Navidad?',
      '¿Cuándo es Nochebuena? ¿Qué día celebramos la Navidad?',
      '¿De qué maneras podemos celebrar el nacimiento de Jesús?',
    ];

    // The study sheet of the last station: the guide questions with their answers (book wording, shortened only where long).
    const ANSWERS = [
      '',
      'Dios avisa a Noé de que dentro de poco vendrá un gran diluvio. Noé tiene que construir un arca y meter en ella a su familia y una pareja de cada animal para que no desaparezcan.',
      'La vocación es la llamada que una persona siente a vivir de una manera o a hacer determinadas cosas. La palabra «vocación» significa llamada.',
      'Para un cristiano, la vocación es la llamada que Dios hace a cada persona. Por el bautismo, sabemos que nuestra misión es hacer el bien y ser testigos del amor de Jesús. Vivir así es vivir la vocación cristiana.',
      'Un compromiso es una obligación que aceptamos de manera voluntaria.',
      'Después de salir de Egipto, Moisés guio al pueblo por el desierto. Moisés bajó del monte Sinaí después de que Dios le llamara desde la cima y le diera los mandamientos, para comunicárselos a los israelitas.',
      'La historia de amor y misericordia entre Dios y la humanidad se llama historia de salvación.',
      'Los cristianos confiamos en Dios igual que confiamos en las personas que nos quieren y desean lo mejor para nosotros.',
      'Una persona es responsable cuando nos dice la verdad, hace lo que dice, nos ayuda cuando le pedimos algo y siempre nos escucha.',
      'El Adviento es el tiempo en el que los cristianos esperamos el nacimiento de Jesús. Adviento significa llegada, venida.',
      'Los cristianos celebramos en Navidad el nacimiento de un niño: Jesús. Su venida al mundo nos trae paz, amor y salvación.',
      'La noche del 24 al 25 de diciembre es Nochebuena. El día 25 de diciembre celebramos la Navidad: el nacimiento de Jesús.',
      'Podemos celebrar el nacimiento de Jesús cantando villancicos, haciendo tarjetas, poniendo el belén, compartiendo tiempo en familia, visitando a familiares y amigos, yendo a la iglesia y también donando juguetes o alimentos a quien no los tiene.',
    ];

    /** Question n of the last station: build the answer from phrase chunks (order) + one key word (fill or choice). */
    const build = (/** @type {number} */ n, /** @type {string[]} */ items) => ({
      type: 'order',
      id: `q${n}-build`,
      q: Q[n],
      items,
      fact: ANSWERS[n],
    });

    /** @type {ExamStation[]} */
    const stations = [
      // ---------------- 1 Noé, el hombre bueno ----------------
      {
        id: 'noe',
        title: 'Noé, el hombre bueno',
        icon: '🚢',
        intro:
          'Dios eligió a Noé, un hombre bueno y justo, y le avisó de que vendría un gran diluvio. Noé aceptó la misión: construyó el arca y así descubrió su vocación.',
        vocab: [
          ['el diluvio', 'потоп'],
          ['el arca', 'ковчег'],
          ['la pareja', 'пара'],
          ['bueno y justo', 'добрий і справедливий'],
          ['la paloma', 'голуб'],
          ['el arcoíris', 'веселка'],
          ['la misión', 'місія'],
          ['la vocación', 'покликання'],
          ['dar gracias', 'дякувати'],
        ],
        text: {
          title: 'Noé, el hombre bueno',
          paragraphs: [
            'Hace mucho tiempo, las personas no se trataban con cariño ni se ayudaban. Dios buscó a alguien bueno y justo, y encontró a Noé.',
            'Dios le avisó: «Noé, dentro de poco vendrá un gran diluvio. Construye un arca y mete en ella a tu familia y una pareja de cada animal para que no desaparezcan».',
            'Noé aceptó la misión sin dudar. Construyó el arca, subió con su familia y los animales fueron entrando de dos en dos.',
            'Llovió cuarenta días y cuarenta noches. Cuando asomaron las cimas de los montes, Noé soltó una paloma para ver si volvía.',
            'Cuando la tierra se secó, Noé salió del arca con su familia y todos los animales. Dio gracias a Dios por salvarlos, y en el cielo brilló un arcoíris.',
            'Noé aceptó la tarea que Dios le dio y así descubrió su vocación: querer a Dios y cuidar de todos los seres vivos.',
          ],
        },
        tasks: [
          ch(
            Q[1],
            [
              'Avisa de que vendrá un gran diluvio y Noé debe construir un arca con su familia y una pareja de cada animal',
              'Avisa de que vendrá una gran sequía y Noé debe guardar agua y comida para todo el pueblo de su ciudad',
              'Avisa de que habrá un terremoto y Noé debe construir una casa muy alta con sus vecinos y sus vecinas',
              'Avisa de que llegará un invierno largo y Noé debe guardar semillas de todas las plantas y los árboles',
            ],
            0,
            'Dios avisa del diluvio. Noé construye un arca y mete en ella a su familia y una pareja de cada animal.',
          ),
          tf('Noé era un hombre bueno y justo.', true, 'Dios eligió a Noé porque era un hombre bueno y justo.'),
          tf(
            'Dios pidió a Noé que metiera en el arca solo a su familia.',
            false,
            'Dios quería salvar también a los animales.',
            'Dios pidió a Noé que metiera en el arca a su familia y una pareja de cada animal.',
          ),
          fill('Completa la frase.', 'Llovió cuarenta días y cuarenta ___.', 'noches', 'Llovió cuarenta días y cuarenta noches.'),
          {
            type: 'order',
            q: 'Pon la historia de Noé en orden.',
            items: [
              'Dios avisa a Noé del diluvio',
              'Noé construye el arca y sube con su familia y los animales',
              'Llueve cuarenta días y cuarenta noches',
              'Noé suelta una paloma',
              'Noé sale del arca y da gracias a Dios',
            ],
            fact: 'Al salir del arca, Noé dio gracias a Dios por salvarlos.',
          },
          pic(
            '¿Qué se ve en el cielo cuando Noé sale del arca?',
            ['arcoiris', 'estrella', 'diluvio'],
            ['un arcoíris', 'una estrella', 'una tormenta'],
            0,
            'Noé salió del arca bajo un arcoíris.',
          ),
          tf('Noé dudó mucho antes de aceptar la misión.', false, 'Noé confió en Dios.', 'Noé aceptó la misión sin dudar.'),
          ch(
            'Al aceptar la misión de Dios, ¿qué descubrió Noé?',
            ['su vocación', 'un tesoro', 'una isla nueva', 'un camino'],
            0,
            'Noé aceptó su tarea y así descubrió su vocación.',
          ),
          {
            type: 'pick',
            q: 'Toca el nombre del elegido y cómo era.',
            text: 'Dios eligió a [Noé] porque era un hombre [bueno] y [justo].',
            fact: 'Noé era un hombre bueno y justo.',
          },
          ch(
            '¿Por qué pidió Dios una pareja de cada animal?',
            [
              'Para que no desaparezcan',
              'Para que Noé tuviera mascotas',
              'Para que le ayudaran a construir',
              'Para que le hicieran compañía',
            ],
            0,
            'Dios quería que los animales no desaparecieran.',
          ),
          tf('Al salir del arca, Noé dio gracias a Dios.', true, 'Dio gracias a Dios por salvarlos.'),
          {
            type: 'pairs',
            q: 'Une cada cosa con su dato.',
            pairs: [
              ['El aviso de Dios', 'un gran diluvio'],
              ['Lo que construye Noé', 'un arca'],
              ['Lo que dura la lluvia', '40 días y 40 noches'],
              ['Lo que suelta Noé', 'una paloma'],
            ],
            fact: 'Diluvio, arca, cuarenta días y cuarenta noches y una paloma.',
          },
        ],
      },

      // ---------------- 2 La vocación ----------------
      {
        id: 'vocacion',
        title: 'La vocación',
        icon: '📣',
        intro:
          'Vocación significa llamada. Los cristianos escuchamos la llamada de Dios: por el bautismo, nuestra misión es hacer el bien y ser testigos del amor de Jesús.',
        vocab: [
          ['la vocación', 'покликання'],
          ['la llamada', 'поклик, виклик'],
          ['el bautismo', 'хрещення'],
          ['el testigo', 'свідок'],
          ['hacer el bien', 'робити добро'],
          ['ser feliz', 'бути щасливим'],
          ['la misión', 'місія'],
          ['el sacerdote', 'священник'],
        ],
        tasks: [
          ch(
            Q[2],
            [
              'Es la llamada que una persona siente a vivir de una manera o a hacer determinadas cosas. Significa «llamada»',
              'Es el trabajo con el que una persona gana dinero cuando ya es mayor. La palabra significa «trabajo»',
              'Es la obligación de hacer siempre lo que nos mandan los demás. La palabra significa «orden»',
              'Es una afición que una persona tiene solo en vacaciones y en sus ratos libres. Significa «juego»',
            ],
            0,
            'La vocación es la llamada que una persona siente a vivir de una manera o a hacer determinadas cosas.',
          ),
          fill('Completa la frase.', 'La palabra «vocación» significa ___.', 'llamada', 'La palabra «vocación» significa llamada.'),
          ch(
            Q[3],
            [
              'La llamada que Dios hace a cada persona: por el bautismo, hacer el bien y ser testigos del amor de Jesús',
              'La llamada de un amigo para jugar con él: por el bautismo, hacer bien los deberes y sacar buenas notas',
              'El trabajo que hacen solo los sacerdotes: por el bautismo, vivir en un convento y rezar todos los días',
              'La obligación de ir a la iglesia: por el bautismo, cumplir normas y no equivocarse nunca en nada',
            ],
            0,
            'Por el bautismo, sabemos que nuestra misión es hacer el bien y ser testigos del amor de Jesús. Vivir así es vivir la vocación cristiana.',
          ),
          fill(
            'Completa la frase.',
            'Por el ___ sabemos que nuestra misión es hacer el bien.',
            'bautismo',
            'Por el bautismo sabemos que nuestra misión es hacer el bien y ser testigos del amor de Jesús.',
          ),
          ch(
            '¿Para qué son las llamadas de Dios?',
            [
              'Para ser felices y hacer felices a los demás',
              'Para ser felices solo nosotros mismos',
              'Para tener más cosas que los demás',
              'Para ser siempre los mejores de todos',
            ],
            0,
            'La vocación es para ser felices y hacer felices a los demás.',
          ),
          tf(
            'Solo se tiene vocación cuando se es mayor.',
            false,
            'La vocación se descubre a lo largo de la vida.',
            'La vocación se descubre a lo largo de la vida, no solo de mayor.',
          ),
          tf(
            'La vocación tiene que hacer felices a los demás, pero a ti no.',
            false,
            'La vocación es para ser felices y hacer felices a los demás.',
            'La vocación nos hace felices a nosotros y también a los demás.',
          ),
          tf(
            'Solo tienen vocación los personajes de la Biblia a los que Dios llama.',
            false,
            'Dios llama a cada persona.',
            'Dios llama a cada persona: todos podemos descubrir nuestra vocación.',
          ),
          tf(
            'La misión del padre Usera era hacer el bien en la Tierra.',
            true,
            'El padre Usera entendió que su misión era hacer el bien en la Tierra.',
          ),
          ch(
            '¿Qué nos ayuda a descubrir nuestra vocación?',
            [
              'Lo que nos gusta hacer, lo que hacemos bien y lo que imaginamos ser de mayores',
              'Lo que hacen todos nuestros amigos, aunque a nosotros no nos guste nada de nada',
              'Lo que nos manda otra persona, aunque no sepamos hacerlo ni queramos hacerlo',
              'Lo que más dinero da, aunque no nos guste hacerlo ni nos salga bien hacerlo',
            ],
            0,
            'Mira lo que haces con ganas, lo que haces bien y lo que te imaginas siendo mayor.',
          ),
          {
            type: 'pairs',
            q: 'Une cada persona con su vocación.',
            pairs: [
              ['Greta Thunberg', 'defender los derechos del planeta'],
              ['Madre Teresa', 'amar a Dios y a los demás'],
              ['El papa Francisco', 'ser sacerdote'],
              ['El padre Usera', 'hacer el bien en la Tierra'],
            ],
            fact: 'Cada persona vive su vocación a su manera.',
          },
          pic(
            '¿Qué dibujo representa el bautismo?',
            ['bautismo', 'corazon', 'tablas'],
            ['el bautismo', 'un corazón', 'los mandamientos'],
            0,
            'Por el bautismo, sabemos cuál es nuestra misión.',
          ),
          tf(
            'La Madre Teresa y el papa Francisco viven una vocación religiosa.',
            true,
            'Una persona puede vivir su vocación dedicando su vida a Dios y ayudando a los demás.',
          ),
        ],
      },

      // ---------------- 3 Compromiso, responsabilidad y confianza ----------------
      {
        id: 'compromiso',
        title: 'Compromiso, responsabilidad y confianza',
        icon: '🤝',
        intro:
          'Un compromiso es una obligación que aceptamos de manera voluntaria. Los cristianos confiamos en Dios, y una persona responsable dice la verdad, hace lo que dice, ayuda y escucha.',
        vocab: [
          ['el compromiso', 'зобов’язання'],
          ['la obligación', 'обов’язок'],
          ['voluntaria', 'добровільна'],
          ['responsable', 'відповідальний'],
          ['confiar', 'довіряти'],
          ['la confianza', 'довіра'],
          ['cumplir', 'виконувати'],
          ['escuchar', 'слухати'],
        ],
        tasks: [
          ch(
            Q[4],
            [
              'Una obligación que aceptamos de manera voluntaria',
              'Una obligación que nos ponen aunque no queramos',
              'Un favor que hacemos solo cuando tenemos tiempo',
              'Un juego que aceptamos con nuestros amigos',
            ],
            0,
            'Compromiso: es una obligación que aceptamos de manera voluntaria.',
          ),
          fill(
            'Completa la frase.',
            'Un compromiso es una obligación que aceptamos de manera ___.',
            'voluntaria',
            'Aceptamos el compromiso porque queremos, de manera voluntaria.',
          ),
          ch(
            'Te apuntas a una actividad. ¿Qué implica tu compromiso?',
            [
              'Ir el día y a la hora acordados, sin faltar',
              'Ir solo los días en que tenga ganas',
              'Ir cuando no tenga otros planes mejores',
              'Llegar tarde si hay algo más divertido',
            ],
            0,
            'Si te apuntas, otras personas cuentan contigo: ve el día y la hora acordados.',
          ),
          tf('Si me apunto a una actividad, otras personas cuentan conmigo.', true, 'Por eso un compromiso se cumple.'),
          ch(
            Q[7],
            [
              'En Dios, igual que confiamos en las personas que nos quieren y desean lo mejor para nosotros',
              'Solo en las personas que conocemos desde hace años y que nunca nos han fallado nunca',
              'En las personas más fuertes y más importantes, que siempre saben lo que hay que hacer',
              'En nosotros mismos, igual que confiamos en lo que podemos hacer solos sin ayuda de nadie',
            ],
            0,
            'Los cristianos confiamos en Dios igual que confiamos en las personas que nos quieren y desean lo mejor para nosotros.',
          ),
          fill(
            'Completa la frase.',
            'Los cristianos confiamos en ___.',
            'Dios'.toLowerCase(),
            'Confiamos en Dios, igual que en las personas que nos quieren.',
          ),
          ch(
            Q[8],
            [
              'Cuando dice la verdad, hace lo que dice, nos ayuda cuando se lo pedimos y siempre nos escucha',
              'Cuando es muy mayor, no se equivoca nunca y siempre manda a los demás lo que tienen que hacer',
              'Cuando promete muchas cosas, aunque luego se olvide de ellas y no las cumpla casi nunca más',
              'Cuando hace lo que le gusta, aunque no nos escuche ni nos ayude cuando se lo pedimos a él',
            ],
            0,
            'Confiamos en una persona responsable: dice la verdad, hace lo que dice, ayuda y escucha.',
          ),
          {
            type: 'sort',
            q: '¿Es una persona responsable o no?',
            bins: [
              { id: 'si', label: 'Es responsable', icon: '✅' },
              { id: 'no', label: 'No es responsable', icon: '❌' },
            ],
            items: [
              { text: 'Dice la verdad', bin: 'si' },
              { text: 'Hace lo que ha dicho', bin: 'si' },
              { text: 'Te ayuda cuando se lo pides', bin: 'si' },
              { text: 'Siempre te escucha', bin: 'si' },
              { text: 'Promete algo y se olvida', bin: 'no' },
              { text: 'Dice mentiras', bin: 'no' },
              { text: 'No te escucha nunca', bin: 'no' },
              { text: 'Falta sin avisar', bin: 'no' },
            ],
            fact: 'Una persona responsable dice la verdad, hace lo que dice, ayuda y escucha.',
          },
          tf(
            'Dios no se cansa de confiar en nosotros.',
            true,
            'Dios sigue confiando en nosotros, aunque a veces nos olvidemos de nuestros compromisos.',
          ),
          tf('Cuando somos responsables, la gente confía en nosotros.', true, 'Ser responsable ayuda a que los demás confíen en ti.'),
          tf(
            'Dios deja de confiar en nosotros cuando olvidamos un compromiso.',
            false,
            'Dios confía siempre.',
            'Dios sigue confiando en nosotros aunque olvidemos un compromiso.',
          ),
          {
            type: 'pick',
            q: 'Toca los verbos: ¿qué tres cosas hace una persona responsable?',
            text: 'Una persona responsable [dice] la verdad, [ayuda] a los demás y siempre [escucha].',
            fact: 'Dice la verdad, ayuda y escucha.',
          },
          pic(
            '¿Qué dibujo representa un compromiso y la confianza?',
            ['manos', 'diluvio', 'vela'],
            ['un apretón de manos', 'una tormenta', 'una vela'],
            0,
            'Un apretón de manos: «te lo prometo, cuenta conmigo».',
          ),
        ],
      },

      // ---------------- 4 Moisés y la alianza ----------------
      {
        id: 'alianza',
        title: 'Moisés y la alianza',
        icon: '⛰️',
        intro:
          'Moisés guio al pueblo por el desierto hasta el monte Sinaí. Allí Dios hizo una alianza con su pueblo y, aunque el pueblo la olvidó, Dios siempre cumple sus promesas.',
        vocab: [
          ['la alianza', 'союз (завіт)'],
          ['el pacto', 'угода'],
          ['el mandamiento', 'заповідь'],
          ['el desierto', 'пустеля'],
          ['el monte Sinaí', 'гора Синай'],
          ['el profeta', 'пророк'],
          ['la promesa', 'обітниця'],
          ['la misericordia', 'милосердя'],
          ['la historia de salvación', 'історія порятунку'],
        ],
        text: {
          title: 'Moisés y la alianza',
          paragraphs: [
            'Moisés y el pueblo de Dios salieron de Egipto. Después de salir de Egipto, Moisés guio al pueblo por el desierto.',
            'A los cincuenta días, los israelitas llegaron al pie del monte Sinaí. Desde la cima, Dios llamó a Moisés y le dio los mandamientos. Moisés bajó del monte y comunicó a los israelitas los mandamientos que Dios le había dado.',
            'Dios les ofreció una alianza: si la aceptaban, él sería su Dios y ellos serían su pueblo. Todos contestaron: «¡Haremos todo cuanto nos diga el Señor!».',
            'Con el tiempo, el pueblo olvidó el pacto y no cumplió los mandamientos. Pero Dios no se cansó y no rompió su alianza.',
            'Dios envió a los profetas Isaías y Ezequiel para recordar el pacto. Isaías anunció que el Señor consuela a su pueblo. Ezequiel anunció una promesa de Dios: un nuevo corazón y un nuevo espíritu.',
            'Esa historia de amor y misericordia entre Dios y la humanidad se llama historia de salvación. Dios nunca falla y siempre cumple sus promesas.',
          ],
        },
        tasks: [
          ch(
            Q[5],
            [
              'Guio al pueblo por el desierto. Bajó del monte después de que Dios le llamara desde la cima y le diera los mandamientos',
              'Guio al pueblo por el mar. Bajó del monte antes de que Dios le llamara y le diera los mandamientos a todos',
              'Se quedó en Egipto con el pueblo. Bajó del monte después de que Dios le enviara a los profetas Isaías y Ezequiel',
              'Construyó un arca para el pueblo. Bajó del monte cuando terminó el diluvio y apareció un arcoíris en el cielo',
            ],
            0,
            'Moisés guio al pueblo por el desierto y bajó del monte para comunicar los mandamientos a los israelitas.',
          ),
          {
            type: 'order',
            q: 'Pon la historia de Moisés en orden.',
            items: [
              'Moisés y el pueblo salen de Egipto',
              'Moisés guía al pueblo por el desierto',
              'A los cincuenta días llegan al monte Sinaí',
              'Dios llama a Moisés desde la cima',
              'Moisés baja y comunica los mandamientos',
            ],
            fact: 'Primero guió al pueblo y después bajó del monte con los mandamientos.',
          },
          fill(
            'Completa la frase.',
            'A los ___ días los israelitas llegaron al monte Sinaí.',
            'cincuenta',
            'Llegaron al pie del monte Sinaí a los cincuenta días.',
          ),
          ch(
            '¿Qué ofreció Dios a su pueblo?',
            [
              'Una alianza: él sería su Dios y ellos su pueblo',
              'Una casa: él sería su rey y ellos su ejército',
              'Un viaje: él sería su guía y ellos su equipo',
              'Una fiesta: él sería su amigo y ellos su coro',
            ],
            0,
            'Dios ofreció una alianza: él sería su Dios y ellos su pueblo.',
          ),
          tf('Moisés comunicó a los israelitas los mandamientos de Dios.', true, 'Bajó del monte Sinaí y se los comunicó.'),
          tf(
            'Dios rompió la alianza cuando el pueblo la olvidó.',
            false,
            'Dios no se cansa.',
            'Dios no rompió su alianza, aunque el pueblo la olvidó.',
          ),
          {
            type: 'pairs',
            q: 'Une cada nombre con su frase.',
            pairs: [
              ['Moisés', 'baja del monte y comunica los mandamientos'],
              ['El pueblo', '«¡Haremos todo cuanto nos diga el Señor!»'],
              ['Isaías', 'el Señor consuela a su pueblo'],
              ['Ezequiel', 'un nuevo corazón y un nuevo espíritu'],
            ],
            fact: 'Isaías y Ezequiel fueron los profetas que recordaron la alianza.',
          },
          ch(
            Q[6],
            [
              'A la historia de amor y misericordia entre Dios y la humanidad',
              'A la historia de los viajes que hicieron Moisés y su pueblo',
              'A la historia de las leyes que Dios dio a los israelitas',
              'A la historia de los profetas y de lo que dijeron al pueblo',
            ],
            0,
            'Esa historia de amor y misericordia entre Dios y la humanidad se llama historia de salvación.',
          ),
          fill('Completa la frase.', 'Dios siempre cumple sus ___.', 'promesas', 'Dios nunca falla y siempre cumple sus promesas.'),
          ch(
            '¿Qué hizo Dios cuando el pueblo olvidó el pacto?',
            [
              'Les envió profetas para recordárselo',
              'Les retiró su alianza para siempre',
              'Dejó de hablar con Moisés y el pueblo',
              'Les pidió que empezaran de cero',
            ],
            0,
            'Dios envió a los profetas Isaías y Ezequiel para recordar el pacto.',
          ),
          {
            type: 'pick',
            q: 'Toca el nombre de la persona y el nombre del monte.',
            text: 'Dios llamó a [Moisés] desde la cima del monte [Sinaí].',
            fact: 'Desde la cima del monte Sinaí, Dios llamó a Moisés.',
          },
          tf(
            'Moisés se quedó en Egipto cuando el pueblo salió.',
            false,
            'Salieron juntos de Egipto.',
            'Moisés salió de Egipto con el pueblo y lo guio por el desierto.',
          ),
          pic(
            '¿Qué dibujo es el monte Sinaí?',
            ['monte-sinai', 'tablas', 'estrella'],
            ['el monte Sinaí', 'los mandamientos', 'una estrella'],
            0,
            'Dios llamó a Moisés desde la cima del monte Sinaí.',
          ),
        ],
      },

      // ---------------- 5 El Adviento ----------------
      {
        id: 'adviento',
        title: 'El Adviento',
        icon: '🕯️',
        intro:
          'Adviento significa llegada, venida. Es el tiempo en el que los cristianos esperamos el nacimiento de Jesús, con la corona de cuatro velas y el calendario de Adviento.',
        vocab: [
          ['el Adviento', 'Адвент'],
          ['la llegada', 'прибуття'],
          ['la venida', 'прихід'],
          ['la corona', 'вінок'],
          ['la vela', 'свічка'],
          ['el domingo', 'неділя'],
          ['el calendario', 'календар'],
          ['la ventanita', 'віконечко'],
          ['esperar', 'чекати'],
        ],
        tasks: [
          ch(
            Q[9],
            [
              'El tiempo en que esperamos el nacimiento de Jesús. Significa llegada, venida',
              'El día en que celebramos el nacimiento de Jesús. Significa nacimiento, fiesta',
              'El tiempo en que los Magos viajan hasta el establo. Significa viaje, camino',
              'La noche en que los pastores adoran al niño Jesús. Significa noche, silencio',
            ],
            0,
            'Adviento significa llegada, venida. Es el tiempo en el que los cristianos esperamos el nacimiento de Jesús.',
          ),
          fill('Completa la frase.', 'Adviento significa llegada y ___.', 'venida', 'Adviento significa llegada, venida.'),
          tf('En Adviento los cristianos esperamos el nacimiento de Jesús.', true, 'Adviento es el tiempo de esperar a Jesús.'),
          ch(
            '¿Cuántas velas tiene la corona de Adviento?',
            ['cuatro', 'dos', 'siete', 'doce'],
            0,
            'La corona de Adviento lleva cuatro velas.',
          ),
          ch(
            '¿Qué representan las cuatro velas?',
            [
              'Los cuatro domingos antes de Navidad',
              'Las cuatro personas de la Sagrada Familia',
              'Las cuatro semanas del mes de diciembre',
              'Los cuatro regalos de los Reyes Magos',
            ],
            0,
            'Cada vela es un domingo antes de Navidad.',
          ),
          tf(
            'Las cuatro velas se encienden el primer domingo.',
            false,
            'Se enciende una más cada domingo.',
            'Se enciende una vela el primer domingo y una más cada domingo siguiente.',
          ),
          pic(
            '¿Cuál es la corona de Adviento?',
            ['corona-adviento', 'calendario-adviento', 'tarjeta'],
            ['la corona de Adviento', 'el calendario de Adviento', 'una tarjeta'],
            0,
            'La corona de Adviento se hace con ramas y flores y lleva cuatro velas.',
          ),
          pic(
            '¿Cuál es el calendario de Adviento?',
            ['calendario-adviento', 'corona-adviento', 'vela'],
            ['el calendario de Adviento', 'la corona de Adviento', 'una vela'],
            0,
            'El calendario de Adviento ayuda a contar los días: tiene ventanitas que se abren cada día.',
          ),
          ch(
            '¿Qué días cuenta el calendario de Adviento?',
            ['Del 1 al 24 de diciembre', 'Del 1 al 25 de diciembre', 'Del 24 al 31 de diciembre', 'Del 1 al 6 de enero'],
            0,
            'El calendario de Adviento va del 1 al 24 de diciembre.',
          ),
          {
            type: 'pick',
            q: 'Toca de qué está hecha la corona y cuántas velas lleva.',
            text: 'La corona de Adviento se hace con [ramas] y [flores] y lleva [cuatro] velas.',
            fact: 'Ramas, flores y cuatro velas.',
          },
          {
            type: 'sort',
            q: '¿Es del Adviento o de la Navidad?',
            bins: [
              { id: 'adviento', label: 'Adviento', icon: '🕯️' },
              { id: 'navidad', label: 'Navidad', icon: '⭐' },
            ],
            items: [
              { text: 'Esperamos el nacimiento de Jesús', bin: 'adviento' },
              { text: 'Se enciende una vela más cada domingo', bin: 'adviento' },
              { text: 'Se abren ventanitas del 1 al 24 de diciembre', bin: 'adviento' },
              { text: 'Celebramos el nacimiento de Jesús', bin: 'navidad' },
              { text: 'Es el día 25 de diciembre', bin: 'navidad' },
              { text: 'A medianoche, en Nochebuena, Jesús viene al mundo', bin: 'navidad' },
            ],
            fact: 'En Adviento esperamos; en Navidad celebramos que Jesús ha nacido.',
          },
          tf(
            'El calendario de Adviento ayuda a contar los días hasta la Navidad.',
            true,
            'Tiene ventanitas que se abren cada día, del 1 al 24 de diciembre.',
          ),
        ],
      },

      // ---------------- 6 Nace Jesús ----------------
      {
        id: 'nacimiento',
        title: 'Nace Jesús',
        icon: '⭐',
        intro:
          'El ángel Gabriel anunció a María que sería la madre de Jesús. Jesús nació en Belén, los pastores lo adoraron y los cristianos celebramos su nacimiento en Navidad.',
        vocab: [
          ['el ángel', 'ангел'],
          ['el pastor', 'пастух'],
          ['el establo', 'хлів'],
          ['la posada', 'заїзд'],
          ['el Salvador', 'Спаситель'],
          ['el Mesías', 'Месія'],
          ['la Nochebuena', 'Святвечір (різдвяна ніч)'],
          ['la Navidad', 'Різдво'],
          ['el nacimiento', 'народження'],
          ['adorar', 'поклонятися'],
        ],
        text: {
          title: 'El anuncio y el nacimiento de Jesús',
          paragraphs: [
            'El ángel Gabriel visitó a María y le dijo que Dios la había elegido para ser la madre de Jesús. María aceptó lo que Dios quería.',
            'María fue a ver a su prima Isabel. Las dos se alegraron mucho y se bendijeron.',
            'Después, María y José viajaron a Belén. No encontraron posada y se quedaron en un establo.',
            'Allí nació Jesús. Un ángel anunció a los pastores: «Ha nacido el Salvador, el Mesías».',
            'Los pastores fueron a Belén, encontraron a Jesús y se lo contaron a María y a José. Adoraron al niño: sabían que era el Mesías, el Hijo de Dios hecho hombre.',
            'Los ángeles cantaron: «Gloria a Dios en el cielo y en la tierra paz a las personas que gozan de su amor».',
          ],
        },
        tasks: [
          ch(
            Q[10],
            [
              'El nacimiento de un niño: Jesús. Su venida al mundo nos trae paz, amor y salvación',
              'El comienzo del año nuevo. La llegada de ese día nos trae suerte, alegría y regalos',
              'La llegada de los Magos a Belén. Su visita al establo nos trae estrellas y regalos',
              'El final del trimestre en el cole. Las vacaciones nos traen juegos, descanso y fiestas',
            ],
            0,
            'Los cristianos celebramos en Navidad el nacimiento de un niño: Jesús. Su venida al mundo nos trae paz, amor y salvación.',
          ),
          ch(
            Q[11],
            [
              'Nochebuena es la noche del 24 al 25 de diciembre y la Navidad es el día 25 de diciembre',
              'Nochebuena es la noche del 31 de diciembre y la Navidad es el día 1 de enero del año',
              'Nochebuena es la noche del 5 al 6 de enero y la Navidad es el día 6 de enero del año',
              'Nochebuena es la noche del 23 al 24 de diciembre y la Navidad es el día 24 de diciembre',
            ],
            0,
            'La noche del 24 al 25 de diciembre es Nochebuena. El día 25 de diciembre celebramos la Navidad.',
          ),
          fill(
            'Completa la frase.',
            'La noche del 24 al 25 de diciembre es la ___.',
            'nochebuena',
            'Nochebuena es la noche del 24 al 25 de diciembre.',
          ),
          tf('La Navidad se celebra el 25 de diciembre.', true, 'El día 25 de diciembre celebramos la Navidad: el nacimiento de Jesús.'),
          tf('Nochebuena es el 6 de enero.', false, 'El 6 de enero llegan los Magos.', 'Nochebuena es la noche del 24 al 25 de diciembre.'),
          ch(
            '¿Qué nos trae la venida de Jesús al mundo?',
            ['Paz, amor y salvación', 'Fiesta, descanso y regalos', 'Fuerza, riqueza y fama', 'Sueño, silencio y frío'],
            0,
            'La venida de Jesús nos trae paz, amor y salvación.',
          ),
          {
            type: 'order',
            q: 'Pon la primera Navidad en orden.',
            items: [
              'El ángel Gabriel anuncia a María que será la madre de Jesús',
              'María visita a su prima Isabel',
              'María y José viajan a Belén',
              'Jesús nace en un establo',
              'Los pastores van a Belén y adoran a Jesús',
            ],
            fact: 'Los pastores fueron a Belén, encontraron a Jesús y lo adoraron.',
          },
          {
            type: 'pairs',
            q: 'Une cada personaje con lo que hace.',
            pairs: [
              ['Gabriel', 'anuncia que Dios ha elegido a María'],
              ['Isabel', 'bendice a María'],
              ['Los pastores', 'van a Belén y adoran a Jesús'],
              ['María y José', 'viajan a Belén y se quedan en un establo'],
            ],
            fact: 'Cada personaje tuvo su papel en la primera Navidad.',
          },
          ch(
            '¿Dónde nació Jesús?',
            ['En un establo de Belén', 'En una posada de Belén', 'En el palacio de un rey', 'En la casa de Isabel'],
            0,
            'María y José no encontraron posada y se quedaron en un establo.',
          ),
          fill(
            'Completa el canto de los ángeles.',
            'Gloria a Dios en el cielo y en la tierra ___ a las personas que gozan de su amor.',
            'paz',
            'Los ángeles cantaron: «Gloria a Dios en el cielo y en la tierra paz a las personas que gozan de su amor».',
          ),
          tf('La palabra «Navidad» viene de «natividad», que significa nacimiento.', true, 'Navidad = natividad = nacimiento.'),
          {
            type: 'pick',
            q: 'Toca los dos verbos: ¿qué hicieron los pastores?',
            text: 'Los pastores [fueron] a Belén y [adoraron] al niño.',
            fact: 'Los pastores fueron a Belén y adoraron a Jesús.',
          },
          tf(
            'A medianoche, en Nochebuena, los cristianos se reúnen para celebrar que Jesús viene al mundo.',
            true,
            'Nochebuena es la noche del 24 al 25 de diciembre.',
          ),
          pic(
            '¿Quién anunció a los pastores que había nacido Jesús?',
            ['angel', 'magos', 'pastor'],
            ['un ángel', 'los Magos', 'un pastor'],
            0,
            'Un ángel anunció a los pastores: «Ha nacido el Salvador, el Mesías».',
          ),
        ],
      },

      // ---------------- 7 Celebramos la Navidad ----------------
      {
        id: 'celebrar',
        title: 'Celebramos la Navidad',
        icon: '🎄',
        intro:
          'Los cristianos celebramos la Navidad cantando villancicos, poniendo el belén, compartiendo con la familia, yendo a la iglesia y donando juguetes o alimentos.',
        vocab: [
          ['el villancico', 'колядка'],
          ['la tarjeta', 'листівка'],
          ['el belén (el portal de Belén)', 'вертеп'],
          ['el pesebre', 'ясла'],
          ['donar', 'жертвувати'],
          ['compartir', 'ділитися'],
          ['los Magos', 'волхви'],
          ['la estrella', 'зірка'],
          ['la mula y el buey', 'мул і віл'],
          ['la iglesia', 'церква'],
        ],
        tasks: [
          ch(
            Q[12],
            [
              'Cantando villancicos, poniendo el belén, compartiendo tiempo en familia y yendo a la iglesia',
              'Comprando cada vez más cosas, mirando muchos escaparates y llenando la casa de adornos nuevos',
              'Comiendo cada vez más dulces, mirando la tele toda la tarde y quedándonos solos en casa',
              'Pidiendo muchos regalos, gastando mucho dinero y olvidando a las personas que están solas',
            ],
            0,
            'Podemos celebrar el nacimiento de Jesús con villancicos, tarjetas, el belén, tiempo en familia, visitas, la iglesia y compartiendo con quien no tiene.',
          ),
          {
            type: 'sort',
            q: '¿Celebración cristiana o consumo?',
            bins: [
              { id: 'cristiana', label: 'Celebración cristiana', icon: '🕊️' },
              { id: 'consumo', label: 'Consumo', icon: '🛍️' },
            ],
            items: [
              { text: 'Cantar villancicos', bin: 'cristiana' },
              { text: 'Poner el belén', bin: 'cristiana' },
              { text: 'Ir a la iglesia', bin: 'cristiana' },
              { text: 'Donar juguetes o alimentos', bin: 'cristiana' },
              { text: 'Comprar más y más cosas', bin: 'consumo' },
              { text: 'Mirar escaparates', bin: 'consumo' },
              { text: 'Pedir cada vez más regalos', bin: 'consumo' },
            ],
            fact: 'Celebrar la Navidad es compartir, cantar, ir a la iglesia… no comprar más y más.',
          },
          {
            type: 'pairs',
            q: 'Une cada acción con lo que hacemos.',
            pairs: [
              ['Cantar', 'villancicos'],
              ['Hacer', 'tarjetas para felicitar la Navidad'],
              ['Poner', 'el portal de Belén'],
              ['Dar un beso', 'a Jesús en el pesebre'],
            ],
            fact: 'Son formas de celebrar que Jesús ha nacido.',
          },
          fill(
            'Completa la frase.',
            'En Navidad podemos cantar ___.',
            'villancicos',
            'Cantar villancicos es una forma de celebrar la Navidad.',
          ),
          tf(
            'Podemos celebrar la Navidad donando juguetes o alimentos a quien no los tiene.',
            true,
            'Compartir con los que tienen menos también es celebrar la Navidad.',
          ),
          tf(
            'Celebrar la Navidad es solo comprar regalos.',
            false,
            'Navidad es mucho más.',
            'Celebramos la Navidad cantando, compartiendo con la familia, yendo a la iglesia y ayudando a quien lo necesita.',
          ),
          {
            type: 'label',
            q: 'Pon cada nombre en su sitio del belén.',
            scene: 'belen',
            labels: [
              { id: 'nino', text: 'El Niño Jesús' },
              { id: 'maria', text: 'María' },
              { id: 'jose', text: 'José' },
              { id: 'estrella', text: 'La estrella' },
              { id: 'angel', text: 'Un ángel' },
              { id: 'mula-buey', text: 'La mula y el buey' },
            ],
            fact: 'María, José y el Niño son los personajes principales del belén.',
          },
          ch(
            '¿Cuándo se pone la figura del Niño en el belén?',
            ['El 24 de diciembre', 'El 1 de diciembre', 'El 31 de diciembre', 'El 6 de enero'],
            0,
            'La figura del Niño suele ponerse el 24 de diciembre.',
          ),
          ch(
            '¿Cuándo llegan los Magos al establo?',
            ['El 6 de enero', 'El 24 de diciembre', 'El 25 de diciembre', 'El 1 de enero'],
            0,
            'Los Magos llegan al establo el 6 de enero.',
          ),
          pic(
            '¿Qué guía a los Magos hasta el establo?',
            ['estrella', 'vela', 'angel'],
            ['la estrella', 'una vela', 'un ángel'],
            0,
            'La estrella guía a los Magos; se coloca encima del establo.',
          ),
          ch(
            '¿Quiénes dan calor a Jesús en el belén?',
            ['La mula y el buey', 'Los pastores', 'Los Magos', 'Los ángeles'],
            0,
            'La mula y el buey dan calor a Jesús.',
          ),
          tf(
            'Los ángeles suelen ponerse en la parte más baja del belén.',
            false,
            'Están arriba.',
            'Los ángeles suelen ponerse en la parte más alta del belén.',
          ),
          ch(
            '¿Cómo celebraba la Navidad el padre Usera con su familia?',
            [
              'Con villancicos, misa y compartiendo con quienes tenían menos',
              'Con grandes banquetes, regalos y fiestas con todos sus vecinos',
              'Con viajes, juegos y paseos por las calles llenas de luces',
              'Con mucho trabajo, sin descanso y sin celebraciones de ninguna clase',
            ],
            0,
            'El padre Usera celebraba la Navidad con villancicos, misa y solidaridad.',
          ),
        ],
      },

      // ---------------- 8 Las 12 preguntas de la prueba ----------------
      {
        id: 'preguntas',
        title: 'Las 12 preguntas de la prueba',
        icon: '📝',
        intro:
          'Las doce preguntas de la prueba, una por una. Primero ordena la respuesta con sus trozos y luego demuestra que te sabes la palabra clave.',
        vocab: [
          ['el diluvio', 'потоп'],
          ['la vocación', 'покликання'],
          ['el compromiso', 'зобов’язання'],
          ['la alianza', 'союз (завіт)'],
          ['la historia de salvación', 'історія порятунку'],
          ['responsable', 'відповідальний'],
          ['el Adviento', 'Адвент'],
          ['la Nochebuena', 'Святвечір'],
          ['la Navidad', 'Різдво'],
          ['el villancico', 'колядка'],
        ],
        text: {
          title: 'Las 12 preguntas de la prueba',
          paragraphs: Q.slice(1).map((q, i) => `${i + 1}. ${q} — ${ANSWERS[i + 1]}`),
        },
        tasks: [
          build(1, [
            'Dios avisa a Noé',
            'de que vendrá un gran diluvio.',
            'Noé tiene que construir un arca',
            'y meter en ella a su familia',
            'y una pareja de cada animal',
            'para que no desaparezcan.',
          ]),
          { ...fill('Completa la frase.', 'Noé tiene que construir un ___.', 'arca', ANSWERS[1]), id: 'q1-key' },
          build(2, [
            'La vocación es la llamada',
            'que una persona siente',
            'a vivir de una manera',
            'o a hacer determinadas cosas.',
            'La palabra «vocación» significa llamada.',
          ]),
          { ...ch('La palabra «vocación» significa…', ['llamada', 'trabajo', 'juego', 'regalo'], 0, ANSWERS[2]), id: 'q2-key' },
          build(3, [
            'Para un cristiano, la vocación es la llamada',
            'que Dios hace a cada persona.',
            'Por el bautismo, sabemos que nuestra misión es hacer el bien',
            'y ser testigos del amor de Jesús.',
          ]),
          {
            ...fill('Completa la frase.', 'Nuestra misión es hacer el bien y ser ___ del amor de Jesús.', 'testigos', ANSWERS[3]),
            id: 'q3-key',
          },
          build(4, ['Un compromiso es una obligación', 'que aceptamos', 'de manera voluntaria.']),
          {
            ...ch(
              'En un compromiso, la obligación la aceptamos…',
              ['de manera voluntaria', 'porque nos obligan', 'solo si nos apetece', 'sin darnos cuenta'],
              0,
              ANSWERS[4],
            ),
            id: 'q4-key',
          },
          build(5, [
            'Al salir de Egipto, Moisés guio al pueblo por el desierto.',
            'Moisés bajó del monte Sinaí',
            'después de que Dios le llamara desde la cima',
            'y le diera los mandamientos,',
            'para comunicárselos a los israelitas.',
          ]),
          { ...fill('Completa la frase.', 'Al salir de Egipto, Moisés guio al pueblo por el ___.', 'desierto', ANSWERS[5]), id: 'q5-key' },
          build(6, ['La historia de amor y misericordia', 'entre Dios y la humanidad', 'se llama historia de salvación.']),
          {
            ...ch(
              'La historia de salvación es una historia de…',
              ['amor y misericordia', 'miedo y castigo', 'guerras y viajes', 'fiestas y regalos'],
              0,
              ANSWERS[6],
            ),
            id: 'q6-key',
          },
          build(7, [
            'Los cristianos confiamos en Dios',
            'igual que confiamos',
            'en las personas que nos quieren',
            'y desean lo mejor para nosotros.',
          ]),
          {
            ...ch(
              'Confiamos en Dios igual que en las personas que…',
              [
                'nos quieren y desean lo mejor para nosotros',
                'son más fuertes y más importantes que nadie',
                'nunca se equivocan ni nos fallan en nada',
                'nos dan regalos y nos dejan jugar siempre',
              ],
              0,
              ANSWERS[7],
            ),
            id: 'q7-key',
          },
          build(8, [
            'Una persona es responsable cuando',
            'nos dice la verdad, hace lo que dice,',
            'nos ayuda cuando le pedimos algo',
            'y siempre nos escucha.',
          ]),
          { ...fill('Completa la frase.', 'Una persona responsable dice la ___.', 'verdad', ANSWERS[8]), id: 'q8-key' },
          build(9, [
            'El Adviento es el tiempo',
            'en el que los cristianos esperamos',
            'el nacimiento de Jesús.',
            'Adviento significa llegada, venida.',
          ]),
          { ...fill('Completa la frase.', 'En Adviento esperamos el nacimiento de ___.', 'jesús', ANSWERS[9]), id: 'q9-key' },
          build(10, [
            'Los cristianos celebramos en Navidad',
            'el nacimiento de un niño: Jesús.',
            'Su venida al mundo',
            'nos trae paz, amor y salvación.',
          ]),
          { ...fill('Completa la frase.', 'Su venida al mundo nos trae paz, amor y ___.', 'salvación', ANSWERS[10]), id: 'q10-key' },
          build(11, ['La noche del 24 al 25 de diciembre', 'es Nochebuena.', 'El día 25 de diciembre', 'celebramos la Navidad.']),
          {
            ...ch(
              '¿Qué día celebramos la Navidad?',
              ['El 25 de diciembre', 'El 24 de diciembre', 'El 1 de enero', 'El 6 de enero'],
              0,
              ANSWERS[11],
            ),
            id: 'q11-key',
          },
          // A list has no order of its own: three chunks only, so the grammar (subject first, «y …» last) fixes the order.
          build(12, [
            'Podemos celebrar el nacimiento de Jesús',
            'cantando villancicos, haciendo tarjetas, poniendo el belén, compartiendo tiempo en familia, yendo a la iglesia',
            'y donando juguetes o alimentos a quien no los tiene.',
          ]),
          {
            ...ch(
              '¿Cuál es una forma de celebrar el nacimiento de Jesús?',
              ['Donar juguetes o alimentos', 'Comprar más y más cosas', 'Mirar los escaparates', 'Pedir más regalos'],
              0,
              ANSWERS[12],
            ),
            id: 'q12-key',
          },
        ],
      },
    ];

    // Final exam: 20 tasks (6 from the twelve questions, 2 from each other station).
    const exam = {
      title: 'La gran travesía',
      icon: '🏆',
      perStation: { noe: 2, vocacion: 2, compromiso: 2, alianza: 2, adviento: 2, nacimiento: 2, celebrar: 2, preguntas: 6 },
    };

    // Station tile colours (sea, sunrise, wood, desert, candle, night sky).
    const hues = {
      noe: '#3a8fb7',
      vocacion: '#d9902b',
      compromiso: '#7a6bb5',
      alianza: '#a8743f',
      adviento: '#8e4a9a',
      nacimiento: '#2f6fb0',
      celebrar: '#3f8f5a',
      preguntas: '#c2523f',
    };

    // The ark's sea: every default text about football and cards is overridden (waves = mistakes, storm = the last strike).
    const strings = {
      scoreIcon: '🕊️',
      examEyebrow: 'La gran travesía',
      examTitle: 'La gran travesía',
      goalsLabel: 'Aciertos',
      cardsLabel: 'Olas',
      examInfo: ({ n }) => `${n} preguntas de toda la unidad, como en el cole. Cada fallo es una 🌊 ola. ¡Tranquilidad, es para practicar!`,
      yellow: '¡Una ola!',
      yellowText: 'No pasa nada. ¡Sigue navegando!',
      yellowLeft: ({ n }) => `¡Cuidado! ${n === 1 ? 'Falta 1 ola' : `Faltan ${n} olas`} para la tormenta.`,
      red: '¡Tormenta!',
      redText: 'Hay tormenta, pero el arca sigue a flote. Al final verás qué temas repasar.',
      redOff: 'La tormenta obliga al arca a parar.',
      sentOffTitle: '¡Tormenta! ⛈️',
      introStrikes: ({ n }) => `Con ${n} olas llega la tormenta: la ronda termina, sin monedas.`,
      stationOffText: ({ n }) =>
        `Con ${n} olas llega la tormenta: la ronda termina sin monedas. Tu récord sigue igual. Repasa el tema y vuelve a navegar.`,
      examCards: ({ y, r }) => `Olas: ${y} 🌊${r ? ' · 1 ⛈️' : ''}`,
      noCards: '¡Mar en calma!',
      examMsgOk: 'Muy buena travesía. Repasa los temas en naranja y vuelve a intentarlo.',
    };

    return {
      slug: 'religion',
      lang: 'es',
      title: 'El arca de Noé',
      subject: 'Religión Católica · 3.º',
      unitLabel: 'Temas 1–3 · Prueba de Religión',
      intro: 'Sube al arca y aprende los temas 1 a 3 de Religión en ocho estaciones. Cuando estés listo, haz la gran travesía: la prueba.',
      stations,
      exam,
      hues,
      sampling: {
        caps: { order: 4, sort: 1, pairs: 1, label: 1 },
        examCaps: { order: 2, sort: 1, pairs: 1, label: 1 },
      },
      strings,
      lists: { praise: ['¡Muy bien!', '¡Bien navegado!', '¡Genial!', '¡Eso es!', '¡Perfecto!'] },
      testHook: '__re',
      practice: { strikes: 3 },
      practiceCoin: 0.5,
      readFirst: false,
      round: 8,
    };
  })()
);
