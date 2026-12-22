# CLAUDE.md — coco-mining-sim

@AGENTS.md

The rules above are for every agent in this repo, Claude included. Replies to the owner — in Russian, on «ты», plain words
(the owner is not a programmer).

Claude's role here [владелец 22.12]: does the main work itself, code and paintings. Codex joins only when the owner
brings it in; then Claude writes the ТЗ in `docs/tz/` and reviews each Codex stage against its acceptance list before the
next ТЗ.

- Tasks for executors (Codex, ChatGPT chat, any other) go to the owner **as text right in the reply**, one fenced code
  block ready to copy, never as a file to download [владелец 19.11: «текстом давай, как и Codex! Запомни это»]. The ТЗ
  file in `docs/tz/` stays the record; the reply carries the text the owner pastes.

- Design canon: `docs/design/wiki/` (00-README first). Owner decisions are marked ✅, defaults awaiting the owner ⚪.
  Owner's answers of 09.11 are in the table at the top of `docs/design/wiki/00-README.md` and override the text below it.
  The museum files `21-…` and `22-…` are newer and win over both.
- New living paintings: `tools/studio` (one-page rules in its README). `tools/creatures` and the `pixel-bosses` skill are a
  frozen archive [владелец 21.12: «Да, замораживай старый и собирай новый»]: finished paintings and the gallery only.
  Paintings are for the Roblox game, not for phones or web pages [владелец 21.12]: judge every choice by what Roblox can run.
- Studio access from cloud sessions goes through the Studio Relay of the previous game
  (github.com/SkyTmin/coco-prison-roblox `tools/studio-relay`); teaching the plugin to tell the two places apart
  (by PlaceId) is Claude's task, not Codex's. Never install anything on the owner's PC; never publish
  the game to Roblox. The gh-pages gallery may be updated without asking [владелец 29.11: «выкладывать разрешаю всегда»].

- New game place: **PlaceId `87020443315503`** [владелец 10.11]. «Каторга» is `92594200898716`. Before every relay command check
  `agent.mjs status` → `placeId`; never sync this repo's code into the «Каторга» place or the other way round.
