---
id: KG-10
title: Игра-детектив «Хто взяв кубок?» / «¿Quién se llevó la copa?»
status: To Do
assignee: []
created_date: '2026-12-24T15:12:42Z'
updated_date: '2026-12-30T16:40:11Z'
field_updated_at:
  content: '2026-12-30T16:40:11.357Z'
labels:
  - detective
  - review
milestone: m-2
dependencies:
  - KG-7
priority: medium
type: feature
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Вторая игра на общем миксере: кроме памяти тренирует логику. Свидетели — герои школьных игр, каждый спрашивает по своему предмету и даёт улику.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Каждое дело новое и имеет ровно одно решение, которое выводится из улик
- [ ] #2 Подозреваемых вычёркивает сам ребёнок
- [ ] #3 Дело всегда можно раскрыть, ошибки уменьшают только число звёзд
- [ ] #4 Дело занимает 5–7 минут, раскрытые дела собираются в альбом
- [ ] #5 Работает на обоих сайтах, с клавиатуры и касанием
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Из ревью KG-24 (2026-12-30): playRound() миксера рисует свою красную «✕», а в шапке страницы есть красная «До школи». Для детектива нужна одна кнопка назад: отдать выход из раунда в KFUI.setBack.
<!-- SECTION:NOTES:END -->
