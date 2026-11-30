# Tasks: Новый интерфейс рекламного кабинета

**Inputs**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md) и [контракты](contracts/cabinet-interface.md).

**Project Git workflow**: Изменения веток требуют отдельного разрешения. Рабочая ветка эпика — `epic/cabinet`. Каталог спецификации имеет отдельный номер.

Задачи с тестами выполняются в порядке Red → Green → Refactor. Затронутые действующие проверки сохраняют прежние сценарии и переходят на новый ввод при изменении требований.

## Setup and dependencies

- [x] T001 Проверить готовность команд и исходные тесты кабинета по `package.json` и `specs/004-cabinet-interface/quickstart.md`. Записать фактический результат.
- [x] T002 Покрыть миграцию поверх старой схемы тестом в `tests/integration/cabinet-interface.test.ts`. Убедиться в сохранении учётных записей, кампаний, креативов и прежних ключей при повторном запуске (FR-017).
- [x] T003 Расширить схему публичными последовательностями, полями профиля и кампании, балансом, историями начислений и каталогом в `apps/cabinet/migrations/003_cabinet_interface.sql`. Подключить миграцию в `apps/cabinet/scripts/migrate.mjs`. Повторить T002.

## Story 1: Зарегистрироваться и открыть профиль

**Goal** — после регистрации или входа рекламодатель видит «Кампании», текущий баланс и отдельный «Мой профиль».

**Independent check** — зарегистрировать пользователя, открыть свой профиль и проверить выход, повторный вход, роль, ID и даты.

- [x] T004 [US1] Добавить проверки обязательных имён, операторского создания, публичного ID, дат и старых сессий в `tests/integration/cabinet-auth.test.ts` и `apps/cabinet/src/app/register/register.test.tsx` (FR-001, FR-002, FR-017).
- [x] T005 [US1] Изменить регистрацию и операторское создание в `apps/cabinet/src/lib/auth.ts`, `apps/cabinet/src/lib/create-admin.ts`, `apps/cabinet/scripts/create-admin.ts` и `apps/cabinet/src/components/auth-form.tsx`. Сохранить email, пароль и правила сессии. Повторить T004.
- [x] T006 [US1] Добавить сквозные проверки стартовой страницы, собственного профиля и выхода для обеих ролей в `tests/e2e/cabinet-auth.spec.ts` (FR-003, FR-007, SC-001).
- [x] T007 [US1] Перенести формы входа, навигацию, страницы кабинета и профиля в `apps/cabinet/src/app/cabinet/`, `apps/cabinet/src/components/` и `apps/cabinet/src/app/globals.css`. Сохранять реальную серверную сессию. Повторить T006.

## Story 2: Создать, настроить и включить кампанию

**Goal** — владелец или администратор создаёт, настраивает, включает и ставит на паузу кампанию по согласованным правилам.

**Independent check** — использовать обычную загрузку допустимого креатива, чтобы проверить статус независимо от каталога.

- [x] T008 [US2] Добавить проверки создания, совместимости ID, переходов и полномочий в `tests/integration/cabinet-campaigns.test.ts`, проверки диапазона и форматов ставки в `apps/cabinet/src/lib/campaigns/rules.test.ts` (FR-007–FR-014, FR-017, FR-018).
- [x] T009 [US2] Реализовать новые поля, числовое разрешение ID и правила записи в `apps/cabinet/src/lib/campaigns/` и `apps/cabinet/src/app/api/campaigns/`. Повторить T008.
- [x] T010 [US2] Добавить проверки обязательных полей, локальных несохранённых изменений, подсказок и раздельной отправки в `apps/cabinet/src/components/campaign-editor.test.tsx` и `tests/e2e/cabinet-campaigns.spec.ts` (FR-008–FR-014, FR-018, SC-002).
- [x] T011 [US2] Перенести список, создание и редактор кампании в `apps/cabinet/src/components/create-campaign-button.tsx`, `apps/cabinet/src/components/campaign-list.tsx`, `apps/cabinet/src/components/campaign-editor.tsx` и `apps/cabinet/src/app/globals.css`. Повторить T010.

## Story 3: Проверить собственный или демо-баннер

**Goal** — видеть выбранное изображение до сохранения и подставлять случайный баннер одним действием.

**Independent check** — открыть существующую неактивную кампанию, подставить демо на пустую и заполненную ссылку, сохранить и открыть повторно.

