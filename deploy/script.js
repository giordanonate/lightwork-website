// Light Work Website

const R2_BASE_URL = 'https://pub-456f19304a5c430d8c184ecc68198a3c.r2.dev';
const WORKER_URL = 'https://lightwork-media.giordanonate.workers.dev/';
// Always start at top on load/reload
history.scrollRestoration = 'manual';

// State
let currentFilter = 'all';
let portfolioGalleryData = [];
let activeObservers = [];

// Elements
const transitionOverlay = document.querySelector('.transition-overlay');
const heroVideo = document.querySelector('.hero-video');
const videoContainer = document.querySelector('.video-container');

// ===== Gallery nav scroll =====
// One scroll, shared by the GRID nav item, its mobile twin, and the instruction
// line in the bar under the hero, so all three land in exactly the same place.
function scrollToGrid() {
    const filterSection = document.querySelector('.filter-section');
    if (filterSection) filterSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

[
    document.querySelector('[data-page="gallery"]'),
    document.querySelector('.mobile-menu-item[data-page="gallery"]'),
    document.getElementById('dir-grid')
].forEach((el) => {
    if (el) el.addEventListener('click', () => { scrollToGrid(); el.blur(); });
});

// ===== Hero Deck =====
// Panel 01 is the reel, panel 02 is how it works, then one panel per client in
// alphabetical order - the same order the logo cloud lists them in. The two systems
// drive each other: moving the deck sets the active logo and the grid filter, and
// clicking a logo moves the deck to that client's panel.
const heroDeck = (function initHeroDeck() {
    const deck = document.getElementById("hero-deck");
    const track = document.getElementById("hero-track");
    const nextBtn = document.getElementById("dir-next");
    const idxEl = document.getElementById("dir-index");
    const curEl = document.getElementById("dir-current");
    const labelEl = document.getElementById("dir-next-label");
    const arrowEl = document.getElementById("dir-next-arrow");
    const copyLayer = document.getElementById("hero-copy");
    const copyHost = document.getElementById("hero-copy-content");
    if (!deck || !track || !nextBtn) return null;

    let panels = [];
    let index = 0;
    let onChange = null;
    let settleTimer = null;

    function pad(n) {
        return (n < 10 ? "0" : "") + n;
    }

    // The still is held for at least this long, and in any case until the video can
    // actually play, before the video fades in over it.
    const POSTER_HOLD = 2000;

    // Hold the still, load the video behind it, then cross-fade once both the hold
    // has elapsed and the video is ready. Whichever is slower decides.
    function startMedia(panel) {
        const v = panel.video;
        if (!v) return;
        loadPanelVideo(panel);

        if (!panel.still) {
            v.play().catch(() => {});
            return;
        }

        // Once a card has made its entrance, going back to it just resumes. The
        // hold is there to cover the first download, not to be sat through again.
        if (v.classList.contains("is-shown")) {
            v.play().catch(() => {});
            return;
        }

        clearTimeout(panel.revealTimer);
        const shownAt = Date.now();

        const reveal = () => {
            clearTimeout(panel.revealTimer);
            const wait = Math.max(0, POSTER_HOLD - (Date.now() - shownAt));
            panel.revealTimer = setTimeout(() => {
                v.play().catch(() => {});
                v.classList.add("is-shown");
            }, wait);
        };

        // readyState 3 is HAVE_FUTURE_DATA: enough buffered to start playing
        if (v.readyState >= 3) reveal();
        else v.addEventListener("canplay", reveal, { once: true });
    }

    // Leaving a card only pauses it. It used to revert to its still as well, but
    // that ran the moment the move began - while the card was still on screen for
    // the whole slide - so you watched it dissolve back to a photograph on the way
    // out. The card keeps the frame it left on, and picks up there on return.
    function stopMedia(panel) {
        const v = panel.video;
        if (!v) return;
        clearTimeout(panel.revealTimer);
        v.pause();
    }

    function loadPanelVideo(panel) {
        const v = panel.video;
        if (!v) return;
        const isMobile = window.innerWidth <= 768;
        const src = isMobile
            ? (v.dataset.mobileSrc || v.dataset.desktopSrc)
            : (v.dataset.desktopSrc || v.dataset.mobileSrc);
        if (!src) return;
        // the reel in panel 01 carries its own <source>; the rest are set lazily
        if (v.querySelector("source")) return;
        if (v.getAttribute("src") !== src) {
            v.setAttribute("src", src);
            v.load();
        }
    }

    // Shortest signed number of steps from one panel to another around the ring.
    // Negative travels left/back, positive right/forward.
    function shortestStep(from, to) {
        const n = panels.length;
        if (!n) return 0;
        let d = (((to - from) % n) + n) % n;
        if (d > Math.floor(n / 2)) d -= n;
        return d;
    }

    // A panel's resting place, as a whole number of panel widths from centre.
    // On an even ring the panel diametrically opposite is an exact tie, and the tie
    // has to break against the direction of travel: the card we are leaving must
    // settle behind us and slide out the way we came, not snap across to the far
    // side while it is still the one on screen.
    function slotFor(idx, steps) {
        const n = panels.length;
        const half = Math.floor(n / 2);
        let d = (((idx - index) % n) + n) % n;
        if (d > half) d -= n;
        else if (d === half && n % 2 === 0 && steps > 0) d -= n;
        else if (d === -half && n % 2 === 0 && steps < 0) d += n;
        return d;
    }

    function place(p, slot, duration) {
        p.el.style.transitionDuration = duration ? duration + "ms" : "0s";
        p.el.style.transform = "translateX(" + (slot * 100) + "%)";
        p.slot = slot;
    }

    // Lay the panels out around the current one. Every panel sits at its shortest
    // signed distance from `index`, so the deck has no start or end - stepping off
    // the last panel slides the first one in from the right.
    //
    // `steps` is how far the deck just travelled. Only slot 0 is on screen, so to
    // slide across several cards at once every panel is first re-seated `steps`
    // slots back along the direction of travel - instantly, while off screen - and
    // then the whole ring animates by that same amount. The panels in between
    // genuinely sweep past, and nothing has to teleport mid-animation, which is
    // what used to make a distant jump land a card early and then shuffle.
    function layout(animate, steps) {
        const n = panels.length;
        if (!n) return;

        const finals = panels.map((p, idx) => slotFor(idx, steps || 0));

        if (!animate || !steps) {
            panels.forEach((p, i) => place(p, finals[i], 0));
            return 0;
        }

        panels.forEach((p, i) => {
            const start = finals[i] + steps;
            if (p.slot !== start) place(p, start, 0);
        });

        // commit those positions as the starting point of the animation
        void track.offsetWidth;

        // a longer trip gets a little longer to make it, but not proportionally
        const distance = Math.abs(steps);
        const duration = Math.min(1500, 820 + (distance - 1) * 130);
        panels.forEach((p, i) => place(p, finals[i], duration));
        blurSlide(distance, duration);
        return duration;
    }

    // Blur the track for the length of the slide. A one-card step barely moves,
    // so it gets very little; a six-card jump gets enough to read as speed.
    let blurTimer = null;
    function blurSlide(distance, duration) {
        const peak = Math.min(9, 2.5 + distance * 1.1);
        track.style.setProperty("--slide-blur", peak.toFixed(1) + "px");
        track.style.setProperty("--slide-ms", duration + "ms");

        // restart the animation even if one is already running
        clearTimeout(blurTimer);
        track.classList.remove("is-sliding");
        void track.offsetWidth;
        track.classList.add("is-sliding");

        // drop the class afterwards so the filter and will-change go away between moves
        blurTimer = setTimeout(() => track.classList.remove("is-sliding"), duration + 60);
    }

    // Mount the settled card's copy in the deck's own copy layer and fade it in.
    // The copy is cloned fresh each time, so the fade restarts on every arrival.
    function mountCopy(panel) {
        if (!copyHost) return;
        copyHost.innerHTML = "";
        const tpl = panel.el.querySelector("template.panel-copy");
        if (tpl) copyHost.appendChild(tpl.content.cloneNode(true));

        copyHost.querySelectorAll("img.hero-client-logo").forEach((img) => {
            // size it from its own aspect ratio, whether or not it is cached already
            if (img.complete && img.naturalWidth) sizeHeroLogo(img);
            else img.addEventListener("load", () => sizeHeroLogo(img), { once: true });
            // a missing logo falls back to the client's name, as before
            img.addEventListener("error", () => {
                const heading = document.createElement("h2");
                heading.className = "main-title";
                heading.textContent = img.alt || "";
                img.replaceWith(heading);
            }, { once: true });
        });

        if (copyLayer) {
            copyLayer.classList.remove("is-leaving");
            void copyLayer.offsetWidth;
            copyLayer.classList.add("is-visible");
        }
    }

    // Copy is hidden the moment the deck starts moving and comes back when the
    // card lands, so a fast run of swaps never leaves copy sitting on a card that
    // has already slid away.
    function scheduleCopy(panel, delay) {
        clearTimeout(settleTimer);
        if (copyLayer) {
            copyLayer.classList.remove("is-visible");
            // fade out in place; the rise only belongs to the entrance
            copyLayer.classList.add("is-leaving");
        }
        if (!delay) {
            mountCopy(panel);
            return;
        }
        settleTimer = setTimeout(() => mountCopy(panel), delay);
    }

    function render(silent, animate, steps) {
        if (!panels.length) return;
        const current = panels[index];
        const next = panels[(index + 1) % panels.length];

        const travel = layout(animate !== false, steps) || 0;
        scheduleCopy(current, travel);

        if (idxEl) idxEl.textContent = pad(index + 1) + " / " + pad(panels.length);
        if (curEl) curEl.textContent = current.label;
        if (labelEl) labelEl.textContent = next.label;
        if (arrowEl) arrowEl.textContent = "→";
        nextBtn.classList.remove("is-back");
        nextBtn.setAttribute("aria-label", "Go to " + next.label);

        panels.forEach((p, n) => {
            if (!p.video) return;
            if (n === index) startMedia(p);
            else stopMedia(p);
        });

        if (!silent && typeof onChange === "function") onChange(current.filter, index);
    }

    // re-read the panels from the DOM; called again once the client panels are built
    function refresh() {
        panels = [...track.querySelectorAll(".hero-panel")].map((el) => ({
            el: el,
            label: el.dataset.label || "",
            filter: el.dataset.filter || "all",
            video: el.querySelector("video"),
            still: el.querySelector(".hero-poster")
        }));
        if (index >= panels.length) index = 0;
        render(true, false);
    }

    function go(n) {
        if (!panels.length) return;
        const target = ((n % panels.length) + panels.length) % panels.length;
        const steps = shortestStep(index, target);
        index = target;
        render(false, true, steps);
    }

    // Move the deck without echoing back into the filter system. It slides the
    // whole way from wherever it is to the panel asked for, in the nearer
    // direction round the ring, sweeping past whatever sits in between.
    function goToFilter(filter) {
        const found = panels.findIndex((p) => p.filter === filter);
        if (found < 0 || found === index) return;
        const steps = shortestStep(index, found);
        index = found;
        render(true, true, steps);
    }

    nextBtn.addEventListener("click", () => { go(index + 1); nextBtn.blur(); });

    const arrowPrev = document.getElementById("hero-prev");
    const arrowNext = document.getElementById("hero-next");
    if (arrowPrev) arrowPrev.addEventListener("click", () => { go(index - 1); arrowPrev.blur(); });
    if (arrowNext) arrowNext.addEventListener("click", () => { go(index + 1); arrowNext.blur(); });

    document.addEventListener("keydown", (e) => {
        // leave the arrows alone while either lightbox is up - behind the film
        // overlay they are the video's own seek keys, not the deck's
        const open = document.querySelector("#lb.open, #film-lb.open");
        if (open) return;
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
    });

    let startX = 0, startY = 0, tracking = false;
    deck.addEventListener("touchstart", (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
    }, { passive: true });
    deck.addEventListener("touchend", (e) => {
        if (!tracking) return;
        tracking = false;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? index + 1 : index - 1);
    }, { passive: true });

    refresh();

    return {
        go: go,
        goToFilter: goToFilter,
        refresh: refresh,
        current: () => (panels[index] ? panels[index].filter : "all"),
        setOnChange: (fn) => { onChange = fn; }
    };
})();

