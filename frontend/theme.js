(() => {
  const THEME_KEY = "gritBoxingTheme";
  const root = document.documentElement;
  const savedTheme = localStorage.getItem(THEME_KEY);
  const prefersDark = window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initialTheme =
    savedTheme === "light" || savedTheme === "dark"
      ? savedTheme
      : prefersDark
        ? "dark"
        : "light";

  function applyTheme(theme) {
    const isDark = theme === "dark";
    root.dataset.theme = theme;

    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.content = isDark ? "#211317" : "#39151c";
    }

    document.querySelectorAll("[data-theme-toggle]").forEach(button => {
      button.setAttribute("aria-label", `Ganti ke tema ${isDark ? "terang" : "gelap"}`);
      button.setAttribute("aria-pressed", String(isDark));
      button.querySelector("[data-theme-icon]").textContent = isDark ? "☀" : "☾";
      button.querySelector("[data-theme-label]").textContent = isDark
        ? "Terang"
        : "Gelap";
    });
  }

  applyTheme(initialTheme);

  function connectThemeToggles() {
    document.querySelectorAll("[data-theme-toggle]").forEach(button => {
      button.addEventListener("click", () => {
        const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
        localStorage.setItem(THEME_KEY, nextTheme);
        applyTheme(nextTheme);
      });
    });

    applyTheme(root.dataset.theme);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", connectThemeToggles, {
      once: true
    });
  } else {
    connectThemeToggles();
  }
})();
