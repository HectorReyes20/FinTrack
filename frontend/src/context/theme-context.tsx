"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  CategoryVisualMeta,
  DateRangePreset,
  UserPreferences,
} from "@/types/api";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "fintrack_theme_v1";
const PREFS_STORAGE_KEY = "fintrack_prefs_v1";

const DEFAULT_PREFERENCES: UserPreferences = {
  displayName: "",
  defaultPeriod: "30d",
  compactTables: false,
  categoryMeta: {},
};

const CATEGORY_PALETTE = [
  "#0d9488",
  "#0284c7",
  "#4f46e5",
  "#d97706",
  "#e11d48",
  "#059669",
  "#7c3aed",
  "#db2777",
];

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  preferences: UserPreferences;
  updatePreferences: (partial: Partial<UserPreferences>) => void;
  setCategoryVisualMeta: (categoryId: number, meta: CategoryVisualMeta) => void;
  getCategoryVisualMeta: (
    categoryId: number,
    categoryName: string
  ) => CategoryVisualMeta;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function inferCategoryType(name: string): "income" | "expense" | "both" {
  const lower = name.toLowerCase();
  const incomeKeywords = [
    "salario",
    "sueldo",
    "nómina",
    "nomina",
    "ingreso",
    "venta",
    "freelance",
    "bono",
    "dividendo",
    "reembolso",
    "honorario",
    "interés",
    "alquiler cobrado",
  ];
  if (incomeKeywords.some((kw) => lower.includes(kw))) {
    return "income";
  }
  return "expense";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("dark");
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
      const initialTheme: ThemeMode =
        savedTheme === "light" || savedTheme === "dark" ? savedTheme : "dark";
      setThemeState(initialTheme);
      document.documentElement.setAttribute("data-theme", initialTheme);
      document.documentElement.classList.toggle("dark", initialTheme === "dark");

      const savedPrefs = localStorage.getItem(PREFS_STORAGE_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as Partial<UserPreferences>;
        setPreferences((prev) => ({
          ...prev,
          ...parsed,
          categoryMeta: parsed.categoryMeta || {},
        }));
      }
    } catch {
      // Fallback silencioso si el almacenamiento está restringido
    }
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    document.documentElement.setAttribute("data-theme", mode);
    document.documentElement.classList.toggle("dark", mode === "dark");
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignorar errores de cuota
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignorar
      }
      return next;
    });
  }, []);

  const updatePreferences = useCallback((partial: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignorar
      }
      return next;
    });
  }, []);

  const setCategoryVisualMeta = useCallback(
    (categoryId: number, meta: CategoryVisualMeta) => {
      setPreferences((prev) => {
        const next: UserPreferences = {
          ...prev,
          categoryMeta: {
            ...prev.categoryMeta,
            [categoryId]: meta,
          },
        };
        try {
          localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignorar
        }
        return next;
      });
    },
    []
  );

  const getCategoryVisualMeta = useCallback(
    (categoryId: number, categoryName: string): CategoryVisualMeta => {
      const existing = preferences.categoryMeta[categoryId];
      if (existing) return existing;
      const color = CATEGORY_PALETTE[categoryId % CATEGORY_PALETTE.length];
      return {
        color,
        intendedType: inferCategoryType(categoryName),
      };
    },
    [preferences.categoryMeta]
  );

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      preferences,
      updatePreferences,
      setCategoryVisualMeta,
      getCategoryVisualMeta,
    }),
    [
      theme,
      setTheme,
      toggleTheme,
      preferences,
      updatePreferences,
      setCategoryVisualMeta,
      getCategoryVisualMeta,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme debe utilizarse dentro de un ThemeProvider");
  }
  return ctx;
}

export function useDefaultPeriod(): DateRangePreset {
  const { preferences } = useTheme();
  return preferences.defaultPeriod || "30d";
}