// ===== Gallery System =====
function parseMediaItem(item) {
    // Worker returns {url, width?, height?}; handle plain strings for safety
    const url = typeof item === 'string' ? item : item.url;
    const width = typeof item === 'string' ? null : (item.width || null);
    const height = typeof item === 'string' ? null : (item.height || null);

    const path = decodeURIComponent(url.replace(R2_BASE_URL + '/', ''));

    if (path.startsWith('logos/')) return null;
    if (path.startsWith('Full-Length/')) return null;
    if (path.startsWith('Selected-Work/')) return null;
    if (path.startsWith('keyframe/')) return null;
    if (path.startsWith('Hero/')) return null;
    // case study material lives beside the grid work but stays out of the grid
    if (path.includes('/Sketches for Case Study/')) return null;

    const parts = path.split('/');
    if (parts.length < 2) return null;

    const category = parts[0].replace(/-/g, ' ');
    const fileName = parts[parts.length - 1];
    const isVideo = /\.(mp4|mov)$/i.test(fileName);
    const nameWithoutExt = fileName.replace(/\.[^/.]+$/, '');

    return {
        type: isVideo ? 'video' : 'image',
        src: path,
        alt: `Light Work ${category}, ${nameWithoutExt.replace(/[-_]/g, ' ')} | Visual design by Nate Giordano, Chattanooga TN`,
        category,
        url,
        width,
        height,
    };
}

