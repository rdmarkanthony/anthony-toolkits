import { DateTime } from "luxon";

import { _event } from "./utils/_event";
import { _enquire } from "./utils/_enquire";
import { _device } from "./utils/_device";
import { _load } from "./utils/_load";
import { _pageTransition } from "./utils/_pageTransition";
import { _preloader } from "./utils/_preloader";
import { _logoIntro } from "./utils/_logoIntro";
import { _emitter } from "./utils/_emitter";
import { _filter } from "./utils/_filter";
import { _urlVars } from "./utils/_urlVars";
import { _autocomplete } from "./utils/_autocomplete";
import { _inview } from "./utils/_inview";
import { _splitText } from "./utils/_splitText";
import { _animate } from "./utils/_animate";
import { _countUp } from "./utils/_countUp";
import { _rollingDigit } from "./utils/_rollingDigit";
import { _typing } from "./utils/_typing";
import { _scrambleText } from "./utils/_scrambleText";
import { _textRoll } from "./utils/_textRoll";
import { _weightHover } from "./utils/_weightHover";
import { _weightPop } from "./utils/_weightPop";
import { _threeBackground } from "./utils/_threeBackground";
import { _threeParticles } from "./utils/_threeParticles";
import { _threeBlobs } from "./utils/_threeBlobs";
import { _threeGlow } from "./utils/_threeGlow";
import { _threeText } from "./utils/_threeText";
import { _threeReveal } from "./utils/_threeReveal";
import { _threeDotGrid } from "./utils/_threeDotGrid";
import { _countdownTimer } from "./utils/_countdownTimer";
import { _datePicker } from "./utils/_datePicker";
import { _tabs } from "./utils/_tabs";
import { _tooltip } from "./utils/_tooltip";
import { _toast } from "./utils/_toast";
import { _hoverIndicator } from "./utils/_hoverIndicator";
import { _accordion } from "./utils/_accordion";
import { _dropdown } from "./utils/_dropdown";
import { _header } from "./utils/_header";
import { _scrollSpy } from "./utils/_scrollSpy";
import { _scrollProgress } from "./utils/_scrollProgress";
import { _share } from "./utils/_share";
import { _groupHeight } from "./utils/_groupHeight";
import { _lightbox } from "./utils/_lightbox";
import { _lightboxGallery } from "./utils/_lightboxGallery";
import { _lazyLoad } from "./utils/_lazyLoad";
import { _selectBox } from "./utils/_selectBox";
import { _formValidation } from "./utils/_formValidation";
import { _rangeSlider } from "./utils/_rangeSlider";
import { _videoPlayer } from "./utils/_videoPlayer";
import { _videoControls } from "./utils/_videoControls";
import { _plyr } from "./utils/_plyr";
import { _youtubePlayer } from "./utils/_youtubePlayer";
import { _hlsVideo } from "./utils/_hlsVideo";
import { _autoScroll, _autoScrollHash } from "./utils/_autoScroll";
import { _parallax, _parallaxScroller, _parallaxOffset, _parallaxBackground, _parallaxFloating } from "./utils/_parallax";
import { _canvasBanner } from "./utils/_canvasBanner";
import { _smoothScroll } from "./utils/_smoothScroll";
import { _themeScroller } from "./utils/_themeScroller";
import { _cursorBubble } from "./utils/_cursorBubble";
import { _magnetic } from "./utils/_magnetic";
import { _hoverFill } from "./utils/_hoverFill";
import { _ripple } from "./utils/_ripple";
import { _holdButton } from "./utils/_holdButton";
import { _stateButton } from "./utils/_stateButton";
import { _lottie } from "./utils/_lottie";
import { _googleMap } from "./utils/_googleMap";
import { _qrCode } from "./utils/_qrCode";
import { _faviconAnimation } from "./utils/_faviconAnimation";
import { _toolkitFavicon } from "./modules/_toolkitFavicon";
import { _peekSlider } from "./utils/_peekSlider";
import { _snapSlider } from "./utils/_snapSlider";
import { _scrollbarSlider } from "./utils/_scrollbarSlider";
import { _horizontalLoop } from "./utils/_horizontalLoop";
import { _comicSlider } from "./utils/_comicSlider";
import { _deckSlider } from "./utils/_deckSlider";

Object.assign(window, {
    DateTime,
    _event,
    _enquire,
    _device,
    _load,
    _pageTransition,
    _preloader,
    _logoIntro,
    _emitter,
    _filter,
    _urlVars,
    _autocomplete,
    _inview,
    _splitText,
    _animate,
    _countUp,
    _rollingDigit,
    _typing,
    _scrambleText,
    _textRoll,
    _weightHover,
    _weightPop,
    _threeBackground,
    _threeParticles,
    _threeBlobs,
    _threeGlow,
    _threeText,
    _threeReveal,
    _threeDotGrid,
    _countdownTimer,
    _datePicker,
    _tabs,
    _tooltip,
    _toast,
    _hoverIndicator,
    _accordion,
    _dropdown,
    _header,
    _scrollSpy,
    _scrollProgress,
    _share,
    _groupHeight,
    _lightbox,
    _lightboxGallery,
    _lazyLoad,
    _selectBox,
    _formValidation,
    _rangeSlider,
    _videoPlayer,
    _videoControls,
    _plyr,
    _youtubePlayer,
    _hlsVideo,
    _autoScroll,
    _autoScrollHash,
    _parallax,
    _parallaxScroller,
    _parallaxOffset,
    _parallaxBackground,
    _parallaxFloating,
    _canvasBanner,
    _smoothScroll,
    _themeScroller,
    _cursorBubble,
    _magnetic,
    _hoverFill,
    _ripple,
    _holdButton,
    _stateButton,
    _lottie,
    _googleMap,
    _qrCode,
    _faviconAnimation,
    _toolkitFavicon,
    _peekSlider,
    _snapSlider,
    _scrollbarSlider,
    _horizontalLoop,
    _comicSlider,
    _deckSlider,
});

