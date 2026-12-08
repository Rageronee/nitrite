# Asumsi Metodologis & Teknis (`assumptions.md`)

Setiap informasi yang belum dikonfirmasi oleh data eksperimen PRSN BRIN dicatat sebagai asumsi sementara di bawah ini.

1. **Format Data Ekspor Potensiostat:** Belum diketahui apakah berkas mentah dari BRIN berupa `.csv`, `.txt`, `.xlsx`, atau format khusus instrumen. Modul `io.py` akan dirancang dengan antarmuka adapter yang mudah diperluas.
2. **Definisi Kelompok Validasi (`group_column`):** `electrode_id` digunakan sebagai contoh awal pada `configs/validation.yaml`. Definisi final (`electrode_id`, `batch_id`, atau kombinasi) menunggu konfirmasi struktur dataset BRIN.
3. **Rentang Potensial & Jumlah Titik:** Jumlah titik standar resampling (`n_points: 200`) dan jendela potensial pada `configs/preprocessing.yaml` bersifat sementara sampai kurva CV asli diperiksa.
4. **Satuan Target & Arus:** Konsentrasi target sementara diasumsikan dalam $\mu\text{M}$ dan arus dalam Ampere (A). Konversi satuan akan disesuaikan setelah spesifikasi BRIN diterima.
5. **Parameter `airPLS`:** Nilai `lam`, `max_iter`, dan `tol` pada `configs/preprocessing.yaml` adalah titik awal untuk pengujian pipeline, bukan parameter optimal final.
6. **Penggunaan Data Sintetis:** Seluruh data sintetis hanya dipakai untuk memverifikasi kebenaran kode dan bebas-kebocoran pipeline, bukan untuk klaim hasil penelitian.
