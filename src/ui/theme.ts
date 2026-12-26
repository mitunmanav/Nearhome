export const THEME_KEY = "nearhome.theme";
export type Theme = "light" | "dark";

/** The homepage's browser bar, in each theme. Other screens keep their own colours. */
export const HOME_THEME_COLOR: Record<Theme, string> = { light: "#dab7fb", dark: "#221837" };

/** The script asks the same page for a change, so the button, the page and the browser bar agree. */
export const THEME_EVENT = "nearhome:themeset";
export const THEME_CHANGED = "nearhome:themechange";

/** The other theme. Anything unreadable counts as light, then flips to dark. */
export function nextTheme(current: string | null | undefined): Theme {
  return current === "dark" ? "light" : "dark";
}

/** What the switch will do, in the theme it is in now. */
export function themeLabel(theme: Theme): string {
  return `Switch to ${nextTheme(theme)} mode`;
}

/** One homepage browser-bar tag, owned by this app rather than React's page metadata, so nothing is duplicated. */
export function homeThemeMeta(): HTMLMetaElement {
  const found = document.querySelector<HTMLMetaElement>('meta[name="theme-color"][data-nh-home]');
  if (found) return found;
  const meta = document.createElement("meta");
  meta.setAttribute("name", "theme-color");
  meta.setAttribute("data-nh-home", "");
  document.head.appendChild(meta);
  return meta;
}

/** Sets the homepage browser bar to the theme that is really showing. */
export function syncHomeThemeColor(theme: Theme) {
  if (typeof document === "undefined" || window.location.pathname !== "/") return;
  homeThemeMeta().setAttribute("content", HOME_THEME_COLOR[theme]);
}

/** Takes the homepage bar back when another screen, with its own colour, is open. */
export function clearHomeThemeColor() {
  if (typeof document === "undefined") return;
  document.querySelectorAll('meta[name="theme-color"][data-nh-home]').forEach((meta) => meta.remove());
}

/**
 * Runs in <head> before first paint. It reads the stored choice, or follows the phone's setting
 * until a choice is made, and keeps the homepage's browser bar in step. A blocked store still works
 * for this visit, and the phone's setting is used when nothing can be stored.
 */
export const themeScript = `(function(){var k="${THEME_KEY}",m=window.matchMedia?window.matchMedia("(prefers-color-scheme: dark)"):null,c=null;try{var s=localStorage.getItem(k);if(s==="light"||s==="dark")c=s}catch(e){}function apply(){var d=c?c==="dark":!!(m&&m.matches),t=d?"dark":"light";document.documentElement.dataset.theme=t;if(location.pathname==="/"){var g=document.querySelector('meta[name="theme-color"][data-nh-home]');if(!g){g=document.createElement("meta");g.setAttribute("name","theme-color");g.setAttribute("data-nh-home","");document.head.appendChild(g)}g.setAttribute("content",d?"${HOME_THEME_COLOR.dark}":"${HOME_THEME_COLOR.light}")}try{window.dispatchEvent(new CustomEvent("${THEME_CHANGED}",{detail:t}))}catch(e){}}window.addEventListener("${THEME_EVENT}",function(e){var t=e.detail;if(t!=="light"&&t!=="dark")return;c=t;try{localStorage.setItem(k,t)}catch(e){}apply()});if(m){if(m.addEventListener)m.addEventListener("change",function(){if(!c)apply()});else if(m.addListener)m.addListener(function(){if(!c)apply()})}apply()})()`;

/** Runs just after the button is parsed, so its words already match the theme before React wakes. */
export const themeButtonScript = `(function(){var d=document.documentElement.dataset.theme==="dark",l="Switch to "+(d?"light":"dark")+" mode",b=document.querySelectorAll("[data-theme-toggle]");for(var i=0;i<b.length;i++){b[i].title=l;b[i].setAttribute("aria-label",l)}})()`;
