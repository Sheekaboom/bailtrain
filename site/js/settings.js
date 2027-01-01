// The gear in the corner: color themes, plus the way to the original site.
// Runs in the <head> so the saved theme is on before anything is drawn.
// Each theme's colors are in css/site.css.
(() => {
  const themes = [
    { id: "blue", name: "Blue line", page: "#8FB3C5", ticket: "#D7E8F9" },
    { id: "night", name: "Night train", page: "#121C26", ticket: "#2A4054" },
    { id: "pink", name: "Pink line", page: "#FFB3CE", ticket: "#FFDCE8" },
    { id: "yellow", name: "Yellow line", page: "#FFD23F", ticket: "#FFEB9C" },
  ];
  const root = document.documentElement;
  const classic = location.pathname.startsWith("/classic/");
  const here = location.pathname.replace(/^\/classic/, "");

  let saved;
  try { saved = localStorage.getItem("theme"); } catch {}
  let current = themes.find(({ id }) => id === saved) ?? themes[0];

  function apply() {
    if (classic) return; // the original only comes in the original color
    root.dataset.theme = current.id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", current.page);
  }
  apply();

  document.addEventListener("DOMContentLoaded", () => {
    const menu = document.createElement("details");
    menu.className = "settings";
    menu.innerHTML = `
      <summary aria-label="Settings" title="Settings">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M10.2 3h3.6l.5 2.6 1.9 1.1 2.5-.9 1.8 3.1-2 1.7v2.2l2 1.7-1.8 3.1-2.5-.9-1.9 1.1-.5 2.6h-3.6l-.5-2.6-1.9-1.1-2.5.9-1.8-3.1 2-1.7v-2.2l-2-1.7 1.8-3.1 2.5.9 1.9-1.1Z"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="2"/></svg>
      </summary>
      <div role="group" aria-label="Theme"><p aria-hidden="true">Theme</p></div>`;
    const list = menu.querySelector("div");

    for (const theme of themes) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = theme.name;
      button.style.setProperty("--swatch", `linear-gradient(135deg, ${theme.page} 50%, ${theme.ticket} 50%)`);
      button.setAttribute("aria-pressed", String(!classic && theme === current));
      button.addEventListener("click", () => {
        current = theme;
        try { localStorage.setItem("theme", theme.id); } catch {}
        if (classic) { location.href = here + location.search; return; }
        apply();
        for (const other of list.querySelectorAll("button")) other.setAttribute("aria-pressed", String(other === button));
        dispatchEvent(new Event("themechange"));
      });
      list.append(button);
    }

    // Keeps the ticket's details when moving between the two sites
    const original = document.createElement("a");
    original.textContent = "Original 2021";
    original.href = `/classic${here}${location.search}`;
    original.style.setProperty("--swatch", "#8FB3C5");
    if (classic) original.setAttribute("aria-current", "page");
    list.append(original);
    document.body.prepend(menu);

    document.addEventListener("click", (event) => { if (!menu.contains(event.target)) menu.open = false; });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !menu.open) return;
      menu.open = false;
      menu.querySelector("summary").focus();
    });
  });
})();
