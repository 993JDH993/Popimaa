# Pop tumani ixtisoslashtirilgan maktabi

React, Express, tRPC va TypeScript asosida tayyorlangan maktab sayti. Admin paneldan matn, bo'limlar, o'qituvchilar, tadbirlar, aloqa ma'lumotlari va rasmlarni boshqarish mumkin.

## Lokal ishga tushirish

Talablar: Node.js 22 yoki yangiroq va pnpm 10.

```sh
pnpm install
cp .env.example .env
```

`.env` ichida `ADMIN_USERNAME`, `ADMIN_PASSWORD` va `SESSION_SECRET` qiymatlarini sozlang. So'ng:

```sh
pnpm dev
```

Sayt `http://localhost:3000`, admin panel `http://localhost:3000/admin` manzilida ochiladi. Kontent MySQL berilmaganida `data/site.json` faylida, yuklangan media `uploads/` ichida saqlanadi. Bu papkalarni deployda doimiy diskka biriktiring yoki muntazam zaxira qiling. MySQL ishlatish uchun `DATABASE_URL` va `pnpm db:migrate` kerak bo'ladi.

## Production

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Server `PORT` muhit qiymatidan foydalanadi (standart `3000`). Hostingda `ADMIN_PASSWORD` va `SESSION_SECRET`ni server sirlarida saqlang. `SESSION_SECRET`ni begonalarga bermang va GitHub'ga `.env`ni yuklamang.

Docker:

```sh
docker build -t popschool .
docker run -p 3000:3000 --env-file .env -v popschool-data:/app/data -v popschool-uploads:/app/uploads popschool
```

## GitHub'ga joylash

GitHub'da bo'sh repository ochib, remote URL'ni qo'shing:

```sh
git remote add origin https://github.com/USERNAME/REPOSITORY.git
git push -u origin main
```

## Buyruqlar

- `pnpm dev` — lokal ishlab chiqish serveri
- `pnpm build` — production build
- `pnpm start` — production server
- `pnpm check` — TypeScript tekshiruvi
- `pnpm test` — Vitest testlari
- `pnpm db:migrate` — MySQL migratsiyalarini bajarish
