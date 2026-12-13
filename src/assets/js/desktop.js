// The desktop. Apps open from the desktop icons, the dock or the menu bar.
//
// Wide screens (900px and up): each app is a window. Drag it by its title bar; the red button
// closes it, yellow minimizes it to the dock, green zooms it to fill the desk. The dock shows a
// dot under every app that's running, and the menu bar highlights the app in front.
// Phones: an app opens full screen over the home screen; the red button closes it.
//
// Inside Projects and Research a click on an item shows its write-up in the same window, with
// a Back button. Experience and Blog keep their list beside the open item (list first, then the
// item, when the window is narrow). Without JavaScript none of this runs: every link is a real page.

const WIDE = window.matchMedia("(min-width: 900px)");
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)");
const INTERACTIVE = "a, button, input, select, textarea, summary, label";

// Width and height each app opens at (smaller if the screen is).
const SIZES = {
  about: [660, 640],
  experience: [940, 620],
  projects: [760, 520],
  research: [720, 500],
  resume: [760, 660],
  letters: [680, 620],
  blog: [900, 600],
  mail: [600, 470],
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

export function initDesktop() {
  const desk = document.querySelector("[data-desktop]");
  if (!desk) return null;
  const dock = document.querySelector("[data-dock]");
  const windows = new Map([...desk.querySelectorAll("[data-window]")].map((win) => [win.id, win]));
  let zTop = 10;
  let placedCount = 0;

  if (dock) dock.hidden = false;
  for (const win of windows.values()) setUp(win);
  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKeydown);
  WIDE.addEventListener("change", sync);

  // A link such as /#projects (the Back link on a write-up page) opens that app.
  const fromHash = decodeURIComponent(location.hash.slice(1));
  if (windows.has(fromHash)) {
    openApp(fromHash);
    history.replaceState(null, "", location.pathname + location.search);
  }
  sync();

  return { open: openApp, openArticle, has: (id) => windows.has(id) };

  // ---------- Windows ----------

  function setUp(win) {
    for (const button of win.querySelectorAll("[data-action]")) {
      button.disabled = false;
      button.addEventListener("click", () => {
        const action = button.dataset.action;
        if (action === "close") closeApp(win);
        if (action === "minimize") minimizeApp(win);
        if (action === "zoom") toggleZoom(win, button);
      });
    }
    win.addEventListener("pointerdown", () => bringToFront(win));
    win.addEventListener("focusin", () => bringToFront(win));
    const handle = win.querySelector("[data-drag-handle]");
    if (handle) enableDrag(win, handle);
    // The window's contents can be scrolled from the keyboard.
    const body = win.querySelector(".win__body");
    if (body && !body.querySelector("[data-nav]")) body.tabIndex = 0;
  }

  function openApp(id) {
    const win = windows.get(id);
    if (!win) return false;
    const wasOpen = win.classList.contains("is-open");
    win.classList.remove("is-minimized");
    win.classList.add("is-open");
    if (WIDE.matches && !("placed" in win.dataset)) place(win);
    if (!wasOpen && !REDUCED.matches) {
      win.classList.remove("is-opening");
      void win.offsetWidth;
      win.classList.add("is-opening");
      win.addEventListener("animationend", () => win.classList.remove("is-opening"), { once: true });
    }
    fillSplit(win);
    bringToFront(win, true);
    win.focus({ preventScroll: true });
    sync();
    return true;
  }

  function closeApp(win) {
    win.classList.remove("is-open", "is-minimized", "is-zoomed", "is-active");
    win.querySelector('[data-action="zoom"]')?.setAttribute("aria-pressed", "false");
    for (const nav of win.querySelectorAll(".nav--finder")) showList(nav, false);
    sync();
    focusFront() || focusLauncher(win.id);
  }

  function minimizeApp(win) {
    if (!WIDE.matches) return closeApp(win);
    win.classList.remove("is-open", "is-active");
    win.classList.add("is-minimized");
    sync();
    focusFront() || focusLauncher(win.id);
  }

  function toggleZoom(win, button) {
    if (!WIDE.matches) return;
    const on = win.classList.toggle("is-zoomed");
    button.setAttribute("aria-pressed", String(on));
  }

  // First open on a wide screen: centred in the free space (left of the icons, above the dock),
  // each further window a little lower and to the right.
  function place(win) {
    const [w, h] = SIZES[win.id] || [700, 560];
    const area = freeArea();
    const width = Math.min(w, area.width - 24);
    const height = Math.min(h, area.height - 16);
    const step = (placedCount++ % 5) * 28;
    const left = clamp(area.left + (area.width - width) / 2 - 56 + step, 8, area.left + area.width - width);
    const top = clamp(area.top + (area.height - height) / 3 + step, 8, area.top + area.height - height);
    Object.assign(win.style, { width: `${width}px`, height: `${height}px`, left: `${left}px`, top: `${top}px` });
    win.dataset.placed = "";
  }

  function freeArea() {
    const icons = desk.querySelector(".icons");
    const right = icons ? icons.offsetLeft : desk.clientWidth;
    const dockTop = dock && !dock.hidden ? dock.getBoundingClientRect().top - desk.getBoundingClientRect().top : desk.clientHeight;
    return { left: 0, top: 0, width: Math.max(320, right - 8), height: Math.max(240, dockTop - 10) };
  }

  function bringToFront(win, force = false) {
    if (!win.classList.contains("is-open")) return;
    const current = desk.querySelector("[data-window].is-active");
    if (current === win && !force) return;
    if (current !== win) current?.classList.remove("is-active");
    win.classList.add("is-active");
    zTop += 1;
    win.style.zIndex = String(zTop);
    sync();
  }

  function frontmost() {
    return [...windows.values()]
      .filter((win) => win.classList.contains("is-open"))
      .sort((a, b) => (Number(b.style.zIndex) || 0) - (Number(a.style.zIndex) || 0))[0];
  }

  function focusFront() {
    const next = frontmost();
    if (!next) return false;
    bringToFront(next, true);
    next.focus({ preventScroll: true });
    return true;
  }

  // Hand focus back to the icon that opens this app (the dock on wide screens, the home screen on phones).
  function focusLauncher(id) {
    const selector = WIDE.matches ? `[data-dock-item="${id}"]` : `.icons [data-open-app="${id}"]`;
    document.querySelector(selector)?.focus({ preventScroll: true });
  }

  // Dock dots, the highlighted menu item, and the phone's "an app is open" state.
  function sync() {
    const front = frontmost();
    for (const [id, win] of windows) {
      const running = win.classList.contains("is-open") || win.classList.contains("is-minimized");
      document.querySelector(`[data-dock-item="${id}"]`)?.classList.toggle("is-running", running);
      const menu = document.querySelector(`[data-menu="${id}"]`);
      if (menu) {
        if (win === front) menu.setAttribute("aria-current", "true");
        else menu.removeAttribute("aria-current");
      }
    }
    document.documentElement.classList.toggle("app-open", !WIDE.matches && Boolean(front));
  }

  function enableDrag(win, handle) {
    handle.addEventListener("pointerdown", (event) => {
      if (!WIDE.matches || event.button !== 0 || win.classList.contains("is-zoomed")) return;
      if (event.target.closest(INTERACTIVE)) return;
      const startX = event.clientX;
      const startY = event.clientY;
      const startLeft = win.offsetLeft;
      const startTop = win.offsetTop;
      handle.setPointerCapture(event.pointerId);
      event.preventDefault();
      win.classList.add("is-dragging");

      const move = (moveEvent) => {
        // Keep the title bar on the desk.
        const left = clamp(startLeft + moveEvent.clientX - startX, 100 - win.offsetWidth, desk.clientWidth - 100);
        const top = clamp(startTop + moveEvent.clientY - startY, 0, desk.clientHeight - 44);
        win.style.left = `${left}px`;
        win.style.top = `${top}px`;
      };
      const stop = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", stop);
        handle.removeEventListener("pointercancel", stop);
        win.classList.remove("is-dragging");
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", stop);
      handle.addEventListener("pointercancel", stop);
    });
  }

  // ---------- Inside an app: list and write-up ----------

  // Opens a write-up (a <template id="article-…">) inside its app's window.
  function openArticle(key) {
    const template = document.getElementById(`article-${key}`);
    const win = template && windows.get(template.dataset.app);
    if (!win) return false;
    openApp(win.id);
    showArticle(win.querySelector("[data-nav]"), key, true);
    return true;
  }

  function showArticle(nav, key, moveFocus) {
    const template = document.getElementById(`article-${key}`);
    if (!nav || !template) return;
    const content = nav.querySelector("[data-nav-content]");
    content.replaceChildren(template.content.cloneNode(true));
    nav.dataset.current = key;
    nav.classList.add("is-detail");
    const crumb = nav.querySelector("[data-nav-crumb]");
    if (crumb) crumb.textContent = template.dataset.crumb;
    for (const link of nav.querySelectorAll(".nav__list [data-open-article]")) {
      if (link.dataset.openArticle === key) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    for (const scroller of [nav.querySelector(".nav__detail"), nav.closest(".win__body")]) if (scroller) scroller.scrollTop = 0;
    if (moveFocus) content.focus({ preventScroll: true });
  }

  function showList(nav, moveFocus = true) {
    nav.classList.remove("is-detail");
    const crumb = nav.querySelector("[data-nav-crumb]");
    if (crumb) crumb.textContent = "";
    if (moveFocus) {
      const current = nav.querySelector(`.nav__list [data-open-article="${nav.dataset.current}"]`);
      current?.focus({ preventScroll: false });
    }
  }

  // Experience and Blog show their first item beside the list until another is picked.
  function fillSplit(win) {
    const nav = win.querySelector(".nav--split");
    if (!nav || nav.dataset.current) return;
    const first = nav.querySelector(".nav__list [data-open-article]");
    if (first) {
      showArticle(nav, first.dataset.openArticle, false);
      nav.classList.remove("is-detail");
      // In a narrow window only the list shows, so nothing in it should look selected yet.
      if (!nav.querySelector(".nav__detail").offsetParent) first.removeAttribute("aria-current");
    }
  }

  // ---------- Clicks and keys ----------

  function onClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const opener = event.target.closest("[data-open-app]");
    if (opener && windows.has(opener.dataset.openApp)) {
      event.preventDefault();
      openApp(opener.dataset.openApp);
      return;
    }

    const back = event.target.closest("[data-nav-back]");
    if (back) {
      event.preventDefault();
      showList(back.closest("[data-nav]"));
      return;
    }

    const link = event.target.closest("[data-open-article]");
    if (link && document.getElementById(`article-${link.dataset.openArticle}`)) {
      event.preventDefault();
      openArticle(link.dataset.openArticle);
    }
  }

  // Esc closes the window you're in (a search box with text in it clears first).
  function onKeydown(event) {
    if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
    if (event.target.matches?.("input") && event.target.value) return;
    const win = document.activeElement?.closest?.("[data-window].is-open") || frontmost();
    if (!win) return;
    event.preventDefault();
    closeApp(win);
  }
}