async function fetchMediaFromWorker() {
    try {
        const response = await fetch(WORKER_URL);
        const items = await response.json();
        portfolioGalleryData = items.map(parseMediaItem).filter(Boolean);
        return portfolioGalleryData;
    } catch (error) {
        console.error('Failed to fetch media:', error);
        return [];
    }
}

// ===== Client Hero Takeover =====
// One entry per client. Everything is optional - whatever is missing falls back to
// the first video (or image) found in that client’s folder, and to placeholder copy.
//   desktop / mobile : hero media for this client
//   poster           : still shown before the media plays
//   logo             : overrides the default /logos/<slug>.svg
//   copy             : the paragraph under the logo (HTML allowed)
//   caseStudy        : where "View the case study" points
//   name             : display label, when it differs from the R2 folder name
//   hold             : true keeps the client out of the hero and the logo cloud
//                      entirely, even once their folder exists
const CLIENT_HERO = {
    "magic-eden": {
        desktop: R2_BASE_URL + "/Hero/Magic%20Eden/Magic-Eden-Runes-Launch-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Magic%20Eden/Magic-Eden-Runes-Launch-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Magic%20Eden/Hero-Poster.jpg",
        film: { label: "Watch the Runes Launch",
                url: R2_BASE_URL + "/Hero/Magic%20Eden/Magic-Eden-Runes-Launch-web.mp4" },
        copy: "Three years of brand and motion for the largest NFT marketplace on Solana. Daily work as their art director across campaign films, product launches, and the visual language the platform ran on."
    },
    "metaplex": {
        desktop: R2_BASE_URL + "/Hero/Metaplex/Metaplex-Hero-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Metaplex/Metaplex-Hero-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Metaplex/Metaplex-Poster.jpg",
        film: { label: "Watch the Vantage Launch Film",
                url: R2_BASE_URL + "/Hero/Metaplex/Metaplex-Hero-web.mp4" },
        copy: "Brand work spanning a style guide, launch videos, and event booths, with a distinct identity for Vantage, the company’s trading platform."
    },
    "liberate": {
        desktop: R2_BASE_URL + "/Hero/Liberate/Liberate-Hero.mp4",
        mobile:  R2_BASE_URL + "/Hero/Liberate/Liberate-Hero.mp4",
        poster:  R2_BASE_URL + "/Hero/Liberate/Liberate-Poster.png",
        film: { label: "Watch the Liberate Intro Video",
                url: R2_BASE_URL + "/Hero/Liberate/Liberate-Hero.mp4" },
        copy: "Light Work provided art direction for the rebrand of Liberate, an AI insurance company. The studio shaped the illustration style and developed the brand’s motion system."
    },
    "zo": {
        name: "Zo Computer",
        desktop: R2_BASE_URL + "/Hero/Zo/Zo-Launch-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Zo/Zo-Launch-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Zo/Zo-Poster.jpg",
        // 1080x1080, so the lightbox uses its square panel
        film: { label: "Watch the Launch Film", square: true,
                url: R2_BASE_URL + "/Hero/Zo/Zo-Launch-web.mp4" },
        copy: "An AI cloud computer that came in asking for one launch film. The process evolved into their brand system, social campaign, and even touched product design."
    },
    "slingshot": {
        desktop: R2_BASE_URL + "/Hero/Slingshot/slingshot-hero.mp4",
        mobile:  R2_BASE_URL + "/Hero/Slingshot/slingshot-hero.mp4",
        poster:  R2_BASE_URL + "/Hero/Slingshot/Slingshot-Poster.jpg",
        copy: "After Magic Eden acquired Slingshot, the trading app needed a rebrand. In two months, Light Work refined the logo, updated color and type, and created 3D visuals and motion graphics."
    },
    "silicon-mania": {
        desktop: R2_BASE_URL + "/Hero/Silicon-Mania/SM-Hero-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Silicon-Mania/SM-Hero-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Silicon-Mania/SM-Poster.jpg",
        film: { label: "Watch the Show Intro",
                url: R2_BASE_URL + "/Hero/Silicon-Mania/SM-Hero-web.mp4" },
        copy: "A show’s entire visual system in one week. Brand, show assets, animated guest cards, motion intro and load screens, ready for a first guest of Sebastian Thrun."
    },
    "windfal": {
        desktop: R2_BASE_URL + "/Hero/Windfal/Windfal-Launch-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Windfal/Windfal-Launch-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Windfal/Windfal-Poster.jpg",
        film: { label: "Watch the Launch Film",
                url: R2_BASE_URL + "/Hero/Windfal/Windfal-Launch-web.mp4" },
        copy: "A one minute launch film built inside their existing design system. 3D motion and interface overlays cut against footage of the founders, finding how far the UI could go."
    },
    "mango-markets": {
        desktop: R2_BASE_URL + "/Hero/Mango%20Markets/Mango-Rewards-Launch-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Mango%20Markets/Mango-Rewards-Launch-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Mango%20Markets/Mango-Poster.png",
        film: { label: "Watch the Film",
                url: R2_BASE_URL + "/Hero/Mango%20Markets/Mango-Rewards-Launch-web.mp4" },
        copy: "A launch film for a crypto trading platform. One month, hand drawn 2D and 3D working together in the same frame."
    },
    "degen-legends": {
        desktop: R2_BASE_URL + "/Hero/Degen-Legends/Degen-Legends-Hero-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Degen-Legends/Degen-Legends-Hero-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Degen-Legends/degen-legends-poster.jpg",
        copy: "Characters, accessories, world and lore, plus the logic holding the system together. An entire universe designed from the ground up."
    },
    "bothead": {
        desktop: R2_BASE_URL + "/Hero/Bothead/Bothead-Hero-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Bothead/Bothead-Hero-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Bothead/Bothead-Poster.jpg",
        copy: "An early NFT project built from the character up. Generated the full cast and its attribute system, then built a brand around what came out of it."
    },
    "riddle": {
        desktop: R2_BASE_URL + "/Hero/Riddle/Riddle-Hero-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Riddle/Riddle-Hero-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Riddle/Riddle-Poster.jpg",
        copy: "Collaborative 3D work made with the artist and designer Anthony Riddle. A collaboration rather than a commission."
    },
    "thunk": {
        desktop: R2_BASE_URL + "/Hero/Thunk/Thunk-Hero-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Thunk/Thunk-Hero-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Thunk/Thunk-Poster.jpg",
        copy: "3D logo renders, a 2D illustration, and an animated logo for their product Verbs."
    },
    "outpace": {
        desktop: R2_BASE_URL + "/Hero/Outpace/Outpace-Hero-web.mp4",
        mobile:  R2_BASE_URL + "/Hero/Outpace/Outpace-Hero-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Outpace/Outpace-Poster.png",
        copy: "Light Work created two 3D animations for Outpace’s social channels over a two-week collaboration."
    },
    "g-money": {
        poster: R2_BASE_URL + "/Hero/G-Money/gmoney-poster.jpg",
        copy: "A feature illustration for Highsnobiety, commissioned around the crypto figure GMoney."
    },
    "light-work": {
        desktop: R2_BASE_URL + "/hero-video-3-web.mp4",
        mobile:  R2_BASE_URL + "/hero-video-mobile-2-web.mp4",
        poster:  R2_BASE_URL + "/Hero/Light%20Work/Light-Work-Poster.jpg",
        copy: "The studio’s own work. Started in 2020 with a logo and slowly became an actual thing. Experiments, tests, and pieces that developed the Light Work core language."
    },
    "company": {
        // Homepage loop is the 14s teaser; the case study carries the full film.
        desktop: R2_BASE_URL + "/Hero/Company/Company-Teaser.mp4",
        mobile:  R2_BASE_URL + "/Hero/Company/Company-Teaser.mp4",
        poster:  R2_BASE_URL + "/Hero/Company/Company-Poster.jpg",
        link: { label: "Read the case study", href: "/case-studies/company" },
        copy: "The studio’s first generative short film, made for the Higgsfield RUN:TIME hackathon. One person, six days, forty-seven shots."
    },
    "the-mossy-kingdom": {
        // MK-Hero.mp4 is a web cut of Something-New.mp4: the first 43.9s, ending on
        // a shot change so the loop restarts cleanly, 1080p at 2.8 Mbps. The 4K
        // master stays local.
        desktop: R2_BASE_URL + "/Hero/Mossy-Kingdom/MK-Hero.mp4",
        mobile:  R2_BASE_URL + "/Hero/Mossy-Kingdom/MK-Hero.mp4",
        poster:  R2_BASE_URL + "/Hero/Mossy-Kingdom/MK-Poster.png",
        link: { label: "Visit The Mossy Kingdom", href: "https://www.themossykingdom.com" },
        copy: "The studio’s own kids channel. Written, designed and animated in house with educator and partner Kelagn Hawhee. Launched april 2026, monetized by october 2026."
    }
};

