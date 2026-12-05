// Radio pages (/radio, /radio/<month>) and the song of the month on the start page: turns the
// player placeholders of the server (src/lib/radio.ts) into players – only after the visitor
// agreed to that service (consent.js).
//
//   <div class="music_player" data-provider="spotify" data-embed="…" data-height="152"
//        data-title="Song – Artist" [data-lazy="true"]>  <a class="music_open" …>Open on …</a>
//
// The song of the month shows the consent notice (or the player) right away; reference songs
// first only get a "Listen" button. The "Open on …" link always stays.
//
// Needs:    consent.js (hasConsent, createConsentNotice, CONSENT_PROVIDERS)
// Provides: –

// Only players of these services are ever loaded (the same hosts as in the Content Security Policy)
const PLAYER_PREFIXES = [
  "https://open.spotify.com/embed/",
  "https://w.soundcloud.com/player/",
  "https://www.youtube-nocookie.com/embed/",
];

// Phones: the SoundCloud player as its cover with the play button only ("visual" mode) – name and
// waveform of the normal player do not fit next to each other on a narrow screen
const NARROW = window.matchMedia?.("(max-width: 600px)");

function loadPlayer(box) {
  let url = box.dataset.embed || "";

  if (!PLAYER_PREFIXES.some((prefix) => url.startsWith(prefix))) {
    return;
  }

  const artworkOnly = box.dataset.provider === "soundcloud" && Boolean(NARROW?.matches);

  if (artworkOnly) {
    url = url.replace("visual=false", "visual=true");
    box.classList.add("music_player_artwork");
  }

  const iframe = document.createElement("iframe");

  iframe.src = url;
  iframe.title = "Player: " + (box.dataset.title || "");
  iframe.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
  iframe.loading = "lazy";

  if (box.dataset.height && !artworkOnly) {
    iframe.height = box.dataset.height;
  }

  box.querySelector(".yt_notice")?.remove();
  box.prepend(iframe);
}

function askThenLoad(box) {
  const provider = box.dataset.provider;

  if (!CONSENT_PROVIDERS[provider]) {
    return;
  }

  if (hasConsent(provider)) {
    loadPlayer(box);
    return;
  }

  box.prepend(
    createConsentNotice(provider, {
      what: "song",
      buttonText: "▶ Play on " + CONSENT_PROVIDERS[provider].name,
      onPlay: () => loadPlayer(box),
    }),
  );
}

function setupPlayer(box) {
  if (box.dataset.lazy !== "true") {
    askThenLoad(box);
    return;
  }

  const button = document.createElement("button");

  button.type = "button";
  button.className = "music_listen";
  button.textContent = "▶ Listen";
  button.addEventListener("click", () => {
    button.remove();
    askThenLoad(box);
  });
  box.prepend(button);
}

document.querySelectorAll(".music_player").forEach(setupPlayer);
