# Ideasi Arsitektur Web UI/UX: Next.js (Vercel) + FastAPI (Hugging Face Spaces)

Dokumen ini merangkum ideasi pemisahan antarmuka web modern dari mesin pemrosesan ilmiah `src/nitrit/` agar purwarupa dashboard penelitian **Nitrit-CV-ML** memiliki UI/UX setara aplikasi web profesional tanpa mengorbankan integritas metodologis maupun kerahasiaan data BRIN.

---

## 1. Latar Belakang Masalah

- **Fondasi Python (`src/nitrit/`) sudah matang:** Modul `io`, `synth`, `preprocess`, `features`, `splits`, `models`, `evaluate`, dan `explain` telah selesai dibangun dan teruji (`57 passed`, bebas *data leakage*, CPU-only).
- **Keterbatasan Streamlit:** Meskipun fungsional untuk purwarupa cepat, Streamlit memiliki keterbatasan tata letak, *full-script rerun* pada setiap interaksi, serta elemen toolbar bawaan yang membatasi kualitas UI/UX.
- **Keterbatasan Vercel untuk Python ML:** Vercel ideal untuk frontend Next.js/React, namun tidak mendukung ukuran paket scientific Python (`numpy`, `scipy`, `scikit-learn`, `shap`, `numba`, `pybaselines`) maupun runtime WebSocket Streamlit.

---

## 2. Arsitektur Target (Decoupled Architecture)

Memisahkan proyek menjadi dua lapisan di atas mesin inti `src/nitrit/` yang tetap menjadi **Single Source of Truth**:

```text
Workspace_Project_Skripsi/
├── src/nitrit/             # Mesin DSP, validasi, ML, evaluasi, SHAP (TIDAK diduplikasi)
├── api/                    # FastAPI wrapper tipis (ekspos endpoint REST untuk src/nitrit/)
│   ├── main.py
│   ├── schemas.py          # Pydantic request/response contracts
│   └── Dockerfile          # Siap deploy ke Hugging Face Spaces (port 7860, berbasis uv)
├── web/                    # Next.js (App Router + TypeScript + Tailwind + Interactive Charts)
│   └── ...                 # Siap deploy ke Vercel atau dijalankan lokal
└── app/                    # Purwarupa Streamlit (dipertahankan sebagai fallback ringan)
```

### Pembagian Tanggung Jawab

| Lapisan | Teknologi | Hosting Gratis | Tanggung Jawab |
|---|---|---|---|
| **Core ML & DSP** | Python 3.12 (`src/nitrit/`) | Diimpor oleh `api/` | Validasi skema, `CubicSpline`, `airPLS`, `GroupKFold`/`LOGO`, model regresi, metrik, SHAP, permutation control |
| **Backend API** | FastAPI + Uvicorn | Lokal / HF Spaces (Docker, CPU Basic) | Menerima upload CSV/TSV atau request data sintetis di memori sesi, memanggil `src/nitrit/`, mengembalikan JSON terstruktur |
| **Frontend Web** | Next.js + TypeScript + Tailwind + Recharts/Plotly | Lokal / Vercel | Tata letak instrumen laboratorium bersih, grafik interaktif (hover/zoom), manajemen state sesi, *empty state* jujur |

---

## 3. Desain Kontrak API Minimal (`api/`)

1. `GET /health` — status server, versi paket, dan status `data_status`.
2. `POST /data/synthetic` — menghasilkan dataset uji `SYNTHETIC / TEST ONLY` dan mengembalikan ringkasan + daftar kurva untuk visualisasi.
3. `POST /data/validate` — menerima unggahan CSV/TSV di memori (tanpa menyimpan permanen ke repo) dan menjalankan `validate_cv_dataframe`.
4. `POST /preprocess/preview` — menjalankan resampling `CubicSpline` dan perbandingan `none` vs `airPLS` untuk kurva terpilih.
5. `POST /train/group-cv` — menjalankan `run_group_cv_experiment` bebas kebocoran data untuk model terpilih dan mengembalikan metrik + residual + prediksi aktual vs prediksi.
6. `POST /explain/shap` & `POST /explain/permutation` — mengembalikan atribusi SHAP + catatan keterbatasan kolinearitas serta hasil kontrol negatif.

---

## 4. Arah Desain UI/UX (`web/`)

- **Estetika Instrumen Ilmiah:** Palet terang bersih (`#F7F8FA` / `#FFFFFF`), garis batas tipis `1px`, tipografi sans-serif + monospace tabular untuk angka metrik, tanpa efek neon, tanpa gradien dekoratif berlebihan, dan tanpa angka performa fiktif.
- **Provenance Banner Persisten:** Setiap halaman selalu menampakkan status asal data (`Menunggu Data BRIN`, `SYNTHETIC / TEST ONLY`, atau `BRIN_EXPERIMENTAL`).
- **Grafik Interaktif:** Kurva potensial vs arus, perbandingan *before/after* `airPLS`, scatter aktual vs prediksi, plot residual, dan bar/profil potensial SHAP mendukung *hover* dan *zoom*.

---

## 5. Keamanan Data BRIN & Batasan Operasional

1. **Kerahasiaan Data BRIN:** Berkas eksperimen asli BRIN **dilarang** disimpan di repo Git, image Docker, atau storage publik HF Spaces. Untuk data sensitif BRIN, jalankan `api/` dan `web/` secara lokal (`localhost`).
2. **Mode Demo Publik:** HF Spaces + Vercel hanya digunakan untuk demonstrasi menggunakan data uji sintetis atau unggahan sementara di memori sesi.
3. **Cold Start HF Spaces:** Tier gratis HF Spaces akan tertidur setelah ~48 jam tidak aktif (`15-30 detik` waktu bangun awal); frontend `web/` harus menampilkan status koneksi backend yang jelas saat *cold start* terjadi.
