// Events and Archive (same layout, different selection):
//   <body data-page="events">  → /events: everything still to come, sorted ascending, with all
//                                 details: exhibitions (date from today on, "Coming soon" at the
//                                 end) and the published events (parties, openings, premieres,
//                                 releases, drops – src/backend/collections/Events.ts)
//   <body data-page="archive"> → /exhibitions?view=archive: past exhibitions, newest first
// On any other page (the cards view of /exhibitions loads this script too) it does nothing.
//
// Per exhibition: all posters side by side, title, date, time, location,
// description and the link to the exhibition (when locked: only a notice,
// posters not clickable). Click on a poster → intro video (if any),
// click on the link → straight to the exhibition.
// Per event: posters, kind, title, date (– until), time, location, description and its link
// (if it has one; the posters lead there too).

import {
  compareByDate,
  formatExhibitionDate,
  getExhibitionLink,
  getToday,
  isLocked,
  isPast,
  isUpcoming,
  loadExhibitions,
  loadUpcomingEvents,
} from "../data.js";
import { createPosterElement, setImageSources } from "../elements.js";

const listElement = document.getElementById("list");
const isArchive = document.body.dataset.page === "archive";

// External links leave the site: no access to this page from there
function setEventLink(anchor, event) {
  anchor.href = event.link;

  if (/^https:\/\//.test(event.link)) {
    anchor.rel = "noopener";
  }
}

function createEventPoster(event, poster, options) {
  const image = document.createElement("img");

  setImageSources(image, poster, { size: "medium", ...options });
  image.alt = poster.alt || options.altText;

  let wrapper;

  if (event.link) {
    wrapper = document.createElement("a");
    setEventLink(wrapper, event);
  } else {
    wrapper = document.createElement("div");
    wrapper.className = "poster_locked";
  }

  wrapper.appendChild(image);

  return wrapper;
}

function createPosters(item, eventIndex) {
  const posters = document.createElement("div");

  posters.className = "event_posters";

  (item.posters || []).forEach((poster, index) => {
    if (!poster.src) {
      return;
    }

    const options = {
      altText: "Poster " + (index + 1) + ": " + item.title,
      size: "medium",
      sizes: "(max-width: 600px) 100vw, 24rem",
      lazy: eventIndex > 0 || index > 0,
      priority: eventIndex === 0 && index === 0,
    };

    posters.appendChild(
      item.isEvent
        ? createEventPoster(item, poster, options)
        : createPosterElement(item, poster, options),
    );
  });

  return posters;
}

// "24 December 2026", for events over several days "24 – 26 December 2026"
function formatItemDate(item) {
  const start = formatExhibitionDate(item);

  if (!item.isEvent || !item.endDate || item.endDate.slice(0, 10) === item.date?.slice(0, 10)) {
    return start;
  }

  const end = formatExhibitionDate({ date: item.endDate });

  return start && end ? start + " – " + end : start;
}

function appendText(parent, className, text) {
  const element = document.createElement("p");

  element.className = className;
  element.textContent = text;
  parent.appendChild(element);
}

function createEvent(item, eventIndex) {
  const article = document.createElement("article");

  article.className = item.isEvent ? "event event_other" : "event";
  article.id = item.id;

  if (item.posters?.length) {
    article.appendChild(createPosters(item, eventIndex));
  }

  const info = document.createElement("div");

  info.className = "event_info";

  if (item.isEvent && item.kind) {
    appendText(info, "event_kind", item.kind);
  }

  const title = document.createElement("h2");

  title.className = "event_title";
  title.textContent = item.title;
  info.appendChild(title);

  if (item.theme) {
    appendText(info, "event_theme", item.theme);
  }

  // Date · time · location (only what is there)
  const details = [formatItemDate(item)];

  if (!isArchive) {
    if (item.time) {
      details.push(item.time);
    }

    if (item.location) {
      details.push(item.location);
    }
  }

  appendText(info, "event_meta", details.filter(Boolean).join(" · "));

  if (!isArchive && item.description) {
    appendText(info, "event_description", item.description);
  }

  if (item.isEvent) {
    if (item.link) {
      const link = document.createElement("a");

      link.className = "event_link";
      setEventLink(link, item);
      link.textContent = (item.linkLabel || "More") + " ›";
      info.appendChild(link);
    }
  } else if (isLocked(item)) {
    appendText(info, "event_locked", "Not available yet");
  } else {
    const link = document.createElement("a");

    link.className = "event_link";
    link.href = getExhibitionLink(item);
    link.textContent = "View exhibition ›";
    info.appendChild(link);
  }

  article.appendChild(info);

  return article;
}

// The events are an addition: if they cannot be loaded, the exhibitions are still shown
async function loadEventsSafely() {
  try {
    return await loadUpcomingEvents();
  } catch (error) {
    console.error(error);
    return [];
  }
}

async function startEvents() {
  let exhibitions;
  let events = [];

  try {
    [exhibitions, events] = await Promise.all([
      loadExhibitions(),
      isArchive ? Promise.resolve([]) : loadEventsSafely(),
    ]);
  } catch (error) {
    listElement.textContent = "Exhibitions could not be loaded.";
    console.error(error);
    return;
  }

  const today = getToday();
  const selected = isArchive
    ? exhibitions
        .filter((exhibition) => isPast(exhibition, today))
        .sort(compareByDate)
        .reverse()
    : [...exhibitions.filter((exhibition) => isUpcoming(exhibition, today)), ...events].sort(
        compareByDate,
      );

  if (selected.length === 0) {
    listElement.textContent = isArchive ? "Nothing in the archive yet." : "No upcoming events.";
    return;
  }

  selected.forEach((item, index) => {
    listElement.appendChild(createEvent(item, index));
  });
}

if (document.body.dataset.page === "events" || isArchive) {
  startEvents();
}