- [x] T012 [US3] Проверить состав каталога, повторную инициализацию, выбор из всех допустимых записей, права и сохранение креатива в `tests/integration/cabinet-interface.test.ts` (FR-007, FR-014–FR-016, SC-004).
- [x] T013 [US3] Подключить наполнение и случайную выдачу из каталога в `apps/cabinet/scripts/migrate.mjs`, `apps/cabinet/src/lib/campaigns/service.ts` и маршруте кампании в `apps/cabinet/src/app/api/campaigns/`. Повторить T012.
- [x] T014 [US3] Проверить превью собственного и демо-изображения, сохранение ссылки, ошибку загрузки и повторное открытие в `apps/cabinet/src/components/campaign-editor.test.tsx` и `tests/e2e/cabinet-campaigns.spec.ts` (FR-014–FR-016, FR-018, SC-002, SC-004).
- [x] T015 [US3] Подключить превью и подстановку в `apps/cabinet/src/components/campaign-editor.tsx`. Сохранение использует текущую операцию креатива. Повторить T014.

## Story 4: Управлять выбранным рекламодателем

**Goal** — администратор видит профиль и кампании выбранного рекламодателя и может пополнить его баланс.

**Independent check** — подобрать рекламодателя, начислить `1,25`, проверить итог у обеих ролей и отказ рекламодателю при прямом запросе.

- [x] T016 [US4] Проверить полномочия, точность, две параллельные операции, историю и неизменность `updated_at` в `tests/integration/cabinet-interface.test.ts` (FR-002, FR-004–FR-007, FR-018, SC-001, SC-003).
- [x] T017 [US4] Реализовать получение профилей и транзакцию пополнения в `apps/cabinet/src/lib/` и `apps/cabinet/src/app/api/admin/users/`. Повторить T016.
- [x] T018 [US4] Проверить просмотр разных рекламодателей, пополнение и полный путь кампании администратора в `tests/e2e/cabinet-campaigns.spec.ts` (FR-004–FR-007, FR-013, SC-002, SC-003).
- [x] T019 [US4] Перенести список и экран выбранного рекламодателя с пополнением в `apps/cabinet/src/app/cabinet/` и `apps/cabinet/src/components/`, повторить T018.

## Analysis and final verification

- [x] T020 Проверить `spec.md`, `plan.md` и `tasks.md` через $speckit-analyze до реализации. Записать полный отчёт в `specs/004-cabinet-interface/analysis.md` (FR-001–FR-018, SC-001–SC-004).
- [x] T021 Запустить проверки из `specs/004-cabinet-interface/quickstart.md` и записать фактические результаты в `specs/004-cabinet-interface/verification.md`. Сверить интерфейс обеих ролей с HTML-референсом.
- [x] T022 Обновить действующую документацию `docs/features/auth.md`, `docs/features/campaigns.md`, `docs/Эпики.md` и `README.md`.
- [x] T023 Выполнить $code-reviewer для фактических изменений, исправить подтверждённые дефекты, повторить проверки и записать результат в `specs/004-cabinet-interface/verification.md`.

## Уточнение редактора по итогам приёмки

- [x] T024 Добавить в `apps/cabinet/src/components/campaign-editor.test.tsx` и `tests/e2e/cabinet-campaigns.spec.ts` проверки по таблице приёмки FR-019–FR-023. Запустить их до правки и подтвердить падения из-за отсутствующих состояний и стилей.
- [x] T025 Перенести согласованное оформление из `docs/Дизайн интерфейса кабинета.html` в страницу кампании, `apps/cabinet/src/components/campaign-editor.tsx`, `apps/cabinet/src/components/create-campaign-button.tsx` и `apps/cabinet/src/app/globals.css`. Использовать действующие формы, элементы выбора, загрузки и операции кампаний (FR-019–FR-023).
- [x] T026 Повторить проверки T024 на актуальной сборке, отдельно выполнить визуальный сценарий из `specs/004-cabinet-interface/verification.md` и приложить снимки. Записать фактические результаты, обновить описание действующего редактора в `docs/features/campaigns.md` и выполнить итоговое ревью правки (FR-019–FR-023, SC-005).

## Сохранение черновиков двух форм

- [x] T027 Воспроизвести оба порядка сохранения в `apps/cabinet/src/components/campaign-editor.test.tsx`. Зафиксировать падения на потере файла и настроек до исправления (FR-009).
- [x] T028 Исправить обновление двух форм в `apps/cabinet/src/components/campaign-editor.tsx`. Повторить компонентные проверки и пройти оба порядка сохранения на стенде в `tests/e2e/cabinet-campaigns.spec.ts` (FR-009).
- [x] T029 Синхронизировать пользовательские сценарии и действующую документацию кампаний, выполнить ревью и записать результаты в `specs/004-cabinet-interface/verification.md` (FR-009).

## Dependencies

T020 предшествует реализации. T002–T003 предшествуют изменениям, которые используют новые поля. Проверки каждого сценария предшествуют соответствующим изменениям кода. US3 использует редактор US2, а полный сценарий US4 проверяет общий список и редактор.

## Completion criteria

Все четыре сценария проходят на локальном стенде. Проверены обе роли и сохранение ранее созданных данных. Поведение соответствует спецификации и HTML-референсу. Обновлены пользовательские документы и записаны результаты ревью.
