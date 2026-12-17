// Exile Lens: the New Year theme (assets/theme.css, html.el-new-year) shows
// from 1 December to 14 January unless it is turned off in Settings > General.

export function isNewYearSeason(date: Date): boolean {
  return (
    date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 14)
  );
}

let enabled = false;
let timer: ReturnType<typeof setInterval> | undefined;

export function applyNewYearTheme(on: boolean) {
  enabled = on;
  document.documentElement.classList.toggle(
    "el-new-year",
    enabled && isNewYearSeason(new Date()),
  );
  // the season can start or end while the app runs
  timer ??= setInterval(
    () => {
      applyNewYearTheme(enabled);
    },
    60 * 60 * 1000,
  );
}
