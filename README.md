# Nitrit-CV-ML

**Pengembangan dan Analisis Komparatif Model Regresi Machine Learning dengan Purwarupa Dashboard untuk Prediksi Konsentrasi Nitrit ($\text{NO}_2^-$) dari Sinyal Voltametri Elektroda Reduced Graphene Oxide (RGO).**

> **Status Proyek:** `PHASE 1 — Project Foundation`
> Data eksperimen sekunder dari PRSN BRIN **belum tersedia**. Belum ada klaim performa model atau hasil penelitian eksperimental pada tahap ini.

---

## Konteks Penelitian

- **Peneliti:** Muhammad Afnan Risandi (NIM 2301021 — S1 Mekatronika dan Kecerdasan Buatan, UPI Kampus Daerah Purwakarta)
- **Sumber Data:** Data sekunder laboratorium Pusat Riset Sistem Nanoteknologi (PRSN), BRIN
- **Metodologi Pengembangan:** Design Science Research Methodology (DSRM) — 6 tahapan (*Problem Identification*, *Define Objectives*, *Design & Development*, *Demonstration*, *Evaluation*, *Communication*)
- **Prinsip Utama:** Reproducibility, validitas metodologis, pencegahan *data leakage* (*split first, fit later*), validasi berkelompok (*GroupKFold* / *LeaveOneGroupOut*), dan CPU-only computation.

---

## Struktur Proyek

```text
nitrit-cv-ml/
├── AGENTS.md               # Aturan permanen agen AI & integritas metodologis
├── README.md
├── pyproject.toml          # Dependensi & konfigurasi Ruff/Pytest
├── uv.lock                 # Lockfile dependensi untuk reproducibility
├── .gitignore
├── .env.example
├── configs/                # Konfigurasi YAML eksperimen, preprocessing, validasi, model
├── data/                   # raw/, interim/, processed/ (dikecualikan dari Git)
├── src/nitrit/             # Paket inti: io, synth, preprocess, features, splits, models, evaluate, explain
├── app/                    # Purwarupa dashboard Streamlit
├── tests/                  # Suite unit test & leakage test (pytest)
├── reports/                # figures/, tables/, experiments/ (dikecualikan dari Git)
└── docs/                   # methodology.md, data_dictionary.md, assumptions.md, experiment_log.md
```

---

## Pengaturan Lingkungan Lokal (`uv` + Python 3.12)

Prasyarat: `uv` dan Git.

```powershell
# Sinkronisasi virtual environment (.venv) dan dependensi sesuai uv.lock
uv sync

# Menjalankan unit test
uv run pytest

# Menjalankan linter
uv run ruff check src tests app
```

---

## Catatan Penting Data Sintetis

Modul `src/nitrit/synth.py` (akan dibangun pada PHASE 2) hanya digunakan untuk memverifikasi pembacaan data, preprocessing, ekstraksi fitur, skema validasi, pipeline regresi, dan tampilan dashboard. Data sintetis selalu diberi label `SYNTHETIC / TEST ONLY` dan **tidak boleh** digunakan sebagai hasil penelitian.
