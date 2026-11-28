# Ф3-03. Кто отвечает за ноль кадров в конце проверки

**Наблюдение.** Пустая выборка, прошедшая через `planCoverage`, получила ошибку. Если собрать пустой план вручную и передать сразу в экспортированную `runPlanned`, тот же прототип сообщит об успехе при нуле вызовов вычислителя. Этот путь проверен на изолированном модуле ветки опытов. Его достижимость из штатного CLI этим опытом не установлена. [Протокол шести вызовов](results/final-boundary.json) · [Основной опыт, включая вызовы CLI](report.md)

**Вопрос скептика.** Если промежуточный код когда-нибудь потеряет строки плана и диагностику, сможет ли конечная проверка сама отличить пустое задание от успешного? Взяли две синтетические записи. У картины `a` источник и эталон задают два кадра `idle`, у `z` оба задают ноль. Ответ вычислителя задавали явно. Node v24.22.3, исходник опыта в коммите `f792c08c3624bfc60491844fd2cfc5f283436e70`, blob `715a5770da9eb2d8fb9a546e11c16f92912a1e5b`. [Исходник](https://github.com/SkyTmin/coco-mining-sim/blob/f792c08c3624bfc60491844fd2cfc5f283436e70/docs/research/b23/experiments/03-coverage/src/coverage.mjs)

| Вход | Фактический итог | Вызовы вычислителя |
| --- | --- | ---: |
| Планировщик получил ноль ID | `empty-painting-set` | 0 |
| Пустые `rows` и `issues` напрямую в исполнитель | **Ложный успех** | 0 |
| Запрошен `z/idle`, объявлено ноль кадров | `invalid-frame-count` | 0 |
| Для `a/idle` отсутствует строка ответа | `missing-result` | 1 |
| Для `a/idle` пришло ноль кадров из двух | `incomplete-count` | 1 |
| Для `a/idle` пришли заявленные два кадра | Успех | 1 |

В последней строке подставной вычислитель сообщает два кадра без ошибок. Это положительный контроль протокола счётчиков. Пиксели, хеши кадров, реальные процессы worker и стоимость рендера здесь не измерялись. [Данные](results/final-boundary.json)

**Предложение для Ф4.** Перед выдачей успеха сверить результат с составом исходного запроса. Выбрана хотя бы одна работа, для каждой есть хотя бы один запланированный клип, для каждой ожидаемой пары получена ровно одна строка. Заявленная и фактически проверенная длины равны и положительны. Лишняя пара, ошибка worker или различие хешей блокируют успех. Пустой план с пустым списком ошибок должен завершать команду ненулевым кодом. При реализации добавить регрессионный тест на второй случай из таблицы. Штатную проверку неизвестных ID и имён до запуска worker сохранить как отдельное условие.

## Воспроизведение

Из корня репозитория, в котором доступен указанный коммит ветки опытов. Команда извлекает модуль во временный каталог, сверяет его blob, строит планы из исходных данных и сравнивает все возвращённые поля с сохранёнными наблюдениями.

```sh
(
  set -eu
  exp=docs/research/b23/experiments/03-coverage
  scratch_dir=$(mktemp -d)
  trap 'rm -rf "$scratch_dir"' EXIT
  git show "f792c08c3624bfc60491844fd2cfc5f283436e70:$exp/src/coverage.mjs" > "$scratch_dir/coverage.mjs"
  test "$(git hash-object "$scratch_dir/coverage.mjs")" = 715a5770da9eb2d8fb9a546e11c16f92912a1e5b
  node --input-type=module - "$scratch_dir/coverage.mjs" "$exp/results/final-boundary.json" <<'NODE'
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { deepStrictEqual } from 'node:assert/strict';
const [modulePath, resultPath] = process.argv.slice(2);
const { planCoverage, runPlanned } = await import(pathToFileURL(modulePath));
const index = new Map([
  ['a', { live: { idle: 2 }, reference: { idle: 2 } }],
  ['z', { live: { idle: 0 }, reference: { idle: 0 } }],
]);
const valid = planCoverage(index, ['a'], ['idle']);
const cases = [
  ['computed-empty-plan', planCoverage(index, [], []), []],
  ['injected-empty-plan', { rows: [], issues: [] }, []],
  ['declared-zero', planCoverage(index, ['z'], ['idle']), []],
  ['missing-worker-result', valid, []],
  ['worker-zero', valid, [{ id: 'a', clip: 'idle', count: 0 }]],
  ['valid-result', valid, [{ id: 'a', clip: 'idle', count: 2 }]],
];
const results = [];
for (const [name, plan, rows] of cases) {
  const result = await runPlanned(plan, async () => ({ rows, issues: [] }));
  results.push({ name, plan, result });
}
deepStrictEqual(results, JSON.parse(readFileSync(resultPath, 'utf8')).results);
console.log(process.version, results.length, 'controls reproduced');
NODE
)
```
