// Mail: the visitor writes a message in the window, and Send opens their own mail app with it
// filled in (a mailto: link). Nothing is sent by the site, and nothing typed leaves the page
// until the visitor sends it from their own mail app.
export function initMail() {
  for (const mail of document.querySelectorAll("[data-mail]")) {
    const address = mail.dataset.mail;
    const send = mail.querySelector("[data-mail-send]");
    const from = mail.querySelector("[data-mail-from]");
    const subject = mail.querySelector("[data-mail-subject]");
    const body = mail.querySelector("[data-mail-body]");
    const status = mail.querySelector("[data-mail-status]");
    if (!send || !from || !subject || !body || !status) continue;

    for (const element of mail.querySelectorAll("[data-mail-js]")) element.hidden = false;
    for (const element of mail.querySelectorAll("[data-mail-nojs]")) element.hidden = true;

    const say = (text, isError = false) => {
      status.textContent = text;
      status.classList.toggle("is-error", isError);
      status.hidden = false;
    };

    send.addEventListener("click", (event) => {
      event.preventDefault();
      const reply = from.value.trim();
      const message = body.value.trim();
      if (reply && !from.checkValidity()) {
        say("Please enter a valid email so I can reply.", true);
        from.focus();
        return;
      }
      if (!message) {
        say("Write a message first.", true);
        body.focus();
        return;
      }
      const lines = [message];
      if (reply) lines.push("", `Reply to: ${reply}`);
      const query = new URLSearchParams({ subject: subject.value.trim() || "Let’s connect", body: lines.join("\n") });
      say("Opening your mail app…");
      // URLSearchParams writes spaces as "+", which mail apps show literally.
      window.location.href = `mailto:${address}?${query.toString().replace(/\+/g, "%20")}`;
    });
  }
}
