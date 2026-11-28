# Повтор опыта

Нужны чистый checkout `cced294da2ebed3a0db5a5f9e6100903a849a739` с его `tools/creatures/`, `assets/creatures/` и уже имеющимися зависимостями мастерской в `tools/creatures/node_modules`, Node.js с `tsx`, Git и Python 3.9+. Программа читает только отслеживаемые файлы. Для быстрого прогона готовит отдельное пустое временное дерево, в котором подставляет наблюдателей длин. Художественные файлы, полученные из checkout во время повтора, остаются в этом временном дереве.

Ниже команды POSIX shell. Запустите их из каталога этого документа, заменив значение `painting_checkout` абсолютным путём к закреплённой рабочей копии.

```sh
painting_checkout=/path/to/cced294-checkout
observer_src="$PWD/src"
bone_work="$(mktemp -d)"
python "$observer_src/prepare.py" "$painting_checkout" "$bone_work/private"
studio="$bone_work/private/tools/creatures"
python "$observer_src/controls.py" "$bone_work/controls.json"
node "$observer_src/native-controls.mjs"
python "$observer_src/run-all.py" "$studio" "$bone_work/raw"
(
  cd "$studio" || exit 1
  node --import tsx "$observer_src/rings.mjs" "$studio" "$bone_work/meadow.json" full
  node --import tsx "$observer_src/soft-controls.mjs" "$studio" ink_admiral "$bone_work/ink.json"
  node --import tsx "$observer_src/soft-controls.mjs" "$studio" silk_dragon "$bone_work/silk.json"
)
python "$observer_src/summarize.py" "$bone_work/raw" "$bone_work/meadow.json" "$bone_work/result"
```

Повтор одной картины возможен из временного `$studio` через `node --import tsx "$observer_src/scan.mjs" pocket_magnet "$bone_work/raw"`. Параллельные вызовы `run-all.py` с одинаковым выходом распределяют разные картины; полная серия использовала CPU3 и CPU4. Если процесс прервали принудительно, оставшаяся пустая директория `claims/<id>` указывает на незавершённую заявку. Удаление только этой временной директории разрешает повтор. `corpus.json` содержит поимённые итоги, `clips.tsv` — покадровые знаменатели каждого клипа, в `evidence/*.jsonl` лежат сравнения каждого участка с полными координатами эталона и максимального отклонения. `unresolved.json` хранит неоднозначные обозначения и пары без эталона. Независимый опыт браузерного F1 описан в основном отчёте.

Первичные манифесты происхождения измеряемых сегментов находятся рядом с кодом. [Прямые видимые капсулы](src/cap-sources.json) · [Именованные и внутренние суставы](src/joint-sources.json) · [Протокол](protocol.md).
