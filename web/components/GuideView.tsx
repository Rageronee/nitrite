"use client";

import { useState } from "react";
import { Card, CardHeader, Chip, Note, SegTabs } from "@/components/ui";

interface VarItem {
  name: string;
  spec: string;
  desc: string;
}

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Data",
    desc: "Buat dataset sintetis (untuk uji alur) atau unggah berkas CSV/TSV voltammogram. Semua diproses di memori.",
  },
  {
    step: "02",
    title: "Sinyal",
    desc: "Inspeksi kurva voltammogram dengan filter multi-select dan uji koreksi baseline airPLS per kurva.",
  },
  {
    step: "03",
    title: "Model",
    desc: "Latih model regresi dengan validasi berbasis grup elektroda (anti-data leakage: scaler & tuning hanya di fold latih).",
  },
  {
    step: "04",
    title: "Hasil",
    desc: "Analisis metrik out-of-fold, plot Aktual vs Prediksi, residual, atribusi SHAP, dan uji permutasi kontrol negatif.",
  },
];

const VAR_GROUPS: Record<
  "data" | "signal" | "model" | "eval",
  { title: string; subtitle: string; items: VarItem[] }
> = {
  data: {
    title: "Dataset & Generator Sintetis",
    subtitle: "Kolom wajib CSV/TSV dan parameter pembuat data uji.",
    items: [
      {
        name: "curve_id",
        spec: "string · unik",
        desc: "Pengenal unik untuk setiap kurva voltammogram.",
      },
      {
        name: "electrode_id",
        spec: "string · grup",
        desc: "ID elektroda fisik. Menjadi kunci pemisahan fold pada GroupKFold/LOGO agar tidak terjadi data leakage.",
      },
      {
        name: "batch_id",
        spec: "string",
        desc: "ID batch fabrikasi atau sesi pengukuran elektroda.",
      },
      {
        name: "potential_v",
        spec: "float (V)",
        desc: "Potensial sapuan siklik dalam satuan Volt.",
      },
      {
        name: "current_a",
        spec: "float (A)",
        desc: "Arus terukur dalam Ampere (ditampilkan di grafik sebagai µA).",
      },
      {
        name: "concentration_uM",
        spec: "float (µM)",
        desc: "Target konsentrasi nitrit dalam mikromolar (µM).",
      },
      {
        name: "data_origin",
        spec: "string",
        desc: "Asal data (mis. BRIN_RGO atau SYNTHETIC). Menentukan status provenance.",
      },
      {
        name: "Seed / Elektroda / Batch / Titik",
        spec: "generator",
        desc: "Mengatur reprodusibilitas acak, jumlah elektroda (2–20), batch (1–10), dan resolusi titik per half-scan (15–300).",
      },
    ],
  },
  signal: {
    title: "Preprocessing Sinyal",
    subtitle: "Transformasi per kurva sebelum ekstraksi fitur.",
    items: [
      {
        name: "Cabang (branch)",
        spec: "forward | both",
        desc: "forward hanya mengambil sapuan oksidasi maju; both menggabungkan sapuan maju dan balik.",
      },
      {
        name: "Grid points (n_points)",
        spec: "20–400",
        desc: "Jumlah titik potensial seragam hasil interpolasi CubicSpline per kurva.",
      },
      {
        name: "airPLS lambda",
        spec: "≥ 100 (default 1e6)",
        desc: "Parameter kehalusan Adaptive Iteratively Reweighted Penalized Least Squares. Nilai lebih besar menghasilkan baseline yang lebih kaku.",
      },
    ],
  },
  model: {
    title: "Algoritma, Validasi & Fitur",
    subtitle: "Konfigurasi pelatihan model dan skema pencegahan data leakage.",
    items: [
      {
        name: "Algoritma",
        spec: "5 pilihan",
        desc: "Random forest, Extra trees, SVR (RBF), Linear regression (multi-fitur), dan Baseline single peak (kalibrasi 1 puncak).",
      },
      {
        name: "Validasi (strategy)",
        spec: "GroupKFold | LOGO",
        desc: "GroupKFold membagi grup elektroda ke k fold; Leave-One-Group-Out (LOGO) menahan 1 elektroda penuh sebagai uji di tiap iterasi.",
      },
      {
        name: "Jumlah split (n_splits)",
        spec: "2–15",
        desc: "Jumlah fold pada GroupKFold (otomatis diabaikan saat memakai LOGO).",
      },
      {
        name: "Representasi fitur",
        spec: "auto | curve | peak | single_peak",
        desc: "curve memakai seluruh titik arus grid; peak memakai fitur puncak elektrokimia; single_peak hanya memakai peak_current_a.",
      },
      {
        name: "Nested CV",
        spec: "boolean",
        desc: "Mengaktifkan inner cross-validation berbasis grup di dalam tiap fold latih untuk memilih hyperparameter tanpa bocor ke fold uji.",
      },
    ],
  },
  eval: {
    title: "Metrik, SHAP & Kontrol Negatif",
    subtitle: "Ukuran kesalahan prediksi dan verifikasi validitas ilmiah.",
    items: [
      {
        name: "RMSE & MAE",
        spec: "µM (makin kecil makin baik)",
        desc: "Root Mean Squared Error lebih sensitif terhadap outlier; Mean Absolute Error mengukur rata-rata galat absolut.",
      },
      {
        name: "R²",
        spec: "≤ 1.0 (makin dekat 1 makin baik)",
        desc: "Koefisien determinasi yang menunjukkan proporsi varians konsentrasi yang berhasil dijelaskan model.",
      },
      {
        name: "NRMSE",
        spec: "%",
        desc: "RMSE yang dinormalisasi terhadap rentang konsentrasi untuk membandingkan skala error secara relatif.",
      },
      {
        name: "Bootstrap CI 95%",
        spec: "interval kepercayaan",
        desc: "Rentang ketidakpastian metrik dari resampling out-of-fold.",
      },
      {
        name: "Atribusi SHAP",
        spec: "|SHAP| rata-rata",
        desc: "Mengukur kontribusi tiap fitur potensial/puncak pada ruang fitur ter-scale yang sama dengan model.",
      },
      {
        name: "Uji permutasi & p-value",
        spec: "kontrol negatif",
        desc: "Mengacak label konsentrasi berulang kali. Nilai p kecil menandakan performa model nyata, bukan kebetulan atau kebocoran data.",
      },
    ],
  },
};