const _headerContent = document.querySelector(".header-content");
const _footer = document.querySelector(".footer-content");

// skipped on bare demo pages, so a demo _header keeps its own
_event.resize(() => {
    if (_headerContent) document.body.style.setProperty("--header-height", `${_headerContent.offsetHeight}px`);
    if (_footer) document.body.style.setProperty("--footer-height", `${_footer.offsetHeight}px`);
});

_autoScrollHash();
_toolkitFavicon.init();

document.addEventListener("click", (e) => {
    if (e.target.closest("#components-directory a")) return _lightbox.close();
    if (!e.target.closest("[data-directory-open]")) return;
    e.preventDefault();
    new _lightbox({ target: "#components-directory" });
});
if (location.hash === "#components-directory") new _lightbox({ target: "#components-directory" });

// favorite stars on the home cards and the directory, pop in on screen, loop while their link is hovered
// the noto star starts and ends as a spark, so it rests on a full frame
const _starRest = 70;
document.querySelectorAll(".js-favorite").forEach((target) => {
    const _star = new _lottie({ target, play: "none" });
    const _link = target.closest("a");

    _star.ready.then((animation) => {
        if (_star.reduce) return animation.goToAndStop(_starRest, true);
        // segments change totalFrames, so the full length is kept
        const _end = animation.totalFrames;
        new _inview({ target, callback: () => animation.playSegments([0, _starRest], true) });

        _link.addEventListener("pointerenter", () => {
            animation.setLoop(true);
            animation.playSegments([0, _end], true);
        });
        _link.addEventListener("pointerleave", () => {
            const _frame = Math.floor(animation.firstFrame + animation.currentFrame);
            animation.setLoop(false);
            animation.playSegments([[_frame, _end], [0, _starRest]], true);
        });
    });
});

document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-starter-open]")) return;
    e.preventDefault();
    new _lightbox({ target: "#starter-kit" });
});
if (location.hash === "#starter-kit") new _lightbox({ target: "#starter-kit" });

document.querySelector("[data-starter-copy]")?.addEventListener("click", async (e) => {
    const _button = e.currentTarget;
    await navigator.clipboard.writeText(document.querySelector("[data-starter-files] code").textContent);
    _button.textContent = "Copied";
    setTimeout(() => (_button.textContent = "Copy file list"), 2000);
});

document.addEventListener("click", (e) => {
    const _link = e.target.closest("a[data-auto-scroll]");
    if (!_link) return;

    const _url = new URL(_link.href);
    if (_url.pathname !== location.pathname) return;

    const _target = _url.hash.length > 1 ? document.getElementById(_url.hash.slice(1)) : document.body;
    if (!_target) return;

    e.preventDefault();
    _autoScroll({ target: _target });
});

const _searchItems = JSON.parse(document.getElementById("search-items")?.textContent ?? "[]");
const _escapeHTML = (text) => String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

document.querySelectorAll("[data-search]").forEach((form) => {
    const _onHome = form.hasAttribute("data-home-search");

    new _autocomplete({
        input: form.querySelector("[data-search-input]"),
        list: form.querySelector("[data-search-list]"),
        items: _searchItems,
        match: (item, query) => _filter.match(item.text, query),
        render: (item) => `<span class="font-medium">${_escapeHTML(item.label)}</span><span class="shrink-0 text-sm whitespace-nowrap text-kit-muted">${_escapeHTML(item.category)}</span>`,
        more: _onHome ? null : (value, total) => ({ url: `/?q=${encodeURIComponent(value)}`, html: `<span class="font-medium text-kit-accent">See all ${total} results</span>` }),
        empty: _onHome ? null : (value) => `<p class="px-4 py-3 text-kit-muted">No components match “${_escapeHTML(value)}”.</p>`,
        optionClass: "flex items-baseline justify-between gap-4 rounded-2xl px-4 py-3 transition-colors duration-200 aria-selected:bg-kit-surface",
    });
});

const _menu = document.querySelector("[data-mobile-menu]");
const _menuButton = document.querySelector("[data-mobile-menu-open]");
const _pageParts = [_headerContent, document.querySelector(".main-content"), _footer].filter(Boolean);

const _toggleMenu = (open) => {
    if (!_menu || open === _menu.hasAttribute("data-open")) return;

    _menu.toggleAttribute("data-open", open);
    _menuButton.setAttribute("aria-expanded", String(open));
    document.documentElement.classList.toggle("overflow-hidden", open);
    _pageParts.forEach((part) => (part.inert = open));

    (open ? _menu.querySelector("button[data-mobile-menu-close]") : _menuButton).focus({ preventScroll: true });
};

if (_menu) {
    _menuButton.addEventListener("click", () => _toggleMenu(true));
    _menu.addEventListener("click", (e) => e.target.closest("[data-mobile-menu-close], a") && _toggleMenu(false));
    document.addEventListener("keydown", (e) => e.key === "Escape" && !e.defaultPrevented && _toggleMenu(false));
    window.matchMedia("(min-width: 992px)").addEventListener("change", (e) => e.matches && _toggleMenu(false));
}
