import { _faviconAnimation } from "../utils/_faviconAnimation";

// toolkit tab icon: the square comes in, then the T and the dot, on a loop; flamboyant while the tab is hidden
// usage: _toolkitFavicon.init(), _toolkitFavicon.frame(progress) is the flamboyant svg, calm(progress) the plain one
const _clamp = (value) => Math.min(Math.max(value, 0), 1);
const _part = (progress, start, end) => _clamp((progress - start) / (end - start));
const _out = (t) => 1 - (1 - t) ** 3;
const _back = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const _mix = (from, to, t) => from.map((value, i) => Math.round(value + (to[i] - value) * t));

export const _toolkitFavicon = {
    svg({ rotate = 0, scale = 1, opacity = 1, radius = 14, color = [17, 17, 19], bar = 1, stem = 1, dot = 1, ring = 0 }) {
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
            <g opacity="${opacity.toFixed(2)}" transform="translate(32 32) rotate(${rotate.toFixed(1)}) scale(${scale.toFixed(3)}) translate(-32 -32)">
                <rect width="64" height="64" rx="${radius.toFixed(1)}" fill="rgb(${color.join(" ")})" />
                ${bar > 0.01 ? `<rect x="12" y="14" width="${(10 + 24 * bar).toFixed(1)}" height="10" rx="5" fill="#fff" />` : ""}
                ${stem > 0.01 ? `<rect x="24" y="14" width="10" height="${(10 + 26 * stem).toFixed(1)}" rx="5" fill="#fff" />` : ""}
                ${ring > 0.01 && ring < 0.99 ? `<circle cx="45" cy="45" r="${(6 + 14 * ring).toFixed(1)}" fill="none" stroke="#5b8fe0" stroke-width="${(3 * (1 - ring)).toFixed(2)}" />` : ""}
                ${dot > 0.01 ? `<circle cx="45" cy="45" r="${(6 * dot).toFixed(2)}" fill="#5b8fe0" />` : ""}
            </g>
        </svg>`;
    },

    // square 0–.2, bar .2–.35, stem .3–.45, dot .42–.55, hold, fade .88–1
    calm(progress) {
        return this.svg({
            scale: 0.6 + 0.4 * _out(_part(progress, 0, 0.2)),
            opacity: _out(_part(progress, 0, 0.12)) * (1 - _part(progress, 0.88, 1)),
            bar: _out(_part(progress, 0.2, 0.35)),
            stem: _out(_part(progress, 0.3, 0.45)),
            dot: _back(_part(progress, 0.42, 0.55)),
        });
    },

    // square 0–.3, bar .25–.4, stem .35–.5, dot .48–.6, ring .52–.7, wobble .72–.88, out .88–1
    frame(progress) {
        const _square = _part(progress, 0, 0.3);
        const _hold = _part(progress, 0.72, 0.88);
        const _exit = _part(progress, 0.88, 1) ** 3;

        // a blue circle turns into the dark square as it spins
        return this.svg({
            rotate: (1 - _out(_square)) * -270 + Math.sin(_hold * Math.PI * 3) * 10 * (1 - _hold) + _exit * 180,
            scale: _back(_square) * (1 - _exit),
            radius: 32 - 18 * _out(_square),
            color: _mix([91, 143, 224], [17, 17, 19], _out(_part(progress, 0.1, 0.35))),
            bar: _back(_part(progress, 0.25, 0.4)),
            stem: _back(_part(progress, 0.35, 0.5)),
            dot: _back(_part(progress, 0.48, 0.6)),
            ring: _out(_part(progress, 0.52, 0.7)),
        });
    },

    init() {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        const _calm = new _faviconAnimation({ svg: (progress) => this.calm(progress), steps: 150, autoplay: false });
        const _flamboyant = new _faviconAnimation({ svg: (progress) => this.frame(progress), steps: 120, autoplay: false });

        // play() stops the other one
        const _update = () => (document.hidden ? _flamboyant : _calm).play();

        _update();
        document.addEventListener("visibilitychange", _update);
    },
};
