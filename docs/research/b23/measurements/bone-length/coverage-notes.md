# Граница реестра измеренных звеньев

В подписанном проходе все 41 каталожный ID и все 168 993 такта прочитаны. В 161 965 тактах нашлась хотя бы одна сопоставимая пара. Столбец «есть пара» в основной таблице означает частичное геометрическое покрытие кадра. При статической сверке после фиксации таблицы обнаружены ещё четыре достоверных примера видимых участков, которые можно было бы измерить отдельными наблюдателями.

| ID | Пропущенный видимый участок | Первичный источник |
|---|---|---|
| `threshold_keeper` | Задняя конечность, две капсулы hip→knee и knee→foot с тегом `footL/R`. В подписанном реестре этого ID были две части руки. | [Рисование ноги](https://github.com/SkyTmin/coco-mining-sim/blob/cced294da2ebed3a0db5a5f9e6100903a849a739/tools/creatures/c/threshold_keeper-beast.ts#L268) |
| `bun_panda` | Основная фигура рисует бедро hip→knee и голень knee→foot под разными тегами `thighL/R` и `shinL/R`. | [Теги и координаты](https://github.com/SkyTmin/coco-mining-sim/blob/cced294da2ebed3a0db5a5f9e6100903a849a739/tools/creatures/c/bun_panda-skin.ts#L362) |
| `river_otter` | Цельный стержень задней лапы от hip до ankle. Снаружи у этой капсулы есть два конца, внутренний сустав в этом месте не задан. | [Отрисовка лапы](https://github.com/SkyTmin/coco-mining-sim/blob/cced294da2ebed3a0db5a5f9e6100903a849a739/tools/creatures/c/river_otter-skin.ts#L211) |
| `toad_shaman` | Две капсулы задней лапы от root до knee и от knee до начала heel расположены рядом с расчётом frogKnee. | [Отрисовка сгиба](https://github.com/SkyTmin/coco-mining-sim/blob/cced294da2ebed3a0db5a5f9e6100903a849a739/tools/creatures/c/toad_shaman.ts#L195) |

Эти источники устанавливают наличие четырёх групп участков, а величины отклонения по ним остаются неизвестными. Число 35 из 41 сохраняет значение нижней границы для измеренного набора. В ответ на решение Claude `a2497ee` нового опыта Ф3 не запускали. [Основная таблица](../../bone-length.md) · [Решение Claude](https://github.com/SkyTmin/coco-mining-sim/commit/a2497ee)