// The running order of the site, hero panels and logo cloud alike. Clients whose
// folder is not in R2 yet are listed anyway, so they slot into the right position
// the moment their work lands. Anything found in R2 but missing here is appended
// alphabetically rather than dropped.
const CLIENT_ORDER = [
    "magic-eden",
    "zo",
    "metaplex",
    "liberate",
    "slingshot",
    "outpace",
    "silicon-mania",
    "windfal",
    "mango-markets",
    "degen-legends",
    "bothead",
    "riddle",
    "thunk",
    "g-money",
    "light-work",
    "the-mossy-kingdom",
    "company"
];

// Single source of truth for which clients appear and in what order, so the hero
// deck and the logo cloud can never fall out of step.
// Every client with work in R2, minus the ones held back. Both running orders are
// built from this one list, so the hero deck and the logo cloud always hold exactly
// the same clients - only their sequence differs.
function liveCategories() {
    const found = [...new Set(portfolioGalleryData.map((item) => item.category))];
    return found.filter((category) => !(CLIENT_HERO[slugify(category)] || {}).hold);
}

// Slide order: the curated running order in CLIENT_ORDER. Anything in R2 but not
// listed there is appended alphabetically rather than dropped.
function orderedCategories() {
    const known = [];
    const unknown = [];
    liveCategories().forEach((category) => {
        (CLIENT_ORDER.indexOf(slugify(category)) > -1 ? known : unknown).push(category);
    });
    known.sort((a, b) => CLIENT_ORDER.indexOf(slugify(a)) - CLIENT_ORDER.indexOf(slugify(b)));
    unknown.sort();
    return known.concat(unknown);
}

