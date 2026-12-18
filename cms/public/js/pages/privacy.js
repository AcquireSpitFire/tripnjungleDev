// /privacy: the buttons that withdraw the consent to a player (YouTube, Spotify, SoundCloud)

import { CONSENT_PROVIDERS, setConsent } from "../consent.js";

// /privacy: "Forget my … consent" (data-reset-consent="spotify"; data-reset-youtube-consent is
// the older form of the YouTube button)
document.addEventListener("click", (event) => {
  const button = event.target.closest?.("[data-reset-consent], [data-reset-youtube-consent]");

  if (!button) {
    return;
  }

  const provider = button.dataset.resetConsent || "youtube";

  setConsent(provider, false);
  button.textContent =
    "Done – the notice will be shown again before " +
    (CONSENT_PROVIDERS[provider]?.name || "") +
    " players.";
  button.disabled = true;
});
