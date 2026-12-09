# Nitrit CV Workbench (`web/`)

Frontend Next.js (App Router, TypeScript, Tailwind CSS, Plotly.js) untuk proyek penelitian **Nitrit-CV-ML**.

## Arsitektur & Kontrak
- Frontend ini **tidak** mengandung logika ML/DSP; seluruh pemrosesan sinyal, validasi grup, regresi, dan SHAP dijalankan oleh backend FastAPI (`../api/`) yang membungkus `../src/nitrit/`.
- Komunikasi API dikontrol melalui environment variable `NEXT_PUBLIC_API_BASE_URL` (default lokal: `http://localhost:8000`; lihat `.env.example`).
- Alur kerja terdiri dari 4 langkah berurutan (`1. Data` → `2. Sinyal` → `3. Model` → `4. Hasil`) dengan tema **Shade of Blue** (mode terang & gelap) serta status asal data (*provenance*) persisten (`Belum ada data` / `SYNTHETIC · TEST ONLY` / `BRIN_EXPERIMENTAL`).

## Perintah Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` dengan backend FastAPI aktif di port `8000`.
