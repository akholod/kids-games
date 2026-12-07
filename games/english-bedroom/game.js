// «Bedroom» (English, Open Up 3 Unit 2): the exam engine (shared/exam/) plays the unit; this unit brings its content, drawings
// and two speaking task types (types.js: guessRoom, sorry — microphone via speak.js, room logic in rooms.js).
'use strict';
KFExam.mount(window.EB_CONTENT, { art: window.EBArt, types: window.EB_TYPES });
