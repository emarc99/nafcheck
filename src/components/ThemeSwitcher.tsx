export type ShellTheme = "monograph" | "obsidian" | "botanical";

export const THEMES: ReadonlyArray<{
  id: ShellTheme;
  label: string;
  shortLabel: string;
  popHex: string;
}> = [
  { id: "monograph", label: "Daylight Monograph (Archival Apothecary)", shortLabel: "Monograph", popHex: "#1D4ED8" },
  { id: "obsidian", label: "Obsidian (Darkroom Precision)", shortLabel: "Obsidian", popHex: "#FF5A36" },
  { id: "botanical", label: "Botanical (Clinical Slate)", shortLabel: "Botanical", popHex: "#059669" }
];

interface ThemeSwitcherProps {
  theme: ShellTheme;
  onSelectTheme: (next: ShellTheme) => void;
}

export function ThemeSwitcher({ theme, onSelectTheme }: ThemeSwitcherProps) {
  return (
    <div
      className="inline-flex items-center rounded-full p-1 gap-0.5"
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
            className="flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors"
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