// Logo cloud order: plain alphabetical, so the cloud reads as an index rather than
// as a sequence. The two systems stay linked by name, not by position - clicking a
// logo calls heroDeck.goToFilter(category) and the deck highlights whichever logo
// matches the slide it lands on, so the orders are free to differ.
function alphabeticalCategories() {
    return liveCategories().sort();
}

// What a client is called on screen, which is not always their folder name
function displayName(category) {
    return (CLIENT_HERO[slugify(category)] || {}).name || category;
}

// These logos are all 150-wide viewBoxes with no intrinsic size, and their aspect
// ratios run from 4.5:1 (magic eden) to 1:1 (g money). A single fixed height makes the
// wordmarks enormous and the square marks tiny, so height is derived from the ratio:
// wide marks sit shorter, square marks sit taller, and every logo ends up with roughly
// the same optical area in the hero.
function sizeHeroLogo(img) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    const isMobile = window.innerWidth <= 768;
    const base = isMobile ? 78 : 120;
    const minH = isMobile ? 38 : 56;
    const maxH = isMobile ? 86 : 130;
    const height = Math.max(minH, Math.min(maxH, base / Math.sqrt(ratio)));
    img.style.height = height + "px";
}


// The logo cloud had a flat 80px height, which only works if every mark has the
// same proportions. They do not: these run from 6.1:1 (windfal) to 1:1 (g money),
// so a flat height makes the wide wordmarks enormous and the square marks small.
// Height comes off the aspect ratio instead, the same way the hero sizes its logo,
// so every mark carries roughly the same optical weight.
// Per-logo nudges, for marks the ratio rule alone does not settle. 1 is no change.
const LOGO_SCALE = {
    "windfal": 0.765,
    "outpace": 0.8,
    "liberate": 0.75,
    // 10.4:1, the widest mark on the site. It bottoms out on the height floor
    // below, so the ratio rule alone cannot bring it down far enough.
    "metaplex": 0.675,
    // 6.67:1, wide enough to bottom out on the 44px floor above, which left it
    // rendering half again as tall as the other wide wordmarks beside it.
    "company": 0.6
};

function sizeCloudLogo(img) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    // 80px is the old flat height and stays the ceiling, so the bar does not get
    // taller: anything squarer than about 3:1 is unchanged, and only the wide
    // wordmarks come down to match.
    //
    // The exponent decides how hard a wide mark is pulled in. At 0.5 (equal optical
    // area) the widest mark still ran half again as wide as the others across the
    // bar, because in a horizontal row width is what reads as "big". 0.75 leans the
    // balance towards matching width while keeping some area compensation, which
    // holds the whole set within about a quarter of each other.
    let height = Math.max(44, Math.min(80, 181.6 / Math.pow(ratio, 0.75)));
    // the nudge is applied after the clamp, so an override can go below the floor
    height *= LOGO_SCALE[img.dataset.slug] || 1;
    img.style.height = height + "px";
}

function slugify(category) {
    return category.toLowerCase().trim().replace(/\s+/g, "-");
}

function placeholderCopy(category) {
    const name = category.replace(/\b\w/g, (c) => c.toUpperCase());
    return "Placeholder copy for " + name + ". A line or two on what the work was, " +
           "what it had to do, and what shipped. Replaced per client in CLIENT_HERO.";
}

function pickCategoryMedia(category) {
    const items = portfolioGalleryData.filter((item) => item.category === category);
    return items.find((item) => item.type === "video") || items[0] || null;
}

