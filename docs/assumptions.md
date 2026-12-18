# Asumsi Metodologis & Teknis (`assumptions.md`)

Setiap informasi yang belum dikonfirmasi oleh data eksperimen PRSN BRIN maupun keputusan metodologis yang ditetapkan untuk menjaga integritas penelitian dicatat di bawah ini.

1. **Format Data Ekspor Potensiostat:** Belum diketahui apakah berkas mentah dari BRIN berupa `.csv`, `.txt`, `.xlsx`, atau format khusus instrumen. Modul `io.py` menyediakan skema internal yang fleksibel tanpa mengasumsikan format ekspor BRIN sebelum berkas asli diterima.
2. **Strategi Scan Rate (`scan_rate_v_s`):**
   - **Eksperimen Utama:** *Fixed Scan Rate* (satu nilai scan rate terpilih sebagai benchmark regresi konsentrasi tanpa faktor pengganggu variasi scan rate). Nilai scan rate optimal **tidak boleh di-hardcode** (mis. 50 mV/s) sebelum data BRIN diperiksa. Pemilihan scan rate didasarkan pada kelengkapan konsentrasi, blanko, dan modifikasi serta kualitas sinyal; apabila memakai metrik prediksi, pemilihan wajib dilakukan **hanya di dalam data training** pada prosedur validasi agar bebas kebocoran data.
   - **Eksperimen Komparatif Sekunder:** *Multi-Scan-Rate* dengan menyertakan `scan_rate_v_s` secara opsional sebagai fitur model untuk mengevaluasi pengaruh variasi scan rate terhadap prediksi.
   - **Kinetika Elektrokimia:** Perilaku Randles–Ševčík ($I_p \propto \nu^{1/2}$) **tidak diasumsikan** sebelum ada bukti empiris dari data eksperimen BRIN (mis. analisis kemiringan $\log I_p$ vs. $\log \nu$).
3. **Hirarki Grup Validasi (`electrode_id`, `modification_id`, `batch_id`):**
   - `electrode_id`, `modification_id`, dan `batch_id` dipertahankan sebagai kolom metadata terpisah dan **tidak digabungkan secara otomatis** tanpa justifikasi eksperimental.
   - Apabila eksperimen hanya menggunakan **1 elektroda GCE fisik** dengan **6 modifikasi yang dapat diidentifikasi terpisah**, `modification_id` dapat dikonfigurasi sebagai `group_column` dengan **outer `LeaveOneGroupOut` (`LOGO`)** dan **inner `GroupKFold(n_splits=3)`** sebagai kandidat awal tuning hiperparameter untuk menghindari tuning yang terlalu agresif pada jumlah grup kecil.
   - Apabila ke-6 modifikasi bersifat berurutan/kumulatif (bukan pelapisan ulang independen), klaim generalisasi wajib dibatasi pada ketahanan antarmodifikasi dan **tidak boleh mengklaim generalisasi lintas elektroda fisik** selama hanya ada 1 GCE fisik.
   - Seluruh replikat teknis, variasi scan rate, dan siklus dari grup validasi yang sama wajib tetap berada dalam partisi yang sama (train atau test).
4. **Pemeriksaan Blanko (`is_blank` / `0 uM`):** Munculnya puncak arus di sekitar `0.7–0.8 V` pada pengukuran blanko tidak otomatis diklasifikasikan sebagai kontaminasi nitrit, melainkan ditandai (*flagged*) untuk investigasi terhadap komposisi elektrolit, interferen, dan kondisi pengukuran.
5. **Rentang Potensial, Siklus, & Jumlah Titik:** Jumlah titik standar resampling (`n_points: 200`), pemilihan siklus, dan jendela potensial pada `configs/preprocessing.yaml` bersifat sementara sampai kurva CV asli diperiksa.
6. **Satuan Target & Arus:** Konsentrasi target sementara diasumsikan dalam $\mu\text{M}$, potensial dalam Volt (V), arus dalam Ampere (A), dan scan rate dalam $\text{V/s}$. Konversi satuan akan disesuaikan setelah spesifikasi BRIN diterima.
7. **Parameter `airPLS`:** Nilai `lam`, `max_iter`, dan `tol` pada `configs/preprocessing.yaml` adalah titik awal untuk pengujian pipeline, bukan parameter optimal final.
8. **Penggunaan Data Sintetis:** Seluruh data sintetis wajib berlabel `SYNTHETIC / TEST ONLY`, hanya dipakai untuk verifikasi teknis dan *stress-test* pipeline, serta **dilarang keras** dicampur dengan data eksperimen BRIN atau dipakai untuk klaim hasil penelitian.
