// The line under the name in About Me types itself out, then swaps to the next phrase.
// Screen readers get every phrase at once (a visually hidden copy), and with reduced motion
// the first phrase simply stays put.
export function initTyping() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const line of document.querySelectorAll("[data-typing]")) {
    const text = line.querySelector("[data-typing-text]");
    let phrases;
    try {
      phrases = JSON.parse(line.dataset.typing);
    } catch {
      continue;
    }
    if (!text || !Array.isArray(phrases) || phrases.length < 2) continue;
    line.classList.add("is-typing");

    let index = 0;
    let shown = phrases[0].length;
    let deleting = false;

    const step = () => {
      const phrase = phrases[index];
      // Don't bother while the window is closed.
      if (!line.offsetParent) return setTimeout(step, 800);
      if (!deleting && shown === phrase.length) {
        deleting = true;
        return setTimeout(step, 2200);
      }
      if (deleting && shown === 0) {
        deleting = false;
        index = (index + 1) % phrases.length;
        return setTimeout(step, 350);
      }
      shown += deleting ? -1 : 1;
      text.textContent = phrases[index].slice(0, shown);
      setTimeout(step, deleting ? 28 : 62);
    };
    setTimeout(step, 1200);
  }
}