// Builds one hero panel per client, in the same alphabetical order the logo cloud
// uses, so panel N and logo N are always the same client and the two stay in step.
function buildClientPanels() {
    const track = document.getElementById("hero-track");
    if (!track) return [];

    track.querySelectorAll(".hero-panel-client").forEach((el) => el.remove());

    const categories = orderedCategories();

    categories.forEach((category) => {
        const slug = slugify(category);
        const cfg = CLIENT_HERO[slug] || {};

        const panel = document.createElement("div");
        panel.className = "hero-panel hero-panel-client";
        panel.dataset.label = displayName(category);
        panel.dataset.filter = category;

        const container = document.createElement("div");
        container.className = "video-container";

        // the configured hero, else the first video in the client's folder,
        // else their first still standing in
        let desktop = cfg.desktop || null;
        let mobile = cfg.mobile || null;
        let poster = cfg.poster || null;
        // A configured poster with no configured video is a deliberate still hero,
        // so don't let the folder fallback put a video over the top of it.
        if (!desktop && !mobile && !poster) {
            const fallback = pickCategoryMedia(category);
            if (fallback && fallback.type === "video") {
                desktop = fallback.url;
                mobile = fallback.url;
            } else if (fallback) {
                poster = fallback.url;
            }
        }

        // A still hero gets a real <img>, not a <video> holding a poster: the poster
        // is only a placeholder for a source that never arrives, and a source-less
        // <video> renders inconsistently. Panels find their video with
        // querySelector("video"), so an <img> simply has none and is never played.
        // A poster alongside a video is not just a placeholder attribute: the still
        // is its own element, held on screen while the video downloads, and the video
        // then fades in over the top of it.
        let still = null;
        if (poster && (desktop || mobile)) {
            still = document.createElement("img");
            still.className = "hero-video hero-poster";
            still.alt = "";
            still.decoding = "async";
            still.src = poster;
        }

        let media;
        if (desktop || mobile) {
            media = document.createElement("video");
            media.className = "hero-video" + (still ? " hero-reveal" : "");
            media.muted = true;
            media.loop = true;
            media.playsInline = true;
            media.preload = "none";
            media.setAttribute("aria-label", "Light Work work for " + displayName(category));
            if (desktop) media.dataset.desktopSrc = desktop;
            if (mobile) media.dataset.mobileSrc = mobile;
            // only use the poster attribute when there is no still element doing the job
            if (poster && !still) media.poster = poster;
        } else {
            media = document.createElement("img");
            media.className = "hero-video hero-still";
            media.alt = "Light Work work for " + displayName(category);
            // not lazy: these panels sit off-screen under a transform, and a lazy
            // image there can stay unloaded until the slide is already showing
            media.decoding = "async";
            if (poster) media.src = poster;
        }
        const video = media;

        // Copy is not mounted in the card. It goes in a <template> the deck reads
        // and fades into its own layer once this card has finished sliding.
        const tpl = document.createElement("template");
        tpl.className = "panel-copy";

        const logo = document.createElement("img");
        logo.className = "hero-client-logo";
        logo.alt = displayName(category);
        logo.src = cfg.logo || (R2_BASE_URL + "/logos/" + slug + ".svg");

        const copyText = document.createElement("div");
        copyText.className = "copy-text";
        const para = document.createElement("p");
        para.innerHTML = cfg.copy || placeholderCopy(category);
        copyText.appendChild(para);

        // A card can carry a film button, an outbound link, or both. Film handlers
        // are not attached here: this lives in a <template> and is cloned on
        // arrival, which does not carry listeners, so the copy layer delegates.
        const arrow = " <span class=\"hero-cta-arrow\">&rarr;</span>";
        const actions = document.createElement("div");
        actions.className = "hero-actions";

        if (cfg.film && cfg.film.url) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "hero-cta";
            btn.dataset.film = cfg.film.url;
            if (cfg.film.square) btn.dataset.square = "1";
            btn.innerHTML = (cfg.film.label || "Watch the film") + arrow;
            actions.appendChild(btn);
        }

        if (cfg.link && cfg.link.href) {
            const a = document.createElement("a");
            a.className = "hero-cta";
            a.href = cfg.link.href;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.innerHTML = (cfg.link.label || "Visit the site") + arrow;
            actions.appendChild(a);
        }

        tpl.content.appendChild(logo);
        tpl.content.appendChild(copyText);
        if (actions.childElementCount) tpl.content.appendChild(actions);

        if (still) container.appendChild(still);
        container.appendChild(video);
        panel.appendChild(container);
        panel.appendChild(tpl);
        track.appendChild(panel);
    });

    return categories;
}

// keep every hero logo correctly sized across the mobile/desktop breakpoint
window.addEventListener("resize", () => {
    document.querySelectorAll(".hero-client-logo").forEach((img) => sizeHeroLogo(img));
    document.querySelectorAll(".filter-logo").forEach((img) => sizeCloudLogo(img));
});

// Single entry point for "this client is now selected", whether that came from a
// click in the logo cloud or from the deck being swiped onto their panel.
function applyFilter(category) {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === category);
    });
    if (currentFilter !== category) {
        currentFilter = category;
        loadGalleryItems();
    }
}

function createFilterButtons() {
    const container = document.getElementById('filter-buttons');
    if (!container) return;

    const marqueeTrack = document.createElement('div');
    marqueeTrack.className = 'filter-marquee-track';

    // Trying the cloud in slide order. Swap alphabeticalCategories() back in here
    // to return it to A-Z; nothing else depends on which one this is.
    const categories = ['all', ...orderedCategories()];

    function createButtonSet() {
        const set = document.createElement('div');
        set.className = 'filter-buttons-set';

        categories.forEach(category => {
            const button = document.createElement('button');
            button.className = 'filter-btn';
            if (category === 'all') button.classList.add('active');
            button.dataset.filter = category;

            const label = document.createElement('span');
            label.className = 'filter-label';
            label.textContent = displayName(category);
            button.appendChild(label);

            const logo = document.createElement('img');
            logo.alt = displayName(category);
            logo.className = 'filter-logo';
            logo.style.display = 'none';
            logo.onload = () => {
                logo.style.display = '';
                label.style.display = 'none';
                sizeCloudLogo(logo);
            };
            logo.dataset.slug = slugify(category);
            logo.src = `${R2_BASE_URL}/logos/${slugify(category)}.svg`;
            button.appendChild(logo);
            button.addEventListener('click', () => {
                applyFilter(category);
                if (heroDeck) heroDeck.goToFilter(category);
            });

            set.appendChild(button);
        });

        return set;
    }

    marqueeTrack.appendChild(createButtonSet());
    marqueeTrack.appendChild(createButtonSet());

    container.innerHTML = '';
    container.appendChild(marqueeTrack);
}

function getColumnCount() {
    if (window.innerWidth <= 480) return 1;
    if (window.innerWidth <= 768) return 2;
    if (window.innerWidth <= 1525) return 3;
    return 4;
}

