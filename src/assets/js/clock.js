// The date and time in the menu bar, in the visitor's own time zone.
// Dates are numeric month/day/year everywhere on the site: "Sat 12/12/2026" and "10:24 PM".
export function initClock() {
  const clock = document.querySelector("[data-clock]");
  if (!clock) return;
  const dateEl = clock.querySelector("[data-clock-date]");
  const timeEl = clock.querySelector("[data-clock-time]");
  const day = new Intl.DateTimeFormat("en-US", { weekday: "short" });
  const date = new Intl.DateTimeFormat("en-US", { month: "numeric", day: "numeric", year: "numeric" });
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
  const tick = () => {
    const now = new Date();
    dateEl.textContent = `${day.format(now)} ${date.format(now)}`;
    timeEl.textContent = time.format(now);
    dateEl.dateTime = now.toISOString().slice(0, 10);
    timeEl.dateTime = now.toISOString();
  };
  tick();
  clock.hidden = false;
  setInterval(tick, 15_000);
}
