export type ShellTheme = "formulary" | "uv";

interface ThemeSwitcherProps {
  theme: ShellTheme;
  onSelectTheme: (next: ShellTheme) => void;
}

export function ThemeSwitcher({ theme, onSelectTheme }: ThemeSwitcherProps) {
  const nextTheme: ShellTheme = theme === "formulary" ? "uv" : "formulary";
  return (
    <button
      type="button"
      onClick={() => onSelectTheme(nextTheme)}
      aria-label={theme === "formulary" ? "Switch to Dark bench theme" : "Switch to Light view theme"}
      className="nc-ui-shift cursor-pointer t-sm font-medium hover:underline whitespace-nowrap"
      style={{ color: "var(--ink-muted)" }}
    >
      {theme === "formulary" ? "Dark bench" : "Light view"}
    </button>
  );
}
