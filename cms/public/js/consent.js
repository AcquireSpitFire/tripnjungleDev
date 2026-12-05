// Consent for players of other services. Videos are hosted on YouTube, the music of the radio on
// Spotify, SoundCloud or YouTube. Before the first contact with such a service (player script,
// iframe) the visitor has to agree – per service (§ 25 TDDDG / § 165 TKG, GDPR). The decision is
// remembered in localStorage; /privacy offers a button per service to reset it.
//
// Needs:    data.js (STORAGE_KEYS), elements.js (setImageSources)
// Provides: hasConsent, createConsentNotice, hasYouTubeConsent, createYouTubeNotice

const CONSENT_PROVIDERS = {
  youtube: { name: "YouTube", company: "Google", key: STORAGE_KEYS.youtubeConsent },
  spotify: { name: "Spotify", company: "Spotify", key: STORAGE_KEYS.spotifyConsent },
  soundcloud: { name: "SoundCloud", company: "SoundCloud", key: STORAGE_KEYS.soundcloudConsent },
};

function hasConsent(provider) {
  const entry = CONSENT_PROVIDERS[provider];

  try {
    return Boolean(entry) && localStorage.getItem(entry.key) === "1";
  } catch (error) {
    return false;
  }
}

function setConsent(provider, value) {
  const entry = CONSENT_PROVIDERS[provider];

  if (!entry) {
    return;
  }

  try {
    if (value) {
      localStorage.setItem(entry.key, "1");
    } else {
      localStorage.removeItem(entry.key);
    }
  } catch (error) {
    // localStorage not available – then the consent only applies to this click
  }
}

// Notice card in place of the player. options:
//   cover      – medium (cover/poster) as background, from our own server
//   what       – "video", "song" … (for the text)
//   buttonText – label of the button, default "▶ Play"
//   onPlay     – called after the click on the button
function createConsentNotice(provider, options = {}) {
  const entry = CONSENT_PROVIDERS[provider];
  const notice = document.createElement("div");

  notice.className = "yt_notice";

  if (options.cover) {
    const image = document.createElement("img");

    setImageSources(image, options.cover, { size: "medium", lazy: true });
    image.alt = "";
    image.className = "yt_notice_cover";
    notice.appendChild(image);
  }

  const body = document.createElement("div");

  body.className = "yt_notice_body";

  const text = document.createElement("p");

  text.className = "yt_notice_text";
  text.append(
    "This " +
      (options.what || "video") +
      " is hosted on " +
      entry.name +
      ". If you play it, your IP address and device information are sent to " +
      entry.company +
      ". Details in the ",
  );

  const link = document.createElement("a");

  link.href = "/privacy";
  link.textContent = "privacy policy";
  text.appendChild(link);
  text.append(". Your choice is remembered in this browser.");
  body.appendChild(text);

  const button = document.createElement("button");

  button.type = "button";
  button.className = "yt_notice_button";
  button.textContent = options.buttonText || "▶ Play";
  button.addEventListener("click", () => {
    setConsent(provider, true);
    options.onPlay?.();
  });
  body.appendChild(button);

  notice.appendChild(body);

  return notice;
}

// The YouTube shortcuts used by the exhibition page and the intro
function hasYouTubeConsent() {
  return hasConsent("youtube");
}

function createYouTubeNotice(options = {}) {
  return createConsentNotice("youtube", { ...options, what: "video", buttonText: "▶ Play video" });
}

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