function createGalleryItem(item) {
    const masonryItem = document.createElement('div');
    masonryItem.className = 'masonry-item';

    const wrapper = document.createElement('div');
    wrapper.className = 'media-wrapper';

    // Reserve space before media loads to prevent CLS
    if (item.width && item.height) {
        wrapper.style.aspectRatio = `${item.width} / ${item.height}`;
    }

    const mediaUrl = item.url;

    if (item.type === 'image') {
        const img = document.createElement('img');
        img.src = mediaUrl;
        img.alt = item.alt;
        img.loading = 'lazy';
        wrapper.appendChild(img);
    } else if (item.type === 'video') {
        const video = document.createElement('video');
        video.dataset.src = mediaUrl;
        video.loop = true;
        video.muted = true;
        video.playsInline = true;
        video.preload = 'none';
        video.setAttribute('aria-label', item.alt);
        wrapper.appendChild(video);
    }

    const infoOverlay = document.createElement('div');
    infoOverlay.className = 'media-info';

    // client name only on hover - the raw file name is not for visitors
    const projectName = document.createElement('p');
    projectName.className = 'project-name';
    projectName.textContent = displayName(item.category);

    infoOverlay.appendChild(projectName);
    wrapper.appendChild(infoOverlay);
    masonryItem.appendChild(wrapper);

    wrapper.addEventListener('click', () => lbOpen(item));

    return masonryItem;
}

function loadGalleryItems() {
    const grid = document.getElementById('masonry-grid');
    if (!grid) return;

    activeObservers.forEach(obs => obs.disconnect());
    activeObservers = [];
    grid.innerHTML = '';

    const columnCount = getColumnCount();
    for (let i = 0; i < columnCount; i++) {
        const column = document.createElement('div');
        column.className = 'masonry-column';
        grid.appendChild(column);
    }

    const filteredData = currentFilter === 'all'
        ? portfolioGalleryData
        : portfolioGalleryData.filter(item => item.category === currentFilter);

    const shuffled = [...filteredData];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const columns = grid.querySelectorAll('.masonry-column');

    shuffled.forEach((item, index) => {
        const columnIndex = index % columnCount;
        const masonryItem = createGalleryItem(item);
        columns[columnIndex].appendChild(masonryItem);
        observeElement(masonryItem);
    });

}

function observeElement(element) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const video = entry.target.querySelector('video');
                const img = entry.target.querySelector('img');

                if (video) {
                    if (video.dataset.src && !video.src) {
                        video.src = video.dataset.src;
                        video.load();
                    }
                    if (video.readyState >= 2) {
                        entry.target.classList.add('visible');
                        video.play().catch(() => {});
                    } else {
                        video.addEventListener('loadeddata', () => {
                            entry.target.classList.add('visible');
                            video.play().catch(() => {});
                        }, { once: true });
                    }
                } else if (img) {
                    if (img.complete && img.naturalHeight !== 0) {
                        entry.target.classList.add('visible');
                    } else {
                        img.addEventListener('load', () => entry.target.classList.add('visible'), { once: true });
                        img.addEventListener('error', () => entry.target.classList.add('visible'), { once: true });
                    }
                } else {
                    entry.target.classList.add('visible');
                }
            } else {
                const video = entry.target.querySelector('video');
                if (video && video.src) video.pause();
            }
        });
    }, { threshold: 0.1, rootMargin: '50px' });

    observer.observe(element);
    activeObservers.push(observer);
}

// ===== Hero Video =====
function setVideoSource() {
    if (!heroVideo) return;

    const isMobile = window.innerWidth <= 768;
    const newSrc = isMobile ? heroVideo.dataset.mobileSrc : heroVideo.dataset.desktopSrc;
    const newPoster = isMobile ? heroVideo.dataset.mobilePoster : heroVideo.dataset.desktopPoster;

    if (newPoster) heroVideo.poster = newPoster;

    const sourceEl = heroVideo.querySelector('source');
    if (sourceEl && sourceEl.src !== newSrc) {
        sourceEl.src = newSrc;
        heroVideo.load();
    }
}

// ===== Marquee Drag/Swipe =====
function initMarqueeScroll(track) {
    const AUTO_SPEED = 0.8;
    let currentX = 0;
    let currentSpeed = -AUTO_SPEED;
    let isDragging = false;
    let hasInteracted = false;
    let dragStartX = 0;
    let dragStartCurrentX = 0;
    let lastPointerX = 0;
    let pointerVelocity = 0;
    let didDrag = false;

    // Cache setWidth — reading offsetWidth inside RAF causes layout reflow every frame
    // Also watch for size changes as logos load in (they change button widths)
    let setWidth = 0;
    function updateSetWidth() {
        const set = track.querySelector('.filter-buttons-set');
        setWidth = set ? set.offsetWidth : 0;
    }
    updateSetWidth();
    window.addEventListener('resize', updateSetWidth);
    if (window.ResizeObserver) {
        const ro = new ResizeObserver(updateSetWidth);
        const firstSet = track.querySelector('.filter-buttons-set');
        if (firstSet) ro.observe(firstSet);
    }

    function wrap(x) {
        if (!setWidth) return x;
        while (x <= -setWidth) x += setWidth;
        while (x > 0) x -= setWidth;
        return x;
    }

    function tick() {
        if (!isDragging) {
            currentSpeed += (-AUTO_SPEED - currentSpeed) * 0.1;
            currentX = wrap(currentX + currentSpeed);
            track.style.transform = `translateX(${currentX}px)`;
        }
        requestAnimationFrame(tick);
    }

    function onStart(clientX) {
        isDragging = true;
        didDrag = false;
        dragStartX = clientX;
        dragStartCurrentX = currentX;
        lastPointerX = clientX;
        pointerVelocity = 0;
    }

    function onMove(clientX) {
        const deltaX = clientX - dragStartX;
        pointerVelocity = clientX - lastPointerX;
        lastPointerX = clientX;
        currentX = wrap(dragStartCurrentX + deltaX);
        if (Math.abs(deltaX) > 4) didDrag = true;
        track.style.transform = `translateX(${currentX}px)`;
    }

    function onEnd() {
        if (!isDragging) return;
        isDragging = false;
        currentSpeed = pointerVelocity;
    }

    track.addEventListener('mousedown', (e) => { onStart(e.clientX); e.preventDefault(); });
    document.addEventListener('mousemove', (e) => { if (isDragging) onMove(e.clientX); });
    document.addEventListener('mouseup', () => { if (isDragging) isDragging = false; });

    track.addEventListener('touchstart', (e) => onStart(e.touches[0].clientX), { passive: true });
    track.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        onMove(e.touches[0].clientX);
        e.preventDefault();
    }, { passive: false });
    track.addEventListener('touchend', onEnd);

    // Block button clicks if the gesture was a drag, not a tap
    track.addEventListener('click', (e) => { if (didDrag) e.stopPropagation(); }, true);

    tick();
}

