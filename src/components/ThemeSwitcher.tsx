export type ShellTheme = "formulary" | "uv";

export const THEMES: ReadonlyArray<{
  id: ShellTheme;
  label: string;
  shortLabel: string;
  popHex: string;
}> = [
  { id: "formulary", label: "Swiss Formulary (Daylight Laboratory)", shortLabel: "Formulary", popHex: "#0D6E5B" },
  { id: "uv", label: "UV Inspection Bench (Optical Darkroom)", shortLabel: "UV Bench", popHex: "#38BDF8" }
];

interface ThemeSwitcherProps {
  theme: ShellTheme;
  onSelectTheme: (next: ShellTheme) => void;
}

export function ThemeSwitcher({ theme, onSelectTheme }: ThemeSwitcherProps) {
  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-full p-1"
      style={{ background: "var(--surface)", border: "1px solid var(--line)" }}
      role="group"
      aria-label="Theme Switcher"
    >
      {THEMES.map((t) => {
        const active = theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelectTheme(t.id)}
            title={t.label}
            aria-pressed={active}
            className="flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-colors"
            style={{
              background: active ? "var(--pop)" : "transparent",
              color: active ? "var(--pop-contrast)" : "var(--ink-muted)",
              fontWeight: active ? 600 : 500
            }}
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                background: active ? "var(--pop-contrast)" : t.popHex
              }}
            />
            <span className="hidden sm:inline">{t.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
