// The current theme's colors, for the parts that are drawn rather than styled
export function palette() {
  const style = getComputedStyle(document.documentElement);
  const color = (name) => style.getPropertyValue(`--${name}`).trim();
  return {
    PAGE: color("page"), PALE: color("pale"), PAPER: color("paper"), INK: color("ink"), QUIET: color("placeholder"),
    STAMP: color("stamp"), DARK: color("dark-car"), SMOKE: color("smoke"),
  };
}
