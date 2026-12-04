# Pet Life — прототип Telegram Mini App

Рабочий прототип разделов «Главная», «Питомцы», «Уход» и «Путешествия». React + TypeScript, без сервера: данные хранятся в браузере (localStorage).

## Структура
- `src/types.ts` — модель данных (питомцы, дела, записи о здоровье, документы, дневник)
- `src/store.ts` — хранение и демо-данные
- `src/Home.tsx` — главная, дела, быстрое добавление, личный кабинет
- `src/Pets.tsx` — список, профиль, меню, «О питомце», экспорт
- `src/Health.tsx`, `src/Docs.tsx`, `src/Diary.tsx`, `src/QR.tsx` — внутренние экраны питомца
- `src/Care.tsx` — «Уход»: календарь, питание, семья и помощники
- `src/Supplies.tsx`, `src/Money.tsx`, `src/Away.tsx` — запасы, расходы, «Мы уезжаем»
- `src/Travel.tsx` — вкладка «Путешествия»: поездка, календарь документов, перевозчики, переноска
- `src/travelData.ts` — ЧЕРНОВИК базы правил стран и перевозчиков (демо, не проверено; заменить на настоящую базу с источниками)
- `src/styles.css` — две темы: `boutique` и `playful`

## Сборка
```
npm install
npm run build
```
Результат: `dist/index.html` (для просмотра в браузере) и `dist/telegram/index.html` (с подключённым Telegram WebApp SDK — его выкладывать на хостинг для бота).

## Где что сейчас
- Бот: @petlife_app_test_bot (кнопка «Открыть» в чате бота)
- Репозиторий: github.com/kkiri4/petlife (приватный)
- Хостинг: Cloudflare Pages, см. раздел ниже (старая ссылка на claude.ai-артефакт не открывается внутри Telegram — там запрет на встраивание в iframe (CSP frame-ancestors), поэтому и переезжаем на Cloudflare)

## Деплой на Cloudflare Pages
1. dash.cloudflare.com → Workers & Pages → Create → Pages → Connect to Git → выбрать репозиторий `kkiri4/petlife`.
2. Настройки сборки:
   - Framework preset: None
   - Build command: `npm install && npm run build`
   - Build output directory: `dist`
3. Деплой даёт два адреса:
   - `https://<project>.pages.dev/` — обычная версия (открыть в браузере)
   - `https://<project>.pages.dev/telegram/` — версия с Telegram WebApp SDK (её указывать боту)
4. Каждый `git push` в `main` автоматически передеплоивает сайт.

## Чтобы открыть в Telegram
1. Создать бота в @BotFather, затем команда `/newapp` (или Menu Button → Edit menu button URL).
2. Указать адрес `https://<project>.pages.dev/telegram/` (см. выше) как URL мини-приложения.
3. Кнопка «Открыть» в чате бота начнёт открывать актуальную версию с Cloudflare вместо старой ссылки на артефакт.

## Что пока не настоящее
Нет сервера и входа: данные не синхронизируются между устройствами и людьми. QR-ссылка и «Написать владельцу» демонстрационные.
Следующий шаг для боевой версии — Supabase (база и файлы), проверка Telegram initData на сервере, бот для уведомлений.
