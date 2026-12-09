"use client";

import type { Config, Data, Layout } from "plotly.js-dist-min";
import { useEffect, useRef } from "react";

interface PlotlyChartProps {
  data: Data[];
  layout?: Partial<Layout>;
  config?: Partial<Config>;
  height?: number;
  className?: string;
}

export function PlotlyChart({
  data,
  layout,
  config,
  height = 380,
  className = "",
}: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const el = containerRef.current;
    if (!el) return;

    let plotlyInstance: typeof import("plotly.js-dist-min") | null = null;
    let observer: ResizeObserver | null = null;

    import("plotly.js-dist-min").then((Plotly) => {
      if (!active || !containerRef.current) return;
      plotlyInstance = Plotly;

      const mergedLayout: Partial<Layout> = {
        autosize: true,
        height,
        margin: { l: 58, r: 20, t: 36, b: 48 },
        paper_bgcolor: "#ffffff",
        plot_bgcolor: "#ffffff",
        font: {
          family: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
          size: 12,
          color: "#334155",
        },
        xaxis: {
          gridcolor: "#e2e8f0",
          zerolinecolor: "#cbd5e1",
          linecolor: "#cbd5e1",
          ...(layout?.xaxis ?? {}),
        },
        yaxis: {
          gridcolor: "#e2e8f0",
          zerolinecolor: "#cbd5e1",
          linecolor: "#cbd5e1",
          ...(layout?.yaxis ?? {}),
        },
        legend: {
          bgcolor: "rgba(255,255,255,0.85)",
          bordercolor: "#e2e8f0",
          borderwidth: 1,
          font: { size: 11 },
          ...(layout?.legend ?? {}),
        },
        ...layout,
      };

      const mergedConfig: Partial<Config> = {
        responsive: true,
        displaylogo: false,
        modeBarButtonsToRemove: ["lasso2d", "select2d"],
        ...config,
      };

      Plotly.react(containerRef.current, data, mergedLayout, mergedConfig);

      observer = new ResizeObserver(() => {
        if (containerRef.current && plotlyInstance) {
          plotlyInstance.Plots.resize(containerRef.current);
        }
      });
      observer.observe(containerRef.current);
    });

    return () => {
      active = false;
      observer?.disconnect();
      if (el && plotlyInstance) {
        plotlyInstance.purge(el);
      }
    };
  }, [data, layout, config, height]);

  return (
    <div
      ref={containerRef}
      style={{ minHeight: `${height}px` }}
      className={`w-full overflow-hidden rounded border border-slate-200 bg-white ${className}`}
    />
  );
}

