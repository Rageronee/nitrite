# AGENTS.md — Aturan Permanen Proyek `nitrit-cv-ml`

Dokumen ini adalah aturan kerja permanen bagi setiap agen AI maupun kontributor pada proyek penelitian skripsi **Analisis Komparatif Model Regresi Machine Learning untuk Prediksi Konsentrasi Nitrit dari Sinyal Voltametri Elektroda RGO**.

---

## 1. Aturan Integritas Ilmiah & Data

1. **Jangan mengasumsikan format data BRIN.** Spesifikasi ekspor potensiostat, satuan potensial/arus, dan skema metadata menunggu konfirmasi resmi dari data PRSN BRIN.
2. **Jangan membaca atau mengubah data eksperimen asli tanpa instruksi eksplisit.** Folder `data/raw/`, `data/interim/`, dan `data/processed/` tidak boleh di-commit ke Git.
3. **Jangan membuat data eksperimen palsu.** Data sintetis hanya boleh dibuat oleh `src/nitrit/synth.py`, wajib diberi label eksplisit `SYNTHETIC / TEST ONLY`, dan **dilarang keras** digunakan untuk mengklaim akurasi model, menetapkan metode terbaik, atau dicampur dengan data BRIN.
4. **Jangan mengklaim performa model sebelum tersedia data eksperimen asli.**

---

## 2. Aturan Metodologis Machine Learning (Prioritas Tertinggi)

5. **Strict Anti-Data Leakage (`Split first, fit later`).**
   - Seluruh transformasi yang mempelajari statistik atau parameter lintas sampel (`StandardScaler`, imputasi, seleksi fitur berbasis data, penyetelan hiperparameter) **hanya boleh di-`fit` pada data training di setiap fold**, lalu di-`transform` secara pasif ke data validation/test.
   - Bedakan secara jelas antara transformasi *per-curve* (mis. baseline correction lokal atau interpolasi pada grid potensial tetap) dengan transformasi *cross-sample*. Dokumentasikan perbedaannya.
   - Gunakan `sklearn.pipeline.Pipeline` dan `ColumnTransformer` bila sesuai.
6. **Group-Based Validation.**
   - Jangan gunakan random train-test split sebagai validasi utama apabila terdapat beberapa kurva dari elektroda atau batch yang sama.
   - Gunakan `GroupKFold` atau `LeaveOneGroupOut` (`LOGO`) sesuai `configs/validation.yaml`.
   - Jangan mengubah definisi kolom grup validasi tanpa persetujuan pengguna.
   - Jika jumlah grup lebih sedikit dari `n_splits`, berikan peringatan eksplisit dan gunakan fallback yang aman (mis. `LeaveOneGroupOut`), jangan memaksakan `n_splits=5`.
7. **Kontrol Negatif & Interpretabilitas.**
   - Gunakan SHAP dengan pemilihan explainer yang sesuai model, konsistensi preprocessing, pemilihan background data dari training fold, serta dokumentasi keterbatasan pada fitur yang berkorelasi.
   - Sertakan kontrol negatif berupa *permutation test* (pengacakan label target) untuk memastikan pipeline tidak menghasilkan performa semu.

---

## 3. Aturan Rekayasa Perangkat Lunak

8. **Jangan menambahkan dependensi tanpa menjelaskan alasannya.** Proyek ini CPU-only; jangan menambahkan CUDA atau framework deep learning (PyTorch/TensorFlow/CNN).
9. **Jangan mengimplementasikan algoritma yang belum diverifikasi dokumentasinya.** Selalu verifikasi API pustaka (mis. `pybaselines` untuk `airPLS`) dari paket terpasang atau dokumentasi resmi sebelum menulis kode.
10. **Jangan membuat abstraksi atau kompleksitas yang tidak diperlukan.** Utamakan kode yang sederhana, modular, dan mudah dirawat.
11. **Dokumentasi & Type Hints:** Setiap fungsi publik wajib memiliki docstring yang jelas, *type hints*, nama variabel deskriptif, dan pesan error yang informatif.
12. **Pengujian Wajib (`pytest`):** Setiap modul wajib memiliki unit test di `tests/`. Jangan menghapus atau melemahkan pengujian agar build terlihat lulus.
13. **Verifikasi Sebelum Klaim:** Jangan pernah mengklaim sesuatu berhasil sebelum benar-benar menjalankan dan memverifikasi hasilnya di terminal.
14. **Dokumentasikan setiap asumsi metodologis** di `docs/assumptions.md`.

---

## 4. Protokol Eskalasi Keputusan

Ketika menghadapi keputusan yang belum pasti dan berdampak pada metodologi penelitian:
1. Jelaskan masalahnya secara ringkas.
2. Berikan alternatif yang tersedia.
3. Jelaskan konsekuensi teknis dan metodologis masing-masing alternatif.
4. Minta persetujuan pengguna sebelum mengubah metodologi.
