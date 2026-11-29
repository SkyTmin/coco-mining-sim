Копия скилла research-sources (github.com/SamuelZ12/research-sources, коммит `4eb44d2`, MIT — см. LICENSE), папка
`skills/research-sources` без изменений. Добавлен по просьбе владельца 29.11: искать то, что веб-поиск не видит
(X, Reddit, Hacker News, YouTube с расшифровками, LinkedIn, App Store).

Сам инструмент `rsrc` ставится в каждой новой облачной сессии (контейнер одноразовый):

    uv tool install git+https://github.com/SamuelZ12/research-sources

Состояние на 29.11: в облачной сессии прокси отвечает 403 на адреса площадок (hn.algolia.com, api.fxtwitter.com,
www.youtube.com, arctic-shift.photon-reddit.com и др.), хотя сеть окружения без ограничений — блок выше окружения.
Проверка: `rsrc check`. Reddit search и Instagram требуют браузер Ego Lite на компьютере — в облаке их нет.
