"use client";

import React from "react";

interface FinTrackLogoProps {
  size?: number;
  className?: string;
}

export function FinTrackLogo({ size = 28, className }: FinTrackLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="FinTrack"
      className={className}
    >
      <path d="M14 88H86" />
      <path d="M28 44V54M28 72V80" />
      <rect x="22" y="54" width="12" height="18" rx="1.5" />
      <path d="M50 30V40M50 60V68" />
      <rect x="44" y="40" width="12" height="20" rx="1.5" />
      <path d="M72 16V26M72 48V58" stroke="#14B8A6" />
      <rect
        className="accent"
        x="66"
        y="26"
        width="12"
        height="22"
        rx="1.5"
        stroke="#14B8A6"
        fill="#14B8A6"
        fillOpacity="0.24"
      />
    </svg>
  );
}
