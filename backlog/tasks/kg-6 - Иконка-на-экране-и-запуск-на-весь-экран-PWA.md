---
id: KG-6
title: Иконка на экране и запуск на весь экран (PWA)
status: Ready
assignee: []
created_date: '2026-12-24T15:12:41Z'
updated_date: '2026-12-27T12:55:03Z'
field_updated_at:
  status: '2026-12-27T12:55:03.753Z'
  content: '2026-12-27T11:38:40.524Z'
labels:
  - pwa
milestone: m-1
dependencies: []
priority: medium
type: feature
ordinal: 6000
workflow_history:
  - at: '2026-12-27T11:38:40Z'
    from: To Do
    status: In Progress
    checked: {ac: [2, 4]}
  - at: '2026-12-27T12:55:03Z'
    from: In Progress
    status: Ready
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
На планшете ребёнок открывает игру через браузер, адресная строка съедает место. Нужно, чтобы игра запускалась как обычное приложение.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 На iPad, Android и в Chrome на ноутбуке сайт ставится с иконкой и открывается без адресной строки
- [x] #2 У украинского и испанского сайта своё название приложения
- [ ] #3 После выкладки ребёнок получает новую версию, старые файлы не застревают
- [x] #4 Есть короткая подсказка родителю, как поставить иконку на iPad
- [ ] #5 Прогресс гостя на iPad: проверено и описано, что происходит с ним при запуске с иконки
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Решение владельца 2026-12-25: без service worker и без офлайна. Только manifest + иконки + standalone. Обновления идут как сейчас (все файлы с cache-control: max-age=0, must-revalidate + ETag). Проверка новой версии при возврате в приложение: перезагружать только главный экран, не игру. iPad: хранилище иконки отдельное от Safari, гость начинает с нуля, игрок входит по PIN; подсказка родителю об этом. Делать первой, до KG-14/KG-15.

2026-12-25 сделано: worker/site.js (манифест и версия), иконки (улыбающаяся школа), подсказка в «Для батьків» по устройству, проверка новой версии на главном экране. Тесты: tests/unit/site.test.mjs, tests/e2e/app.spec.mjs. Осталось владельцу: поставить иконку на Android и iPad с тестовой ссылки и проверить AC1, AC5.

2026-12-27: критерии 2 и 4 подтверждены site.test.mjs и app.spec.mjs. Открыты 1 и 5 (нужны настоящие iPad и Android) и 3 (проверить после выкладки; механизм покрыт тестом).
<!-- SECTION:NOTES:END -->
