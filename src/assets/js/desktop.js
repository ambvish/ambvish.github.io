// The desktop. Apps open from the desktop icons, the dock or the menu bar.
//
// Wide screens (900px and up): each app is a window. Drag it by its title bar; the red button
// closes it, yellow minimizes it to the dock, green zooms it to fill the desk. The dock shows a
// dot under every app that's running, and the menu bar highlights the app in front.
// Phones: an app opens full screen over the home screen; the red button closes it.
//
// Also on wide screens: the desktop icons can be dragged anywhere, and a right-click (or a
// two-finger click) on the desktop opens a small menu: open About, Projects or Resume, put the
// icons back in their column ("Clean Up Icons"), or close every window.
//
// Inside Projects and Research a click on an item shows its write-up in the same window, with
// a Back button. Blog keeps its list beside the open post (list first, then the post, when the
// window is narrow). Without JavaScript none of this runs: every link is a real page.

const WIDE = window.matchMedia("(min-width: 900px)");
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)");
const INTERACTIVE = "a, button, input, select, textarea, summary, label";

// Width and height each app opens at (smaller if the screen is).
const SIZES = {
  about: [580, 600],
  projects: [720, 500],
  research: [680, 420],
  resume: [640, 620],
  mail: [560, 480],
  blog: [680, 520],
  letters: [640, 600],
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
  setUpIcons();
  setUpDesktopMenu();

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

  // ---------- Desktop icons you can drag ----------

  function setUpIcons() {
    const list = desk.querySelector(".icons__list");
    if (!list) return;
    let suppressClick = false;

    for (const icon of list.querySelectorAll(".appicon")) {
      icon.draggable = false;
      icon.addEventListener("dragstart", (event) => event.preventDefault());
      icon.addEventListener("pointerdown", (event) => {
        if (!WIDE.matches || event.button !== 0) return;
        const item = icon.closest("li");
        const startX = event.clientX;
        const startY = event.clientY;
        let dragging = false;
        let startLeft = 0;
        let startTop = 0;
        // Follow the pointer even when a quick flick leaves the icon before the drag begins.
        icon.setPointerCapture(event.pointerId);

        const move = (moveEvent) => {
          const dx = moveEvent.clientX - startX;
          const dy = moveEvent.clientY - startY;
          if (!dragging) {
            if (Math.hypot(dx, dy) < 5) return;
            dragging = true;
            freeIcons(list);
            startLeft = item.offsetLeft;
            startTop = item.offsetTop;
            item.classList.add("is-dragging");
          }
          // Keep the whole icon on the desk, above the dock.
          const listBox = list.getBoundingClientRect();
          const deskBox = desk.getBoundingClientRect();
          const left = clamp(startLeft + dx, deskBox.left - listBox.left, deskBox.right - listBox.left - item.offsetWidth);
          const top = clamp(startTop + dy, deskBox.top - listBox.top, deskBox.bottom - listBox.top - item.offsetHeight - 90);
          item.style.left = `${left}px`;
          item.style.top = `${top}px`;
        };
        const stop = () => {
          icon.removeEventListener("pointermove", move);
          icon.removeEventListener("pointerup", stop);
          icon.removeEventListener("pointercancel", stop);
          if (dragging) {
            item.classList.remove("is-dragging");
            suppressClick = true;
            setTimeout(() => { suppressClick = false; }, 0);
          }
        };
        icon.addEventListener("pointermove", move);
        icon.addEventListener("pointerup", stop);
        icon.addEventListener("pointercancel", stop);
      });
    }

    // A drag ends with a click on the icon; that click shouldn't open the app.
    list.addEventListener("click", (event) => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);

    WIDE.addEventListener("change", () => { if (!WIDE.matches) cleanUpIcons(false); });
  }

  // From the column to free positions: every icon keeps exactly where it is now.
  function freeIcons(list) {
    if (list.classList.contains("is-free")) return;
    const origin = list.getBoundingClientRect();
    const spots = [...list.children].map((item) => {
      const box = item.getBoundingClientRect();
      return [item, box.left - origin.left, box.top - origin.top];
    });
    // Keep the column's box where it was, so the icons' positions stay measured from the same corner.
    list.style.width = `${origin.width}px`;
    list.classList.add("is-free");
    for (const [item, left, top] of spots) {
      item.style.left = `${left}px`;
      item.style.top = `${top}px`;
    }
  }

  // Back to the column, gliding there unless the visitor prefers less motion.
  function cleanUpIcons(animate = true) {
    const list = desk.querySelector(".icons__list.is-free");
    if (!list) return;
    const items = [...list.children];
    const before = items.map((item) => item.getBoundingClientRect());
    list.classList.remove("is-free");
    list.style.removeProperty("width");
    for (const item of items) item.style.removeProperty("left"), item.style.removeProperty("top");
    if (!animate || REDUCED.matches) return;
    items.forEach((item, index) => {
      const after = item.getBoundingClientRect();
      const dx = before[index].left - after.left;
      const dy = before[index].top - after.top;
      if (!dx && !dy) return;
      item.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    });
  }

  // ---------- Right-click menu on the desktop ----------

  function setUpDesktopMenu() {
    const items = [
      { label: "Open About", run: () => openApp("about") },
      { label: "Open Projects", run: () => openApp("projects") },
      { label: "Open Resume", run: () => openApp("resume") },
      null,
      { label: "Clean Up Icons", run: () => cleanUpIcons() },
      { label: "Close All Windows", run: closeAll },
    ];
    const menu = document.createElement("div");
    menu.className = "ctxmenu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Desktop");
    menu.hidden = true;
    for (const entry of items) {
      if (!entry) {
        const line = document.createElement("div");
        line.className = "ctxmenu__sep";
        line.setAttribute("role", "separator");
        menu.append(line);
        continue;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ctxmenu__item";
      button.setAttribute("role", "menuitem");
      button.tabIndex = -1;
      button.textContent = entry.label;
      button.addEventListener("click", () => {
        hide(false);
        entry.run();
      });
      menu.append(button);
    }
    document.body.append(menu);
    const buttons = [...menu.querySelectorAll(".ctxmenu__item")];
    let returnFocus = null;

    desk.addEventListener("contextmenu", (event) => {
      if (!WIDE.matches || event.target.closest("[data-window]")) return;
      event.preventDefault();
      show(event.clientX, event.clientY);
    });

    function show(x, y) {
      returnFocus = menu.hidden ? document.activeElement : returnFocus;
      menu.hidden = false;
      const left = clamp(x, 4, window.innerWidth - menu.offsetWidth - 4);
      const top = clamp(y, 4, window.innerHeight - menu.offsetHeight - 4);
      menu.style.left = `${left}px`;
      menu.style.top = `${top}px`;
      buttons[0].focus({ preventScroll: true });
    }

    function hide(restoreFocus = true) {
      if (menu.hidden) return;
      menu.hidden = true;
      if (restoreFocus) returnFocus?.focus?.({ preventScroll: true });
      returnFocus = null;
    }

    menu.addEventListener("keydown", (event) => {
      const index = buttons.indexOf(document.activeElement);
      const go = (next) => {
        event.preventDefault();
        buttons[(next + buttons.length) % buttons.length].focus();
      };
      if (event.key === "ArrowDown") go(index + 1);
      else if (event.key === "ArrowUp") go(index - 1);
      else if (event.key === "Home") go(0);
      else if (event.key === "End") go(buttons.length - 1);
      else if (event.key === "Escape") {
        event.preventDefault();
        hide();
      } else if (event.key === "Tab") {
        event.preventDefault();
        hide();
      }
    });
    menu.addEventListener("contextmenu", (event) => event.preventDefault());
    document.addEventListener("pointerdown", (event) => { if (!menu.contains(event.target)) hide(false); }, true);
    window.addEventListener("blur", () => hide(false));
    window.addEventListener("resize", () => hide(false));
    WIDE.addEventListener("change", () => hide(false));
  }

  function closeAll() {
    for (const win of windows.values()) {
      if (win.classList.contains("is-open") || win.classList.contains("is-minimized")) closeApp(win);
    }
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

  // Blog shows its first post beside the list until another is picked.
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
