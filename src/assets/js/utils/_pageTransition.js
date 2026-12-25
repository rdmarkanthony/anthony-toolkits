// a page transition, the look is css: page-transition.css
// usage: data-page-transition="circle" on a link or a parent, then _pageTransition.init()
// every page needs this in its <head>, it passes the name on:
// <script>try{const t=JSON.parse(sessionStorage.pageTransition);sessionStorage.removeItem("pageTransition");if(Date.now()-t.time<1e4)document.documentElement.dataset.pageEnter=t.name}catch{}</script>
export const _pageTransition = {
    key: "pageTransition",
    root: document.documentElement,
    ready: false,
    leaving: false,
    timeout: 2000,

    init() {
        if (_pageTransition.ready) return;
        _pageTransition.ready = true;

        window.addEventListener("click", (e) => {
            const link = e.target.closest("a[href]");
            const name = link?.closest("[data-page-transition]")?.dataset.pageTransition;
            if (name === undefined || name === "false" || _pageTransition.skip(link, e)) return;

            e.preventDefault();

            const rect = link.getBoundingClientRect();
            const point = e.detail ? { x: e.clientX, y: e.clientY } : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };

            this.leave(link.href, name || "fade", point);
        });

        window.addEventListener("pageshow", (e) => {
            if (!e.persisted) return;

            _pageTransition.leaving = false;
            delete _pageTransition.root.dataset.pageLeave;
        });
    },

    // from code: _pageTransition.leave("/thank-you/", "circle")
    async leave(url, name = "fade", point) {
        if (_pageTransition.leaving) return;
        _pageTransition.leaving = true;

        const _before = new Set(document.getAnimations());

        const _point = point ?? { x: innerWidth / 2, y: innerHeight / 2 };
        _pageTransition.root.style.setProperty("--page-x", `${_point.x}px`);
        _pageTransition.root.style.setProperty("--page-y", `${_point.y}px`);
        _pageTransition.root.style.setProperty("--page-scroll", `${scrollY}px`);
        delete _pageTransition.root.dataset.pageEnter;
        _pageTransition.root.dataset.pageLeave = name;

        const _animations = document.getAnimations().filter((animation) => !_before.has(animation) && animation.effect?.getComputedTiming().endTime < Infinity);
        await Promise.race([Promise.all(_animations.map((animation) => animation.finished.catch(() => {}))), _pageTransition.wait(this.timeout)]);

        try {
            sessionStorage.setItem(_pageTransition.key, JSON.stringify({ name, time: Date.now() }));
        } catch {}

        location.href = url;
    },

    wait(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    },

    skip(link, e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return true;
        if ((link.target && link.target !== "_self") || link.hasAttribute("download") || link.origin !== location.origin) return true;
        if (link.getAttribute("href").startsWith("#")) return true;

        return link.pathname === location.pathname && link.search === location.search && link.hash !== "";
    },
};
