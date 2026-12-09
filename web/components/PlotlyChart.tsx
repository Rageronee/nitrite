"use client";

import type { Config, Data, Layout } from "plotly.js-dist-min";
import { useEffect, useRef } from "react";

interface PlotlyChartProps {
  data: Data[];
  layout?: Partial<Layout>;
  config?: Partial<Config>;
  height?: number;
  theme?: "light" | "dark";
  className?: string;
}

export function PlotlyChart({
  data,
  layout,
  config,
  height = 360,
  theme = "light",
  className = "",
}: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const el = containerRef.current;
    if (!el) return;

    let plotlyInstance: typeof import("plotly.js-dist-min") | null = null;
    let observer: ResizeObserver | null = null;

    const isDark = theme === "dark";
    const cardBg = isDark ? "#121e33" : "#ffffff";
    const gridColor = isDark ? "#21324d" : "#e2eaf4";
    const lineColor = isDark ? "#2d4263" : "#cbd8ea";
    const fontColor = isDark ? "#cbd9ec" : "#334155";
    const legendBg = isDark ? "rgba(18,30,51,0.88)" : "rgba(255,255,255,0.9)";

    import("plotly.js-dist-min").then((Plotly) => {
      if (!active || !containerRef.current) return;
      plotlyInstance = Plotly;

      const mergedLayout: Partial<Layout> = {
        autosize: true,
        height,
        margin: { l: 54, r: 16, t: 32, b: 44 },
        paper_bgcolor: cardBg,
        plot_bgcolor: cardBg,
        font: {
          family: "var(--font-schibsted), system-ui, sans-serif",
          size: 12,
          color: fontColor,
        },
        // Caller layout wins over defaults, but axis/legend styling is always merged
        // (spreading `layout` last would otherwise drop grid/zeroline colours).
        ...layout,
        xaxis: {
          gridcolor: gridColor,
          zerolinecolor: lineColor,
          linecolor: lineColor,
          automargin: true,
          ...(layout?.xaxis ?? {}),
        },
        yaxis: {
          gridcolor: gridColor,
          zerolinecolor: lineColor,
          linecolor: lineColor,
          automargin: true,
          ...(layout?.yaxis ?? {}),
        },
        legend: {
          bgcolor: legendBg,
          bordercolor: lineColor,
          borderwidth: 1,
          font: { size: 11 },
          ...(layout?.legend ?? {}),
        },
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
  }, [data, layout, config, height, theme]);

  return (
    <div
      ref={containerRef}
      style={{ minHeight: `${height}px` }}
      className={`w-full overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--card)] ${className}`}
    />
  );
}
