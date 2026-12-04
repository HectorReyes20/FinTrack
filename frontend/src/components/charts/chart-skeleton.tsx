"use client";

import React from "react";

export function DonutChartSkeleton() {
  return (
    <div
      className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center h-56 animate-pulse"
      aria-hidden="true"
    >
      <div className="md:col-span-5 flex items-center justify-center">
        <div
          className="size-40 rounded-full border-[22px]"
          style={{ borderColor: "var(--bg-elevated)" }}
        />
      </div>
      <div className="md:col-span-7 flex flex-col gap-3.5">
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <div
                className="h-3 w-24 rounded-md"
                style={{ backgroundColor: "var(--bg-elevated)" }}
              />
              <div
                className="h-3 w-16 rounded-md"
                style={{ backgroundColor: "var(--bg-elevated)" }}
              />
            </div>
            <div
              className="h-1.5 w-full rounded-full"
              style={{ backgroundColor: "var(--bg-elevated)" }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function BarChartSkeleton() {
  return (
    <div className="w-full animate-pulse" aria-hidden="true">
      <div className="mb-4 flex justify-end gap-4">
        <div
          className="h-3 w-20 rounded-md"
          style={{ backgroundColor: "var(--bg-elevated)" }}
        />
        <div
          className="h-3 w-20 rounded-md"
          style={{ backgroundColor: "var(--bg-elevated)" }}
        />
      </div>
      <div
        className="h-64 w-full rounded-xl flex items-end justify-around gap-3 px-6 pb-4 pt-8"
        style={{ backgroundColor: "var(--bg-elevated)" }}
      >
        {[55, 80, 40, 92, 65, 48, 72].map((height, idx) => (
          <div
            key={idx}
            className="w-8 rounded-t-md opacity-60"
            style={{
              height: `${height}%`,
              backgroundColor: "var(--border-strong)",
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function LineChartSkeleton() {
  return (
    <div className="w-full animate-pulse" aria-hidden="true">
      <div className="mb-4 flex justify-between gap-4">
        <div
          className="h-3 w-36 rounded-md"
          style={{ backgroundColor: "var(--bg-elevated)" }}
        />
        <div
          className="h-3 w-24 rounded-md"
          style={{ backgroundColor: "var(--bg-elevated)" }}
        />
      </div>
      <div
        className="h-64 w-full rounded-xl p-6 flex flex-col justify-between"
        style={{ backgroundColor: "var(--bg-elevated)" }}
      >
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="h-px w-full opacity-50"
            style={{ backgroundColor: "var(--border-strong)" }}
          />
        ))}
      </div>
    </div>
  );
}
