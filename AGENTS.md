# AGENTS.md — coco-mining-sim (instructions for Codex and other agents)

Roblox museum collector game (Luau + Rojo), not a mining game [владелец 22.12: «Будет музей а не шахта»]. The code in `src/`
is still the old mining simulator, waiting to be reworked. Owner: SkyTmin (not a programmer, Russian-speaking). Claude does the main work,
code and paintings [владелец 22.12]. Codex joins only when the owner brings it in: it then works from task specs (ТЗ) in
`docs/tz/`, which Claude writes, and Claude reviews every stage before the next one starts.

## Read first, in this order

1. The game is becoming a museum collector [владелец 29.11, 21–22.12]: `docs/design/wiki/21-muzej-i-aukcion.md` and
   `22-apgreid-shans-donat.md` win over all older files. `docs/PROGRESS.md` is the log of game stages and the old workshop
   up to 28.11; for newer paintings read `works/<имя>/README.md` where it exists.
2. The ТЗ of the current stage: `docs/tz/TZ-NN-*.md`. **Do only what that ТЗ asks.** Anything outside it → write it
   in the stage report as a proposal, do not build it.
3. Design canon (Russian): `docs/design/wiki/00-README.md` (glossary + index). Open only the wiki files the ТЗ names.
   **Precedence:** the ТЗ → `wiki/18-balans-chisla.md` (all numbers, pickaxes, families, shop) and
   `wiki/19-lager-shakhta-i-lyudi.md` (camp, 8 players, social) → wiki files 01–17. Stage order: `docs/tz/README.md`.
   Balance data lives in `scripts/balance/data.mjs`; from stage 3 it feeds `scripts/design-decisions.json`.
   `docs/design/studio/*` are raw research behind the wiki — read only when the ТЗ points there.
4. Живые картины делаются в [`tools/studio`](tools/studio/README.md): одна страница правил, прочти её целиком.
   Старая мастерская `tools/creatures` и навык `pixel-bosses` — **архив** [владелец 21.12]: только ради готовых картин
   из `paintings/` и галереи, новое там не делать, готовое не удалять.
5. Новую картину сначала придумывай по навыку [painting-concept](.agents/skills/painting-concept/SKILL.md)
   (список запрета, проверка «на стену», мастера, движение по реальным замерам), потом рисуй в `tools/studio`.

## Where things come from

- `reference/katorga/` — read-only copies of files from the owner's previous game «Каторга»
  (github.com/SkyTmin/coco-prison-roblox, branch `stage-1`). Port from them; **never** edit them, never let Rojo build
  them (they are outside `src/`). When you port a file, strip everything the new game does not have (needs, hunger,
  combat, bosses, factions, locations, old mine) instead of copying it as is.
- `reference/prototype/tunnel-game.html` — the owner's HTML prototype of the tunnel. The owner liked its lightning a lot.
  Use it for the look/feel of the lightning and the wall ride; its data model (`class Mine`) is replaced by the one in
  `docs/tz/TZ-01`.

## Hard rules

1. **Server owns every outcome.** Clients send intents (`Hit(x, y, dRel)`), never amounts. Validate type, range,
   rate (token bucket), ownership of the plot, visibility of the cell. Rejected intents are dropped silently (`reject(seq)`),
   no kicks.
2. **Profile mutations only via `ProfileService.Mutate`.** A failed load sets `loadFailed` and is never saved.
3. `--!strict` in every Luau file. Pure logic in `src/shared/Mine` and `src/shared/Play` must not touch `game` or any
   Instance — it runs in Lune (tests, simulator) as well as in Roblox.
4. Before every commit that touches `src/`, `tests/`, `scripts/` or the Rojo project: `stylua --check src tests`, `rojo build -o build/game.rbxl`, `lune run tests`. All green.
   `selene src` too when it runs in your environment (it needs a Roblox API dump; if it cannot run, say so in the report).
5. **Generated configs are never hand-edited.** Edit `scripts/design-decisions.json`, run `node scripts/build-configs.mjs`.
   The build must fail loudly on invalid data (rules in the ТЗ).
