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
├── app/                    # Purwarupa dashboard Streamlit 8 halaman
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
uv run ruff check src tests app

# 4. Jalankan purwarupa dashboard Streamlit
uv run streamlit run app/main.py
```

---

## Kesiapan Integrasi Data Eksperimen BRIN

Ketika berkas eksperimen asli dari PRSN BRIN tersedia:
1. Tambahkan adapter pembaca format ekspor potensiostat BRIN pada `src/nitrit/io.py` yang memetakan kolom asli ke skema internal (`curve_id`, `potential_v`, `current_a`, `concentration_uM`, `electrode_id`, `batch_id`, `data_origin="BRIN_EXPERIMENTAL"`).
2. Konfirmasikan definisi kolom grup validasi final (`electrode_id` atau `batch_id`) pada `configs/validation.yaml`.
3. Kalibrasikan rentang potensial, jendela puncak nitrit (`peak_window_v`), dan parameter `airPLS` pada `configs/preprocessing.yaml` sesuai resolusi kurva asli.
4. Simpan data mentah hanya di `data/raw/` (otomatis diabaikan oleh `.gitignore`, tidak pernah di-commit ke Git).

Data sintetis dari `src/nitrit/synth.py` selalu berlabel `SYNTHETIC / TEST ONLY` dan hanya digunakan untuk verifikasi teknis perangkat lunak.
