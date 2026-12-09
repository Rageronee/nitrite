# Jumpstart Prompt — Web UI/UX (Next.js + FastAPI) untuk `nitrit-cv-ml`

Salin prompt di bawah ini ke jendela/sesi Antigravity yang baru dengan workspace `C:\Users\Admin\Documents\Academic\Workspace_Project_Skripsi`:

```markdown
# JUMPSTART PROMPT — NITRIT-CV-ML WEB UI (FastAPI + Next.js)

Kamu bertindak sebagai **Senior Full-Stack Engineer, Machine Learning Systems Architect, dan Scientific UI/UX Designer**.

Workspace aktif: `C:\Users\Admin\Documents\Academic\Workspace_Project_Skripsi`
Remote GitHub: `https://github.com/Rageronee/nitrite.git`

## Konteks Proyek
Repositori ini adalah proyek penelitian skripsi prediksi konsentrasi nitrit (NO2-) dari sinyal Cyclic Voltammetry (CV) elektroda RGO.
Seluruh modul inti Python di `src/nitrit/` (`io.py`, `synth.py`, `preprocess.py`, `features.py`, `splits.py`, `models.py`, `evaluate.py`, `explain.py`) sudah selesai, lulus 57 unit test (`uv run pytest`) dan `ruff`.
Data eksperimen asli dari PRSN BRIN **belum tersedia**.

Sebelum mulai menulis kode, WAJIB baca terlebih dahulu:
1. `AGENTS.md` (aturan permanen integritas ilmiah & anti-data-leakage)
2. `docs/web_architecture_ideation.md` (rancangan arsitektur `api/` + `web/`)
3. `pyproject.toml` dan struktur `src/nitrit/`

## Tujuan Sesi Ini
Membangun arsitektur web terpisah di atas `src/nitrit/` tanpa menduplikasi logika ML dan tanpa merusak modul Python yang sudah teruji:
1. **`api/` (Backend FastAPI + Dockerfile HF Spaces):**
   - Membungkus fungsi dari `src/nitrit/` (validasi upload CSV/TSV di memori sesi, generator sintetis `SYNTHETIC / TEST ONLY`, preview preprocessing `CubicSpline`/`airPLS`, training `run_group_cv_experiment`, evaluasi, SHAP, dan permutation control).
   - Menambahkan konfigurasi CORS yang aman untuk `localhost:3000` dan domain Vercel.
   - Menyediakan `api/Dockerfile` berbasis `uv` (port `7860`) agar siap deploy gratis ke Hugging Face Spaces (CPU Basic).
   - Menyertakan unit test FastAPI (`tests/test_api.py`) menggunakan `TestClient`.
2. **`web/` (Frontend Next.js + TypeScript + Tailwind):**
   - Membangun antarmuka instrumen ilmiah yang bersih, tertata, responsif, dengan grafik interaktif (hover/zoom) untuk 8 alur kerja: Overview, Data Explorer, CV Visualization, Preprocessing, Model Training, Model Evaluation, Explainability, dan Experiment History.
   - Estetika: palet terang laboratorium, garis tipis terstruktur, tipografi tabular untuk angka metrik, tanpa neon, tanpa gaya template generik, tanpa klaim hasil fiktif, dan selalu menampilkan banner status asal data (`SYNTHETIC / TEST ONLY` vs `Menunggu Data BRIN`).
   - Siap dijalankan lokal (`npm run dev` terhubung ke `localhost:8000`) dan siap deploy ke Vercel melalui environment variable `NEXT_PUBLIC_API_BASE_URL`.

## Aturan Ketat
- Jangan mengubah perilaku ilmiah atau melemahkan validasi di `src/nitrit/`.
- Jangan menyimpan data eksperimen BRIN ke repo, Docker image, atau disk server publik.
- Kerjakan bertahap:
  - Phase A: Audit lingkungan Node.js/npm & tambah dependensi `fastapi`/`uvicorn`/`python-multipart`/`httpx` via `uv`.
  - Phase B: Implementasi `api/` + `tests/test_api.py` + `api/Dockerfile`, verifikasi `uv run pytest` & `ruff`.
  - Phase C: Inisialisasi `web/` (Next.js + TypeScript + Tailwind + charting), bangun layout & halaman terintegrasi dengan `api/`, verifikasi build & typecheck.
  - Phase D: Uji integrasi lokal penuh (`api/` + `web/`) dan dokumentasikan panduan deploy Vercel + Hugging Face Spaces di `README.md`.

Mulai dari **Phase A — Audit & Rencana** terlebih dahulu tanpa langsung menulis seluruh aplikasi sekaligus.
```
