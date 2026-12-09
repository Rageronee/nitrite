# Log Eksperimen (`experiment_log.md`)

> Belum ada eksperimen pelatihan/evaluasi model pada data BRIN yang dijalankan.

| Tanggal | Fase | Deskripsi | Status | Catatan |
|---|---|---|---|---|
| 2026-12-08 | PHASE 0 | Audit lingkungan lokal Windows 11, Python, `uv`, Git, RAM, disk | Selesai | Python 3.13 sistem; `uv` belum terpasang |
| 2026-12-08 | PHASE 1 | Inisialisasi struktur proyek, `.venv` Python 3.12 via `uv`, konfigurasi awal, dan dokumentasi | Selesai | Python 3.12.16, `uv.lock` dibuat; API `pybaselines.Baseline.airpls` terverifikasi |
| 2026-12-08 | PHASE 2 | Implementasi `io.py` (validasi skema) & `synth.py` (generator CV sintetis `SYNTHETIC / TEST ONLY`) | Selesai | Seluruh unit test (`test_io.py`, `test_synth.py`, `test_smoke.py`) dan `ruff` lulus |
| 2026-12-09 | PHASE 3 | Implementasi `preprocess.py` (cubic spline, `airPLS`, `CVSignalPreprocessor`) & `features.py` | Selesai | Seluruh unit test (`test_preprocess.py`, `test_features.py`, dll.) dan `ruff` lulus |
| 2026-12-09 | PHASE 4 | Implementasi `splits.py` (`GroupKFold`/`LOGO`), `models.py` (5 model + nested CV), & `test_no_leakage.py` | Selesai | Seluruh unit test dan `ruff` lulus; bebas kebocoran data terverifikasi |
| 2026-12-09 | PHASE 5 | Implementasi `evaluate.py` (MAE, RMSE, R2, NRMSE, bootstrap CI, residual, log JSON) & `explain.py` (SHAP + permutation control) | Selesai | Seluruh unit test dan `ruff` lulus |
| 2026-12-09 | PHASE 6 | Implementasi purwarupa dashboard Streamlit 8 halaman (`app/main.py` & `app/components/`) | Selesai | `AppTest` empty state, plot smoke test, seluruh `pytest`, dan `ruff` lulus |
| 2026-12-09 | PHASE 7 | Finalisasi `README.md`, verifikasi integrasi lokal penuh, dan kesiapan onboarding data BRIN | Selesai | Seluruh 57 test dan `ruff` lulus setelah edit final |
| 2026-12-09 | PHASE 8 | Implementasi arsitektur web terpisah (`api/` FastAPI + `api/Dockerfile` + `web/` Next.js 4-step Shade of Blue Workbench) | Selesai | `64 passed` (`pytest`), `ruff` bersih, `tsc`/`eslint`/`next build` lulus, uji integrasi lokal CORS OK |
| 2026-12-09 | PHASE 9 | Refactor UI/UX `web/`: hapus seluruh `<details>`, layout responsif `max-w-6xl` + split desktop, design token & komponen bersama, ikon `lucide-react`, 2 SVG inline, persistensi tema | Selesai | `npx tsc --noEmit`, `npm run lint`, `npm run build` lulus; integrasi API lokal (synthetic → train → preview → SHAP → permutation) terverifikasi |
