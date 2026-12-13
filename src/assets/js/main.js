import { initDesktop } from "./desktop.js";
import { initClock } from "./clock.js";
import { initPalette } from "./palette.js";
import { initEmail } from "./email.js";
import { initTyping } from "./typing.js";
import { initMail } from "./mail.js";

// Things that only make sense with JavaScript stay hidden until now.
for (const element of document.querySelectorAll("[data-js-only]")) element.hidden = false;

const desktop = initDesktop();
initClock();
initPalette(desktop);
initEmail();
initTyping();
initMail();
