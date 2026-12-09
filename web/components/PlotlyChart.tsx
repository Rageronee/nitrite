"use client";

import type { Config, Data, Layout } from "plotly.js-dist-min";
import { useEffect, useRef, useState } from "react";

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
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateCompact = () => {
      setCompact(el.clientWidth > 0 && el.clientWidth < 500);
    };
    updateCompact();

    const ro = new ResizeObserver(() => {
      updateCompact();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    const el = containerRef.current;
    if (!el) return;

    let plotlyInstance: typeof import("plotly.js-dist-min") | null = null;
    let observer: ResizeObserver | null = null;
    let rafId: number | null = null;

    const isDark = theme === "dark";
    const cardBg = isDark ? "#121e33" : "#ffffff";
    const gridColor = isDark ? "#21324d" : "#e2eaf4";
    const lineColor = isDark ? "#2d4263" : "#cbd8ea";
    const fontColor = isDark ? "#cbd9ec" : "#334155";
    const legendBg = isDark ? "rgba(18,30,51,0.9)" : "rgba(255,255,255,0.92)";

    const effectiveHeight = compact ? Math.min(height, 280) : height;
    const defaultMargin = compact
      ? { l: 54, r: 12, t: 28, b: 50 }
      : { l: 66, r: 18, t: 24, b: 56 };

    const rawXTitle = layout?.xaxis?.title;
    const mergedXTitle =
      typeof rawXTitle === "string"
        ? { text: rawXTitle, standoff: compact ? 10 : 14 }
        : rawXTitle
          ? { standoff: compact ? 10 : 14, ...rawXTitle }
          : undefined;

    const rawYTitle = layout?.yaxis?.title;
    const mergedYTitle =
      typeof rawYTitle === "string"
        ? { text: rawYTitle, standoff: compact ? 8 : 12 }
        : rawYTitle
          ? { standoff: compact ? 8 : 12, ...rawYTitle }
          : undefined;

    import("plotly.js-dist-min").then((Plotly) => {
      if (!active || !containerRef.current) return;
      plotlyInstance = Plotly;

      const mergedLayout: Partial<Layout> = {
        autosize: true,
        height: effectiveHeight,
        paper_bgcolor: cardBg,
        plot_bgcolor: cardBg,
        font: {
          family: "var(--font-schibsted), system-ui, sans-serif",
          size: compact ? 11 : 12,
          color: fontColor,
        },
        ...layout,
        margin: compact ? defaultMargin : (layout?.margin ?? defaultMargin),
        xaxis: {
          gridcolor: gridColor,
          zerolinecolor: lineColor,
          linecolor: lineColor,
          automargin: true,
          ...(layout?.xaxis ?? {}),
          ...(mergedXTitle ? { title: mergedXTitle } : {}),
        },
        yaxis: {
          gridcolor: gridColor,
          zerolinecolor: lineColor,
          linecolor: lineColor,
          automargin: true,
          ...(layout?.yaxis ?? {}),
          ...(mergedYTitle ? { title: mergedYTitle } : {}),
        },
        legend: {
          bgcolor: legendBg,
          bordercolor: lineColor,
          borderwidth: 1,
          font: { size: compact ? 10 : 11 },
          ...(compact
            ? {
                orientation: "h",
                x: 0,
                xanchor: "left",
                y: 1.14,
                yanchor: "bottom",
              }
            : {}),
          ...(layout?.legend ?? {}),
        },
      };

      const mergedConfig: Partial<Config> = {
        responsive: true,
        displaylogo: false,
        displayModeBar: compact ? false : "hover",
        modeBarButtonsToRemove: [
          "lasso2d",
          "select2d",
          "autoScale2d",
          "toggleSpikelines",
        ],
        ...config,
      };

      try {
        Plotly.react(containerRef.current, data, mergedLayout, mergedConfig);
      } catch {
        // Ignore transient render errors if container is detaching.
      }

      observer = new ResizeObserver(() => {
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          const target = containerRef.current;
          if (
            !active ||
            !target ||
            !plotlyInstance ||
            target.clientWidth === 0 ||
            target.clientHeight === 0
          ) {
            return;
          }
          try {
            plotlyInstance.Plots.resize(target);
          } catch {
            // Ignore resize errors on detached/hidden nodes.
          }
        });
      });
      observer.observe(containerRef.current);
    });

    return () => {
      active = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      observer?.disconnect();
      if (el && plotlyInstance) {
        try {
          plotlyInstance.purge(el);
        } catch {
          // Ignore purge errors on already-removed nodes.
        }
      }
    };
  }, [data, layout, config, height, theme, compact]);

  const minHeight = compact ? Math.min(height, 280) : height;

  return (
    <div
      ref={containerRef}
      style={{ minHeight: `${minHeight}px` }}
      className={`w-full overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--card)] ${className}`}
    />
  );
}
