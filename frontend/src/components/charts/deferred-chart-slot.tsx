"use client";

import React, { useEffect, useRef, useState } from "react";

interface DeferredChartSlotProps {
  children: React.ReactNode;
  fallback: React.ReactNode;
  minHeightClass?: string;
}

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

/**
 * En pantallas >= 768px renderiza el gráfico inmediatamente en cuanto los datos están listos.
 * En móvil (< 768px) difiere la carga y el montaje de Recharts hasta que el usuario
 * interactúa o hace scroll y el contenedor entra en el viewport (IntersectionObserver),
 * eliminando long tasks en el hilo principal durante la carga inicial móvil.
 */
export function DeferredChartSlot({
  children,
  fallback,
  minHeightClass = "min-h-64",
}: DeferredChartSlotProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState<boolean>(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);

    // En tablet/desktop (>= 768px) montamos de inmediato
    if (mediaQuery.matches) {
      setShouldRender(true);
      return;
    }

    let hasInteracted = false;
    let isVisible = false;
    let observer: IntersectionObserver | null = null;

    const tryActivate = () => {
      if (hasInteracted && isVisible) {
        setShouldRender(true);
        cleanup();
      }
    };

    const handleInteraction = () => {
      hasInteracted = true;
      tryActivate();
    };

    const handleViewportResize = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setShouldRender(true);
        cleanup();
      }
    };

    const interactionEvents: Array<keyof WindowEventMap> = [
      "scroll",
      "touchstart",
      "pointerdown",
      "wheel",
      "keydown",
    ];

    for (const evt of interactionEvents) {
      window.addEventListener(evt, handleInteraction, {
        passive: true,
        once: true,
      });
    }
    mediaQuery.addEventListener("change", handleViewportResize);

    const target = containerRef.current;
    if (target && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            isVisible = true;
            tryActivate();
          }
        },
        { rootMargin: "160px 0px" }
      );
      observer.observe(target);
    } else {
      isVisible = true;
    }

    function cleanup() {
      for (const evt of interactionEvents) {
        window.removeEventListener(evt, handleInteraction);
      }
      mediaQuery.removeEventListener("change", handleViewportResize);
      observer?.disconnect();
      observer = null;
    }

    return cleanup;
  }, []);

  return (
    <div ref={containerRef} className={minHeightClass}>
      {shouldRender ? children : fallback}
    </div>
  );
}
