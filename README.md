# Nitrit-CV-ML

**Pengembangan dan Analisis Komparatif Model Regresi Machine Learning dengan Purwarupa Dashboard untuk Prediksi Konsentrasi Nitrit ($\text{NO}_2^-$) dari Sinyal Voltametri Elektroda Reduced Graphene Oxide (RGO).**

> **Status Proyek:** `PHASE 7 — Integration Ready`
> Seluruh pipeline pemrosesan sinyal, validasi berkelompok bebas kebocoran data, pemodelan regresi, evaluasi, interpretabilitas SHAP, dan purwarupa dashboard telah teruji secara lokal. Data eksperimen sekunder dari PRSN BRIN **belum tersedia**; belum ada klaim performa model atau hasil penelitian eksperimental pada tahap ini.

---

## Konteks Penelitian

- **Peneliti:** Muhammad Afnan Risandi (NIM 2301021 — S1 Mekatronika dan Kecerdasan Buatan, UPI Kampus Daerah Purwakarta)
- **Sumber Data:** Data sekunder laboratorium Pusat Riset Sistem Nanoteknologi (PRSN), BRIN
- **Metodologi:** Design Science Research Methodology (DSRM) dan prinsip *split first, fit later* dengan validasi berkelompok (`GroupKFold` / `LeaveOneGroupOut`) pada CPU-only environment.

---

## Struktur Proyek

```text
Workspace_Project_Skripsi/
├── AGENTS.md               # Aturan permanen integritas ilmiah & metodologi
├── README.md
├── pyproject.toml          # Dependensi & konfigurasi Ruff/Pytest
├── uv.lock                 # Lockfile dependensi (CPython 3.12.16)
├── .gitignore
├── .env.example
├── configs/                # Konfigurasi YAML (experiment, preprocessing, validation, models)
├── data/                   # raw/, interim/, processed/ (dikecualikan dari Git)
├── src/nitrit/             # io, synth, preprocess, features, splits, models, evaluate, explain
├── api/                    # FastAPI REST wrapper + Dockerfile (HF Spaces, port 7860)
├── web/                    # Next.js + TypeScript + Tailwind + Plotly Workbench (Vercel)
├── app/                    # Purwarupa dashboard Streamlit 8 halaman (fallback lokal)
├── tests/                  # Suite unit test, AppTest, dan uji anti-kebocoran data
├── reports/                # figures/, tables/, experiments/ (dikecualikan dari Git)
└── docs/                   # methodology.md, data_dictionary.md, assumptions.md, experiment_log.md
```

---

## Cara Menjalankan di Lingkungan Lokal

Prasyarat: `uv` dan Git.

```powershell
# 1. Sinkronisasi virtual environment (.venv) dan seluruh dependensi
uv sync

# 2. Jalankan seluruh suite pengujian otomatis (unit test, anti-leakage, AppTest)
uv run pytest

# 3. Jalankan pemeriksaan linter
uv run ruff check

# 4a. Jalankan Web UI modern (FastAPI + Next.js) di 2 terminal terpisah:
uv run uvicorn api.main:app --host 0.0.0.0 --port 8000
# Terminal 2:
cd web; npm install; npm run dev

# 4b. Atau jalankan purwarupa dashboard Streamlit (fallback ringan)
uv run streamlit run app/main.py
```

---

## Panduan Deploy Gratis (Hugging Face Spaces + Vercel)

1. **Backend FastAPI (`api/Dockerfile` -> Hugging Face Spaces CPU Basic, \$0):**
   - Buat Space baru tipe **Docker** (CPU Basic: 2 vCPU, 16 GB RAM).
   - Arahkan Dockerfile ke `api/Dockerfile` (berbasis `uv`, port `7860`).
   - Opsional: set variable `ALLOWED_ORIGINS` ke URL Vercel produksi Anda (selain regex default `^https://.*\.vercel\.app$`).
2. **Frontend Next.js (`web/` -> Vercel Hobby, \$0):**
   - Import repositori GitHub di Vercel dan set **Root Directory** ke `web`.
   - Tambahkan environment variable `NEXT_PUBLIC_API_BASE_URL` = URL Hugging Face Space Anda (contoh: `https://<user>-<space>.hf.space`).
3. **Kerahasiaan Data BRIN (Wajib):**
   - **Dilarang** menyimpan data eksperimen asli BRIN ke Git, image Docker, atau storage publik Hugging Face Spaces.
   - Tier gratis HF Spaces + Vercel hanya untuk demonstrasi menggunakan `SYNTHETIC / TEST ONLY` atau unggahan sementara di memori sesi. Untuk pengolahan data asli BRIN, jalankan `api/` + `web/` secara lokal (`localhost`).

---

## Kesiapan Integrasi Data Eksperimen BRIN

Ketika berkas eksperimen asli dari PRSN BRIN tersedia:
1. Tambahkan adapter pembaca format ekspor potensiostat BRIN pada `src/nitrit/io.py` yang memetakan kolom asli ke skema internal (`curve_id`, `potential_v`, `current_a`, `concentration_uM`, `electrode_id`, `batch_id`, `data_origin="BRIN_EXPERIMENTAL"`).
2. Konfirmasikan definisi kolom grup validasi final (`electrode_id` atau `batch_id`) pada `configs/validation.yaml`.
3. Kalibrasikan rentang potensial, jendela puncak nitrit (`peak_window_v`), dan parameter `airPLS` pada `configs/preprocessing.yaml` sesuai resolusi kurva asli.
4. Simpan data mentah hanya di `data/raw/` (otomatis diabaikan oleh `.gitignore`, tidak pernah di-commit ke Git).

Data sintetis dari `src/nitrit/synth.py` selalu berlabel `SYNTHETIC / TEST ONLY` dan hanya digunakan untuk verifikasi teknis perangkat lunak.
