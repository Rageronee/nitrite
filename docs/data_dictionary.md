# Kamus Data (*Data Dictionary*)

> **Status:** Skema internal sementara (*PROVISIONAL*). Format ekspor asli potensiostat PRSN BRIN belum dikonfirmasi.

## Skema Internal Kurva CV (Provisional)

| Kolom / Field | Tipe | Satuan | Deskripsi | Status |
|---|---|---|---|---|
| `curve_id` | `str` | - | Pengenal unik tiap pengukuran kurva CV | Provisional |
| `potential_v` | `float` / `array[float]` | Volt (V) | Potensial sapuan elektroda kerja | Provisional |
| `current_a` | `float` / `array[float]` | Ampere (A) | Arus terukur (atau $\mu\text{A}$ sebelum konversi) | Provisional |
| `concentration_uM` | `float` | $\mu\text{M}$ | Target konsentrasi nitrit ($\text{NO}_2^-$) | Provisional |
| `electrode_id` | `str` | - | Pengenal fisik elektroda RGO | Menunggu konfirmasi BRIN |
| `batch_id` | `str` | - | Pengenal batch fabrikasi/pengukuran | Menunggu konfirmasi BRIN |
| `scan_rate_v_s` | `float` | V/s | Laju sapuan (*scan rate*) potensiostat | Menunggu konfirmasi BRIN |
| `data_origin` | `str` | - | Penanda asal data (`SYNTHETIC / TEST ONLY` vs `BRIN_EXPERIMENTAL`) | Wajib |
