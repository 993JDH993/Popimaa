import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";
interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  switchable: boolean;
}
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({
  children,
  defaultTheme = "light",
  switchable = true,
}: {
  children: React.ReactNode;
  defaultTheme?: Theme;
  switchable?: boolean;
}) {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined" || !switchable) return defaultTheme;
    try {
      const saved = window.localStorage.getItem("pop-school-theme");
      return saved === "dark" || saved === "light" ? saved : defaultTheme;
    } catch {
      return defaultTheme;
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
    if (switchable) {
      try {
        window.localStorage.setItem("pop-school-theme", theme);
      } catch {
        // Keep the selected theme for this page even if browser storage is blocked.
      }
    }
  }, [theme, switchable]);

  const toggleTheme = () => setTheme(current => current === "light" ? "dark" : "light");
  return <ThemeContext.Provider value={{ theme, toggleTheme, switchable }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}