export function GuideView() {
  const [group, setGroup] = useState<"data" | "signal" | "model" | "eval">("data");
  const active = VAR_GROUPS[group];

  return (
    <div className="space-y-5">
      <div className="wb-stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {WORKFLOW_STEPS.map((item) => (
          <Card key={item.step} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11.5px] font-semibold text-[var(--acc)]">
                LANGKAH {item.step}
              </span>
            </div>
            <h2 className="text-[15px] font-semibold tracking-tight">
              {item.title}
            </h2>
            <p className="text-[12.5px] leading-relaxed text-[var(--mute)]">
              {item.desc}
            </p>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader
          title="Kamus Variabel & Parameter"
          description="Pilih kategori untuk melihat spesifikasi dan peran metodologisnya."
        />

        <SegTabs
          label="Kategori variabel"
          value={group}
          onChange={setGroup}
          options={[
            { value: "data", label: "Data & CSV" },
            { value: "signal", label: "Sinyal" },
            { value: "model", label: "Model & CV" },
            { value: "eval", label: "Metrik & SHAP" },
          ]}
        />

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-semibold">{active.title}</h3>
            <p className="text-[12.5px] text-[var(--mute)]">{active.subtitle}</p>
          </div>
          <Chip tone="mute">{active.items.length} variabel</Chip>
        </div>

        <div className="divide-y divide-[var(--line)] rounded-lg border border-[var(--line)] bg-[var(--bg)]">
          {active.items.map((item) => (
            <div
              key={item.name}
              className="grid gap-1.5 px-3.5 py-3 sm:grid-cols-[220px_1fr] sm:gap-4"
            >
              <div>
                <div className="font-mono text-[13px] font-medium text-[var(--ink)]">
                  {item.name}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[var(--acc)]">
                  {item.spec}
                </div>
              </div>
              <p className="text-[13px] leading-relaxed text-[var(--mute)]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <Note tone="info">
          Prinsip integritas: seluruh transformasi lintas sampel (seperti
          StandardScaler dan tuning hyperparameter) selalu di-fit pada data
          latih di setiap fold. Data sintetis hanya untuk menguji pipeline.
        </Note>
      </Card>
    </div>
  );
}

