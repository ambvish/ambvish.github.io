// The date and time in the menu bar, in the visitor's own time zone: "Sun, Dec 13" and "1:48 AM".
export function initClock() {
  const clock = document.querySelector("[data-clock]");
  if (!clock) return;
  const dateEl = clock.querySelector("[data-clock-date]");
  const timeEl = clock.querySelector("[data-clock-time]");
  const date = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
  const tick = () => {
    const now = new Date();
    dateEl.textContent = date.format(now);
    timeEl.textContent = time.format(now);
    dateEl.dateTime = now.toISOString().slice(0, 10);
    timeEl.dateTime = now.toISOString();
  };
  tick();
  clock.hidden = false;
  setInterval(tick, 15_000);
}
