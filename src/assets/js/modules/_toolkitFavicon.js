import { _faviconAnimation } from "../utils/_faviconAnimation";

// toolkit tab icon: the square spins in, then the T and the dot; once on load, on a loop while the tab is hidden
// usage: _toolkitFavicon.init(), _toolkitFavicon.frame(progress) is the svg
const _clamp = (value) => Math.min(Math.max(value, 0), 1);
const _part = (progress, start, end) => _clamp((progress - start) / (end - start));
const _out = (t) => 1 - (1 - t) ** 3;
const _back = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const _mix = (from, to, t) => from.map((value, i) => Math.round(value + (to[i] - value) * t));

export const _toolkitFavicon = {
    // square 0–.3, bar .25–.4, stem .35–.5, dot .48–.6, ring .52–.7, wobble .72–.88, out .88–1
    frame(progress) {
        const _square = _part(progress, 0, 0.3);
        const _bar = _back(_part(progress, 0.25, 0.4));
        const _stem = _back(_part(progress, 0.35, 0.5));
        const _dot = _back(_part(progress, 0.48, 0.6));
        const _ring = _out(_part(progress, 0.52, 0.7));
        const _hold = _part(progress, 0.72, 0.88);
        const _exit = _part(progress, 0.88, 1) ** 3;

        // a blue circle turns into the dark square as it spins
        const _scale = _back(_square) * (1 - _exit);
        const _rotate = (1 - _out(_square)) * -270 + Math.sin(_hold * Math.PI * 3) * 10 * (1 - _hold) + _exit * 180;
        const _radius = 32 - 18 * _out(_square);
        const [_r, _g, _b] = _mix([91, 143, 224], [17, 17, 19], _out(_part(progress, 0.1, 0.35)));

        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
            <g transform="translate(32 32) rotate(${_rotate.toFixed(1)}) scale(${_scale.toFixed(3)}) translate(-32 -32)">
                <rect width="64" height="64" rx="${_radius.toFixed(1)}" fill="rgb(${_r} ${_g} ${_b})" />
                ${_bar > 0.01 ? `<rect x="12" y="14" width="${(10 + 24 * _bar).toFixed(1)}" height="10" rx="5" fill="#fff" />` : ""}
                ${_stem > 0.01 ? `<rect x="24" y="14" width="10" height="${(10 + 26 * _stem).toFixed(1)}" rx="5" fill="#fff" />` : ""}
                ${_ring > 0.01 && _ring < 0.99 ? `<circle cx="45" cy="45" r="${(6 + 14 * _ring).toFixed(1)}" fill="none" stroke="#5b8fe0" stroke-width="${(3 * (1 - _ring)).toFixed(2)}" />` : ""}
                ${_dot > 0.01 ? `<circle cx="45" cy="45" r="${(6 * _dot).toFixed(2)}" fill="#5b8fe0" />` : ""}
            </g>
        </svg>`;
    },

    init() {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        // the intro stops on the full logo, before the wobble
        const _intro = new _faviconAnimation({ svg: (progress) => this.frame(progress * 0.71), steps: 72, loop: false, autoplay: false });
        const _loop = new _faviconAnimation({ svg: (progress) => this.frame(progress), steps: 120, autoplay: false });

        // opened in a background tab, it starts on the loop
        if (document.hidden) _loop.play();
        else _intro.play();

        document.addEventListener("visibilitychange", () => {
            if (document.hidden) _loop.play();
            else _loop.stop();
        });
    },
};