// ===== Film lightbox =====
// The same component the films page uses: native controls, preload="none" so
// nothing downloads until it is opened, a close button so clicking the scrubber
// does not dismiss it, backdrop click and Escape to close, and the page blurred
// behind. Its own overlay, separate from the silent grid lightbox below, because
// the two want opposite behaviour.
const filmLb = document.createElement("div");
filmLb.id = "film-lb";
filmLb.innerHTML =
    '<div id="film-panel">' +
    '  <button id="film-close" type="button" aria-label="Close">&#10005;</button>' +
    '  <video id="film-video" controls preload="none" playsinline></video>' +
    '</div>';
document.body.appendChild(filmLb);

const filmPanel = filmLb.querySelector("#film-panel");
const filmVideo = filmLb.querySelector("#film-video");
let filmPausedHero = null;

function openFilm(url, square) {
    if (!url) return;

    // hand the card's own video over to the film rather than run both at once
    const playing = document.querySelector(".hero-panel video");
    filmPausedHero = null;
    document.querySelectorAll(".hero-panel video").forEach((v) => {
        if (!v.paused) { v.pause(); filmPausedHero = filmPausedHero || v; }
    });
    void playing;

    filmPanel.classList.toggle("square", !!square);
    filmVideo.src = url;
    filmLb.classList.add("open");
    const page = document.getElementById("home-page");
    if (page) page.classList.add("lb-open");
    document.body.style.overflow = "hidden";
    filmVideo.play().catch(() => {});
}

function closeFilm() {
    if (!filmLb.classList.contains("open")) return;
    filmLb.classList.remove("open");
    const page = document.getElementById("home-page");
    if (page) page.classList.remove("lb-open");
    document.body.style.overflow = "";
    filmVideo.pause();
    filmVideo.removeAttribute("src");
    filmVideo.load();
    if (filmPausedHero) {
        filmPausedHero.play().catch(() => {});
        filmPausedHero = null;
    }
}

filmLb.addEventListener("click", (e) => { if (e.target === filmLb) closeFilm(); });
filmLb.querySelector("#film-close").addEventListener("click", closeFilm);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeFilm(); });

// The hero copy is cloned in on every arrival, so the click is delegated from the
// copy layer rather than bound to each button.
const heroCopyLayer = document.getElementById("hero-copy");
if (heroCopyLayer) {
    heroCopyLayer.addEventListener("click", (e) => {
        const btn = e.target.closest(".hero-cta");
        if (!btn || !btn.dataset.film) return;
        e.preventDefault();
        btn.blur();
        openFilm(btn.dataset.film, btn.dataset.square === "1");
    });
}

// ===== Lightbox =====
const lbEl = document.createElement('div');
lbEl.id = 'lb';
const lbImg = document.createElement('img');
const lbVid = document.createElement('video');
lbVid.loop = true;
lbVid.muted = true;
lbVid.playsInline = true;
lbVid.autoplay = true;
lbEl.appendChild(lbImg);
lbEl.appendChild(lbVid);
document.body.appendChild(lbEl);

function lbOpen(item) {
    if (window.innerWidth <= 768) return;
    lbImg.classList.remove('lb-active');
    lbVid.classList.remove('lb-active');
    if (item.type === 'video') {
        lbVid.src = item.url;
        lbVid.load();
        lbVid.play().catch(() => {});
        lbVid.classList.add('lb-active');
    } else {
        lbImg.src = item.url;
        lbImg.classList.add('lb-active');
    }
    lbEl.classList.add('open');
    document.body.style.overflow = 'hidden';
}

function lbClose() {
    lbEl.classList.remove('open');
    document.body.style.overflow = '';
    setTimeout(() => {
        lbVid.pause();
        lbVid.src = '';
        lbImg.src = '';
        lbImg.classList.remove('lb-active');
        lbVid.classList.remove('lb-active');
    }, 300);
}

lbEl.addEventListener('click', lbClose);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') lbClose(); });

// ===== Initialize =====
window.addEventListener('load', async () => {
    if (heroVideo) {
        heroVideo.addEventListener('loadeddata', () => {
            heroVideo.play().catch(() => {});
        });

        setVideoSource();
        setTimeout(() => heroVideo.play().catch(() => {}), 1000);
    }

    await fetchMediaFromWorker();
    createFilterButtons();

    // one hero panel per client, in the same alphabetical order as the cloud
    buildClientPanels();
    if (heroDeck) {
        heroDeck.refresh();
        // swiping the deck selects that client in the cloud and filters the grid
        heroDeck.setOnChange((filter) => applyFilter(filter));
    }

    loadGalleryItems();

    const marqueeTrack = document.querySelector('.filter-marquee-track');
    if (marqueeTrack) initMarqueeScroll(marqueeTrack);

    setTimeout(() => transitionOverlay.classList.add('loaded'), 100);
});