6. Every player-facing string goes into `src/shared/Strings` in **four locales: en (default), ru, es, fr**. No hard-coded
   UI text.
7. Numbers in configs/docs carry a source tag in a `_note`/`_why` field: `[владелец]`, `[решение]`, `[вики]`.
8. Never publish the place and never touch Roblox experience settings — the owner does Save/Publish.
9. Original game: genre mechanics are fine; never copy assets, names or levels of a specific existing game.
   «Better Combat» animations are All Rights Reserved — never use them.
11. **Never take control of the owner's desktop** [владелец 10.11]: no Windows app automation, no mouse/keyboard input, no
    bringing windows to the foreground. Screenshots only by Studio's own means (in-Studio capture, `CaptureService`). If a
    screenshot is impossible without that — skip it and say so in the report.
12. **Sound is a key quality bar** [владелец 10.11]: frequent sounds are soft and quiet, nothing harsh or loud, no stock
    explosion/thunder samples; rules in `docs/tz/TZ-02b-oshchushchenie.md` §3 apply to every later stage.
14. **Leave the latest build in the Studio place** (`87020443315503`) after your checks [владелец 10.11]: never strip the
    project scripts or «restore the original scene» — the owner presses Play right after you. Remove only your own
    temporary test scripts.
13. The owner plays in Russian: every new string must have a real `ru` translation in the same commit.
10. Children are the audience: no free text input, no dark patterns, paid random items show odds before purchase.

## Conventions

- Code, identifiers and code comments: English. Docs, commit messages, stage reports: Russian.
- Commit messages short, Russian, typed: `feat(mine): …`, `fix(net): …`, `test(mine): …`, `docs: …`.
- Codex stages: one stage = one branch `stage-NN` (from `main`), commits as you go, PR to `main` at the end of the stage.
  Do not merge — Claude reviews and merges after acceptance [владелец 10.11].
- At the end of a stage append to `docs/PROGRESS.md`: what was done, how it was checked (commands + output summary),
  what is not done or deviates from the ТЗ, measured numbers (timings, sizes). Honest: a failing check is reported as
  failing.
- Tools are pinned in `rokit.toml`. Lune `lune-org/lune@0.10.4`. If a tool cannot be installed in your environment,
  stop and report it instead of working around it silently.

## Layout (target, see TZ-00)

```
src/first/   loading screen            src/shared/   Config/ (generated) Config.luau Strings/ Remotes.luau Types.luau Format.luau
src/shared/Mine/  MineGen MineState Shapes Worlds MineWire Hash        src/shared/Play/  (later stages)
src/server/  init.server.luau, Services/*                              src/client/  init.client.luau, Mine/ Fx/ Audio/ Ui/
scripts/     build-configs.mjs design-decisions.json make-studio-sync.mjs ...
tests/       *.spec.luau + run.luau (lune run tests)
reference/   read-only sources (not built)      docs/   PROGRESS.md, tz/, design/
```

15. **Снимки для Claude** [владелец 10.11]: в каждом этапе с видимыми изменениями — снимки средствами Studio в
    `docs/reports/stage-NN/shots/` (jpg ≤ 300 КБ, в коммите), список — в ТЗ этапа. Без управления рабочим столом.
16. **Откуда арт** [владелец 10.11, окончательно]: блоки, трещины, кирка, удар, позы — из
    `SkyTmin/coco-prison-roblox` («Каторга»-Roblox, эталон вида). Интерфейс — свой, по `wiki/10` §1 и макетам, выбранным владельцем; тёмный стиль окон «Каторги»-Roblox не брать.
    Из `SkyTmin/coco-instruments` (Telegram) — только предметы: кирки, сундуки, питомцы, боссы.
17. **Blender** — можно и нужно, только без окна: `blender.exe -b -P файл.py`.
18. Новые картинки (текстуры, значки) сначала показываются листом в отчёте рядом с образцом, потом загружаются.
19. **Вид блоков и карты (лагерь, тоннель) делает Claude** [владелец 10.11]: текстуры, модели, сцены в Blender.
    Codex встраивает готовое в игру по ТЗ Claude и не перерисовывает блоки сам.
