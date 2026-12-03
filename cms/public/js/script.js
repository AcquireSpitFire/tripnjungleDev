// Home page (the hub). Every public exhibition is a slide with its cover (slideshow.js). The poster
// of what comes next and "Coming up" are in the HTML already (src/lib/hub.ts); clicks on posters
// with an intro video are caught by intro.js, slides lead straight to the exhibition.
//
// Needs:    data.js, elements.js, slideshow.js
// Provides: window.pauseSlideshow / window.resumeSlideshow (for intro.js)

const slideContent = document.getElementById("slide_content");

let slideshow = null;
// One slide: the cover (image as a link, or video) and the title as a link below it – for
// videos the only link, because the video controls catch clicks on the video itself
function renderSlide(exhibition, index, content) {
  const frontPage = exhibition.frontPage;
  const link = getExhibitionLink(exhibition);
  let video = null;

  if (frontPage?.type === "image") {
    const anchor = document.createElement("a");
    const image = document.createElement("img");

    anchor.href = link;
    setImageSources(image, frontPage, {
      size: "medium",
      sizes: "(max-width: 600px) 100vw, min(1200px, 90vw)",
      priority: index === 0,
    });
    image.alt = frontPage.alt || exhibition.title;
    anchor.appendChild(image);
    content.appendChild(anchor);
  } else if (frontPage?.type === "video") {
    video = document.createElement("video");
    video.src = frontPage.src;
    video.controls = true;
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    content.appendChild(video);
  }

  const titleLink = document.createElement("a");

  titleLink.href = link;
  titleLink.className = "slide_link";
  titleLink.textContent = exhibition.title + " – view exhibition ›";
  content.appendChild(titleLink);

  return video;
}

// For intro.js: pause the slideshow while the intro video plays
window.pauseSlideshow = () => slideshow?.pause();
window.resumeSlideshow = () => slideshow?.resume();

// ---------- Loading ----------

async function start() {
  let exhibitions;

  try {
    exhibitions = await loadExhibitions();
  } catch (error) {
    slideContent.textContent = "Exhibitions could not be loaded.";
    console.error(error);
    return;
  }

  // Only public exhibitions in the slideshow: locked ones are visible through their poster,
  // their cover should not be seen yet
  const slides = exhibitions.filter((exhibition) => !isLocked(exhibition));

  if (slides.length === 0) {
    slideContent.textContent =
      exhibitions.length === 0 ? "No exhibitions yet." : "No exhibitions available yet.";
    return;
  }

  slideshow = createSlideshow({
    content: slideContent,
    dots: document.getElementById("dots"),
    prev: document.getElementById("prev"),
    next: document.getElementById("next"),
    items: slides,
    render: renderSlide,
    dotLabel: (index) => `Slide ${index + 1}`,
    // While the intro is open the slideshow stays put
    keysPaused: () => Boolean(document.getElementById("intro")),
  });
  slideshow.show(0);
}

start();
