// Email links show the address right away and copy it, instead of relying on a mail app being
// set up. The note that appears offers the mail app as a second option. Without JavaScript
// the link is a normal mailto: link.
export function initEmail() {
  for (const link of document.querySelectorAll("[data-copy-email]")) {
    link.addEventListener("click", (event) => {
      const toast = link.closest("[data-window], .win")?.querySelector("[data-email-toast]");
      if (!toast) return;
      event.preventDefault();
      const address = link.dataset.copyEmail;

      const text = document.createElement("span");
      text.textContent = address;
      const mail = document.createElement("a");
      mail.href = `mailto:${address}`;
      mail.textContent = "Open in mail app";
      toast.replaceChildren(text, " · ", mail);
      toast.classList.remove("is-error");
      toast.hidden = false;
      clearTimeout(Number(toast.dataset.timer));
      toast.dataset.timer = String(setTimeout(() => (toast.hidden = true), 10000));

      // Copy too, where the browser allows it.
      navigator.clipboard
        ?.writeText(address)
        .then(() => {
          text.textContent = `Copied ${address}`;
        })
        .catch(() => {});
    });
  }
}
