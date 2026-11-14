# Admin panel va kontentni boshqarish

Admin sahifasi `/admin` manzilida. Kirish uchun `ADMIN_USERNAME` va `ADMIN_PASSWORD` qiymatlarini `.env` fayli yoki hostingning secret sozlamasiga kiriting. `SESSION_SECRET` cookie sessiyalarini imzolaydi va uzoq tasodifiy qiymat bo'lishi kerak. Login va parol alohida qiymatlarda bo'lishi xavfsizroq.

Admin panelda saytning asosiy matnlari, tarix va yo'nalishlar, infratuzilma, o'qituvchilar, sertifikatlar, tadbirlar, fotogalereya, aloqa ma'lumotlari va manzilni boshqarish mumkin. Rasm JPG/PNG/WebP/GIF (15 MB gacha), video MP4/WebM (80 MB gacha). Media `uploads/` papkasida saqlanadi.

`DATABASE_URL` o'rnatilmaganida kontent `data/site.json` faylida saqlanadi. Bu fayl va `uploads/` hostingda doimiy diskda turishi hamda zaxira qilinishi kerak. MySQL sozlanganda kontent bazada saqlanadi.

## Birinchi ishga tushirish

1. `.env.example` nusxasini `.env` deb saqlang.
2. `ADMIN_PASSWORD` va `SESSION_SECRET`ni noyob qiymatlar bilan almashtiring.
3. `pnpm dev` bilan ishga tushiring yoki deploy uchun README'dagi production amallarini bajaring.
4. `/admin` sahifasida kirib, namunaviy matnlarni maktabning haqiqiy ma'lumotlari bilan almashtiring.

`.env`, admin paroli va sessiya maxfiy kalitini GitHub'ga yuklamang.
