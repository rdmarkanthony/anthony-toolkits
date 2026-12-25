import { _emitter } from "./_emitter";

// animates the tab icon, each frame drawn once to a small png, then swapped on a timer
// usage: new _faviconAnimation({ svg: (progress) => "<svg>...</svg>", steps, fps, loop, autoplay, size, events })
// or files: new _faviconAnimation({ frames: { count, path, type, digits, step }, fps })
// one plays at a time, play() stops the other; safari keeps the first icon, reduced motion shows the first frame (last with loop: false)
export class _faviconAnimation extends _emitter {
    static active = null;

    constructor(props = {}) {
        super(props.events);

        this.svg = props.svg ?? null;
        this.files = this.createFiles(props.frames);
        this.steps = this.files.length || props.steps || 60;
        this.fps = props.fps ?? 30;
        this.loop = props.loop ?? true;
        this.autoplay = props.autoplay ?? true;
        this.size = props.size ?? 64;

        this.urls = new Array(this.steps).fill(null);
        this.current = -1;
        this.elapsed = 0;
        this.start = 0;
        this.timer = null;
        this.worker = null;
        this.playing = false;
        this.drawing = false;
        this.ready = false;
        this.destroyed = false;

        this.el = {
            link: document.createElement("link"),
            icons: [],
            canvas: document.createElement("canvas"),
        };
        this.context = this.el.canvas.getContext("2d");

        this.init();
    }

    init() {
        this.el.link.rel = "icon";
        this.el.canvas.width = this.el.canvas.height = this.size;

        this.emit("init");

        if (this.autoplay) this.play();
    }

    createFiles(frames) {
        if (!frames?.count) return [];

        const { count, path = "", type = "png", digits = String(count - 1).length, step = 1 } = frames;
        const _files = [];

        for (let i = 0; i < count; i += Math.max(step, 1)) _files.push(`${path}${String(i).padStart(digits, "0")}.${type}`);

        return _files;
    }

    // file, or the svg as a data url, used until its png is drawn
    source(index) {
        return this.files[index] ?? `data:image/svg+xml,${encodeURIComponent(this.svg?.(index / this.steps) ?? "")}`;
    }

    async draw(src) {
        const _img = new Image();
        _img.src = src;
        await _img.decode();

        // contain, centered
        const _scale = Math.min(this.size / _img.naturalWidth, this.size / _img.naturalHeight);
        const _width = _img.naturalWidth * _scale;
        const _height = _img.naturalHeight * _scale;

        this.context.clearRect(0, 0, this.size, this.size);
        this.context.drawImage(_img, (this.size - _width) / 2, (this.size - _height) / 2, _width, _height);

        return this.el.canvas.toDataURL("image/png");
    }

    async prepare() {
        if (this.drawing || this.ready) return;
        this.drawing = true;

        for (let i = 0; i < this.steps; i++) {
            if (this.destroyed) return;
            if (this.urls[i]) continue;

            // a cross-origin file can't be read back, it keeps its own url
            try {
                this.urls[i] = await this.draw(this.source(i));
            } catch {}
        }

        this.drawing = false;
        this.ready = true;
        this.emit("ready");
    }

    attach() {
        if (this.el.link.isConnected) return;
        if (_faviconAnimation.active && _faviconAnimation.active !== this) _faviconAnimation.active.stop();
        _faviconAnimation.active = this;

        // the page's own icons, put back on stop()
        this.el.icons = [...document.querySelectorAll('link[rel~="icon"]')];
        this.el.icons.forEach((icon) => icon.remove());
        document.head.append(this.el.link);
    }

    detach() {
        this.el.link?.remove();
        this.el.icons.forEach((icon) => document.head.append(icon));
        this.el.icons = [];
        if (_faviconAnimation.active === this) _faviconAnimation.active = null;
    }

    play() {
        if (this.playing || this.destroyed) return;

        this.attach();

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return this.show(this.loop ? 0 : this.steps - 1);

        this.playing = true;
        this.start = performance.now() - this.elapsed;
        this.prepare();

        // not rAF, it stops in background tabs; setInterval if a worker isn't allowed (csp)
        this.worker ??= _faviconAnimation.createTimer();
        if (this.worker) {
            this.worker.onmessage = () => this.tick();
            this.worker.postMessage(1000 / this.fps);
        } else {
            this.timer = setInterval(() => this.tick(), 1000 / this.fps);
        }
        this.tick();

        this.emit("play");
    }

    tick() {
        this.elapsed = performance.now() - this.start;
        const _index = Math.floor(this.elapsed / (1000 / this.fps));

        if (!this.loop && _index >= this.steps) {
            this.show(this.steps - 1);
            this.pause();
            this.elapsed = 0;
            this.emit("complete");
            return;
        }

        this.show(_index % this.steps);
    }

    show(index) {
        if (index === this.current) return;
        this.current = index;

        const _href = this.urls[index] ?? this.source(index);

        if (_href.startsWith("data:")) this.el.link.type = _href.startsWith("data:image/svg") ? "image/svg+xml" : "image/png";
        else this.el.link.removeAttribute("type");

        this.el.link.href = _href;

        this.emit("update");
    }

    pause() {
        if (!this.playing) return;

        this.worker?.postMessage(0);
        clearInterval(this.timer);
        this.timer = null;
        this.playing = false;

        this.emit("pause");
    }

    // back to the page's own icon
    stop() {
        this.pause();
        this.elapsed = 0;
        this.current = -1;
        this.detach();

        this.emit("stop");
    }

    destroy() {
        this.stop();
        this.destroyed = true;
        this.worker?.terminate();
        this.worker = null;
        this.urls = [];
        this.el.link = null;
        this.el.canvas = null;
        this.context = null;
    }

    // a worker timer keeps its pace in background tabs, setInterval there drops to once a second
    static createTimer() {
        try {
            const _code = "let t; onmessage = (e) => { clearInterval(t); if (e.data) t = setInterval(() => postMessage(0), e.data); };";
            return new Worker(URL.createObjectURL(new Blob([_code], { type: "text/javascript" })));
        } catch {
            return null;
        }
    }
}
