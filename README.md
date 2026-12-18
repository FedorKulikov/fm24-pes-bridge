# FM24 × PES 2013 Career Bridge

Прототип моста между Football Manager 2024 и PES 2013: FM24 является
источником истины для игроков, составов и карьеры, а PES 2013 предполагается
использовать как движок матча. Полная автоматическая синхронизация результата
матча обратно в FM24 пока не реализована и не подтверждена.

## Текущее состояние

- Этап 0 (аудит и планирование) завершён.
- Создан локальный Git-репозиторий с веткой `main`; GitHub remote и push
  ещё не настроены.
- `MatchPackage` в рабочем дереве построен из **синтетической fixture**, а не
  из реального предстоящего матча FM24.
- `PES Adapter v2` проверен автоматически (27 проверок, 0 ошибок), но
  **не проверен в PES 2013**.
- Подтверждённого механизма Write-Back результата PES в карьеру FM24 нет.
- Существует конфликт двух схем PES ID: `data/pes_id_map.real.json` и
  per-match `pool_mapping.js`.
- Автоматические тесты используют синтетические fixtures и временные каталоги;
  реальные данные карьеры для них не требуются.

## Структура репозитория

```text
scripts/            Исходный код Bridge
tests/              Автоматические тесты
tests/fixtures/     Общие синтетические данные для тестов
fixtures/           Локальные fixture; текущая fixture с реальными именами исключена
data/               Безопасные конфигурации (реальные данные исключены)
docs/               Архитектура, зависимости, безопасность, тестирование
reports/            Только санитизированные отчёты (raw-отчёты локально)
dependencies.lock.json  Зафиксированные внешние зависимости
```

Игровые файлы, сохранения, `EDIT.bin`, `OPTION.bin`, `settings.dat`, бэкапы,
дампы, сгенерированные MatchPackage, PSD и реальные экспорты карьеры
исключены из Git. Подробнее: `docs/security.md`.

## Требования

- Node.js (проект проверялся на Node.js v24).
- Для запуска конвертации и тестов нужна зависимость `fm-to-pes2013` в
  `sources/fm-to-pes2013` (см. `docs/dependencies.md`).
- Для работы с реальными данными — локальные файлы FM24/PES 2013.
- `sources/` не хранится в репозитории; зависимости загружаются отдельно.

## Локальный запуск

В рабочем дереве должны присутствовать локальные данные. Пути к ним передаются
параметрами; конкретное имя сохранения не зашито в коде.

```powershell
cd C:\path\to\fm24-pes-bridge
node scripts\build_bridge.js --raw <fm-export-raw.json> --save <save.fm>
node scripts\create_mock_fixture.js
node scripts\build_match_package.js <fixture.json>
```

Сборка рабочего `EDIT.bin`:

```powershell
node scripts\pes_adapter.js --edit data\EDIT.base.bin `
  --package match_packages\<match_key>\match_package.json `
  --team-map data\pes_team_map.json `
  --id-map data\pes_id_map.real.json `
  --out work\EDIT.working.v2.bin --confirm-ids
```

`data/pes_team_map.json` и `data/pes_id_map.real.json` являются локальными
файлами и в Git не входят. Пример карты команд:

```powershell
Copy-Item data\pes_team_map.example.json data\pes_team_map.json
```

Эти команды изменяют локальные файлы и требуют реальных данных. Не запускайте
их в чистом клоне без подготовки данных.

## Тесты

```powershell
npm test
```

Все 35 тестов используют синтетические fixtures из `tests/fixtures/`, не
читают реальные сохранения и не изменяют `data/`, `match_packages/` или
`work/`. Генерируемые данные пишутся во временные каталоги ОС и удаляются
после теста. Подробнее: `docs/testing.md`.

Для тестов конвертации нужна зависимость `sources/fm-to-pes2013`; она
загружается отдельно по `dependencies.lock.json`.

Прохождение тестов не доказывает, что PES 2013 загрузит `EDIT.bin`, и не
заменяет игровую проверку.

## Зависимости

- `fm-to-pes2013` — runtime-ядро конвертации FM → PES; commit
  `f0b5ae18979f076e01704ca5c8635fa6e85c15be`.
- `fm-open-scout` — read-only парсер сохранений FM24; commit
  `f526f4a4fe839296b7a9a47437ba5632b21b2802`.
- `PES-13-EDITOR` — справочник по формату PES 2013; commit
  `fbb5ad0b838e3237a1d79b55252c7a8b725faa92`.

Точные URL, лицензии и инструкции по ручной загрузке — в
`dependencies.lock.json` и `docs/dependencies.md`. `sources/` исключён из Git.

FM24 Match Harness остаётся отдельным внешним инструментом и не входит в
репозиторий.

## Ограничения

- `MatchPackage` в рабочем дереве пока использует синтетическую fixture.
- `PES Adapter v2` не проверен в игре.
- Тактики не записываются; временное состояние (`condition`, `sharpness`,
  `fatigue`, `morale`, текущие травмы) не переносится.
- Национальность и внешность наследуются от шаблонного игрока; соответствие
  FM → PES для национальностей не построено.
- Поддержаны только два зарезервированных слота PES-команд (1218 и 1217).
- Нет автоматического выбора команд/запуска матча и нет Write-Back.
- `sources/`, `work/`, `backup/`, `artifacts/`, `diagnostics/`,
  `match_packages/` и реальные экспорты не коммитятся.

## Документация

- `docs/architecture.md` — архитектура и поток данных.
- `docs/dependencies.md` — внешние зависимости и порядок загрузки.
- `docs/security.md` — классификация данных и правила безопасности.
- `docs/testing.md` — тесты, их ограничения и побочные эффекты.
- `ROADMAP.md` — этапы проекта.
- `CHANGELOG.md` — история изменений.
