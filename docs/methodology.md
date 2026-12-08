# Metodologi Penelitian (`nitrit-cv-ml`)

## 1. Kerangka Design Science Research Methodology (DSRM)
1. **Problem Identification and Motivation:** Kelemahan kalibrasi puncak tunggal (*single-peak trap*) pada sinyal Cyclic Voltammetry (CV) elektroda RGO akibat *peak shifting*, *baseline drift*, histeresis elektroda, dan derau kapasitif.
2. **Define the Objectives for a Solution:** Membangun pipeline pemrosesan sinyal + pemodelan regresi ML klasik bebas *data leakage*, validasi berkelompok, analisis interpretabilitas SHAP, dan purwarupa dashboard Streamlit.
3. **Design and Development:** Implementasi modular `src/nitrit/` (`io`, `synth`, `preprocess`, `features`, `splits`, `models`, `evaluate`, `explain`) dan `app/`.
4. **Demonstration:** Demonstrasi pipeline terintegrasi menggunakan data uji sintetis terlebih dahulu, lalu data sekunder BRIN setelah tersedia.
5. **Evaluation:** Komparasi metrik ($R^2$, RMSE, MAE, NRMSE, bootstrap CI, serta Recovery/%RSD bila rancangan eksperimen mendukung) menggunakan *GroupKFold* / *LeaveOneGroupOut* dan kontrol negatif (*permutation test*).
6. **Communication:** Pelaporan ilmiah melalui naskah skripsi, repositori terdokumentasi, dan purwarupa dashboard.

## 2. Prinsip Pencegahan Data Leakage (*Split First, Fit Later*)
- **Transformasi per-kurva:** Operasi yang hanya menggunakan informasi lokal dalam satu kurva (mis. *baseline correction* `airPLS` per kurva atau interpolasi ke grid potensial tetap) tidak mempelajari statistik antar sampel.
- **Transformasi lintas sampel:** Operasi yang mempelajari parameter distribusi (`StandardScaler`, imputasi, seleksi fitur berbasis data, *hyperparameter tuning*) **wajib** di-`fit` hanya pada partisi training di setiap fold melalui `sklearn.pipeline.Pipeline`.

## 3. Validasi Berkelompok & Nested CV
- Partisi data dilakukan berdasarkan kelompok fisik (`electrode_id` atau `batch_id`) menggunakan `GroupKFold` atau `LeaveOneGroupOut`.
- Jika jumlah kelompok lebih sedikit dari `n_splits`, sistem memberikan peringatan dan beralih ke `LeaveOneGroupOut`.
- Penyetelan hiperparameter dilakukan di dalam *inner CV* berbasis grup pada partisi training (*nested cross-validation*) apabila jumlah kelompok mencukupi.

## 4. Model Regresi & Evaluasi
- **Baseline:** Linear Regression 1-fitur (arus puncak $I_p$).
- **Model Pembanding:** Multivariate Linear Regression, Support Vector Regression (SVR-RBF), Random Forest Regressor, Extra Trees Regressor.
- **Metrik:**
  - $\text{MAE} = \frac{1}{n}\sum_{i=1}^{n}|y_i - \hat{y}_i|$ (satuan sama dengan target, mis. $\mu\text{M}$).
  - $\text{RMSE} = \sqrt{\frac{1}{n}\sum_{i=1}^{n}(y_i - \hat{y}_i)^2}$ (satuan sama dengan target).
  - $R^2 = 1 - \frac{\sum (y_i - \hat{y}_i)^2}{\sum (y_i - \bar{y})^2}$ (tak bersatuan).
  - $\text{NRMSE} = \frac{\text{RMSE}}{y_{\max} - y_{\min}}$ (atau dibagi $\bar{y}$; definisi eksplisit akan dikunci pada modul `evaluate.py`).
  - **Recovery (%)** dan **%RSD**: hanya dihitung apabila data eksperimen memiliki desain *spiking*/referensi dan replikasi pengukuran yang memadai.
