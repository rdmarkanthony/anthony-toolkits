import { _emitter } from "./_emitter";
import { _event } from "./_event";
import { _rangeSlider } from "./_rangeSlider";
import { _dropdown } from "./_dropdown";

// our own video player: controls on a _videoPlayer's video (mp4, blob, m3u8, live), styles in vidkit.css
// usage: new _vidkit({ player, theme, accent, progress, controls, speeds, events }) in the player's afterInit
// controls: which ones and their order, theme: "dark" (default), "light" or your own, accent: any css color
// progress: "wave" makes the played part wave while playing, a straight line by default
// keys: space or k, arrows, m, f. player.destroy() removes the controls too
// icons and labels: override with Object.assign(_vidkit.labels, {...})
const _svg = (paths, name) => `<svg data-icon="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const _el = (tag, className, html = "") => {
    const _node = document.createElement(tag);
    _node.className = className;
    _node.innerHTML = html;
    return _node;
};

const _wave = '<svg class="vidkit-wave" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// starts flat at the thumb and grows as it travels back to the loose start
const _wavePath = (width, level, time) => {
    const _end = Math.max(width, 2);
    if (!level) return `M2 1H${_end}`;

    const _height = 6 * level * Math.min(1, _end / 100);
    const _y = (x) => (1 + Math.sin((x / 32 + time) * Math.PI * 2) * _height * (1 - x / _end) ** 1.2).toFixed(2);

    let _path = `M2 ${_y(2)}`;
    for (let x = 5; x < _end; x += 3) _path += `L${x} ${_y(x)}`;
    return `${_path}L${_end} 1`;
};

// play is one triangle cut in two, each half turns into a pause bar
const _playIcon = '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>';
const _pauseIcon = '<path d="M8 6v12M16 6v12" stroke-width="3.5"/>';
const _playShape = [8, 5.5, 13.25, 8.75, 13.25, 15.25, 8, 18.5, 13.25, 8.75, 18.5, 12, 18.5, 12, 13.25, 15.25];
const _pauseShape = [7.25, 5.5, 8.75, 5.5, 8.75, 18.5, 7.25, 18.5, 15.25, 5.5, 16.75, 5.5, 16.75, 18.5, 15.25, 18.5];

// amount: 0 is play, 1 is pause
const _morphPath = (amount) => {
    const _points = _playShape.map((value, index) => (value + (_pauseShape[index] - value) * amount).toFixed(2));
    return `M${_points.slice(0, 8).join(" ")}ZM${_points.slice(8).join(" ")}Z`;
};

const _clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// 75 to 1:15, 3675 to 1:01:15
const _time = (seconds) => {
    const _total = Math.floor(seconds || 0);
    const _hours = Math.floor(_total / 3600);
    const _minutes = Math.floor((_total % 3600) / 60);
    const _seconds = String(_total % 60).padStart(2, "0");

    return _hours ? `${_hours}:${String(_minutes).padStart(2, "0")}:${_seconds}` : `${_minutes}:${_seconds}`;
};

export class _vidkit extends _emitter {
    static icons = {
        play: _playIcon,
        pause: _pauseIcon,
        sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.25 4.25 0 0 1 0 6M18 6.5a7.75 7.75 0 0 1 0 11"/>',
        muted: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
        expand: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
        collapse: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
    };

    static labels = {
        player: "Video player",
        play: "Play",
        pause: "Pause",
        mute: "Mute",
        unmute: "Unmute",
        progress: "Seek",
        volume: "Volume",
        speed: "Speed",
        fullscreen: "Full screen",
        exitFullscreen: "Exit full screen",
        live: "Live",
    };

    constructor({ player, theme = null, accent = null, progress = null, controls = ["play", "time", "progress", "volume", "speed", "fullscreen"], speeds = [0.5, 1, 1.25, 1.5, 2], events } = {}) {
        super(events);

        this.player = player ?? null;
        this.target = player?.target ?? null;
        this.video = player?.el?.video ?? null;
        this.theme = theme;
        this.accent = accent;
        this.line = progress;
        this.controls = controls;
        this.speeds = speeds;

        this.el = {};
        this.progress = null;
        this.volume = null;
        this.menu = null;

        this.isLive = false;
        this.isScrubbing = false;
        this.resume = false;
        this.pending = null;
        this.pointer = "mouse";
        this.timer = null;
        this.frame = null;
        this.wave = { path: null, width: 0, level: 0, last: 0 };
        this.morph = { paths: [], amount: 0, to: 0, frame: null };
        this.abort = new AbortController();

        if (this.video) this.init();
    }

    get duration() {
        return Number.isFinite(this.video.duration) ? this.video.duration : 0;
    }

    get time() {
        return this.pending ?? this.video.currentTime;
    }

    get isIdle() {
        return this.target.classList.contains("vidkit-idle");
    }

    init() {
        this.video.controls = false;

        this.target.classList.add("vidkit");
        this.target.tabIndex = -1;
        this.target.setAttribute("role", "group");
        this.target.setAttribute("aria-label", _vidkit.labels.player);
        if (this.theme) this.target.dataset.vidkitTheme = this.theme;
        if (this.accent) this.target.style.setProperty("--vidkit-accent", this.accent);
        if (this.line) this.target.dataset.vidkitProgress = this.line;

        this.create();
        this.bind();

        if (this.wave.path) {
            this.offWave = _event.observeResize(() => {
                this.measureWave();
                this.drawWave();
            }, this.progress.target);
        }

        this.updateDuration();
        this.updateBuffer();
        this.updateState();
        this.wake();

        this.emit("init");
    }

    create() {
        this.el.layer = _el("div", "vidkit-layer", '<span class="vidkit-loader"></span>');
        this.el.big = this.playButton("vidkit-big", ["play"]);
        this.el.bar = _el("div", "vidkit-bar");

        const _create = {
            play: () => (this.el.play = this.playButton("vidkit-btn", ["play", "pause"])),
            time: () => this.createTime(),
            progress: () => this.createProgress(),
            volume: () => this.createVolume(),
            speed: () => this.createSpeed(),
            fullscreen: () => this.createFullscreen(),
        };
        this.controls.forEach((name) => {
            const _control = _create[name]?.();
            if (_control) this.el.bar.append(_control);
        });

        this.el.layer.append(this.el.big, this.el.bar);
        this.target.append(this.el.layer);
    }

    button(className, icons, callback) {
        const _button = _el("button", className, icons.map((name) => _svg(_vidkit.icons[name], name)).join(""));
        _button.type = "button";
        _button.addEventListener("click", callback, { signal: this.abort.signal });
        return _button;
    }

    slider(className, label, extra = "") {
        const _slider = _el("div", `range-slider ${className}`, `<div class="vidkit-track">${extra}</div><div class="range-fill vidkit-fill"></div><input class="range-input" type="range" min="0" max="1" step="any" value="0" />`);
        _slider.querySelector("input").setAttribute("aria-label", label);
        return _slider;
    }

    // your own play or pause icon swaps instead of morphing
    playButton(className, icons) {
        const { play, pause } = _vidkit.icons;
        const _morphs = play === _playIcon && pause === _pauseIcon;

        const _button = this.button(className, _morphs ? [] : icons, () => this.toggle());
        if (_morphs) {
            _button.innerHTML = _svg(`<path d="${_morphPath(0)}" fill="currentColor"/>`, "morph");
            this.morph.paths.push(_button.querySelector("path"));
        }
        return _button;
    }

    createTime() {
        const _wrap = _el("div", "vidkit-time", '<span></span><span class="vidkit-duration"></span><span class="vidkit-badge"></span>');
        [this.el.current, this.el.duration, this.el.live] = _wrap.children;
        this.el.live.textContent = _vidkit.labels.live;
        return _wrap;
    }

    createProgress() {
        const _slider = this.slider("vidkit-progress", _vidkit.labels.progress, '<div class="vidkit-buffer"></div>');
        this.el.buffer = _slider.querySelector(".vidkit-buffer");
        if (this.line === "wave") {
            _slider.querySelector(".vidkit-fill").innerHTML = _wave;
            this.wave.path = _slider.querySelector(".vidkit-wave path");
            this.wave.reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
        }

        this.progress = new _rangeSlider({
            target: _slider,
            events: {
                input: () => this.scrub(this.progress.values[0]),
                change: () => this.scrubEnd(),
            },
        });
        return _slider;
    }

    createVolume() {
        const _wrap = _el("div", "vidkit-volume");
        this.el.mute = this.button("vidkit-btn", ["sound", "muted"], () => this.mute());

        const _slider = this.slider("", _vidkit.labels.volume);
        _slider.querySelector("input").step = 0.05;
        this.volume = new _rangeSlider({ target: _slider, vertical: true, events: { input: () => this.setVolume(this.volume.values[0]) } });

        // the slider shows over the icon on hover or keyboard focus
        const _panel = _el("div", "vidkit-panel");
        _panel.append(_slider);
        _wrap.append(this.el.mute, _panel);
        return _wrap;
    }

    createSpeed() {
        const { signal } = this.abort;
        const _wrap = _el("div", "vidkit-speed", '<div class="js-dropdown-item"><button class="vidkit-btn js-dropdown-toggle" type="button"></button><div class="vidkit-menu js-dropdown-panel"></div></div>');
        const _panel = _wrap.querySelector(".vidkit-menu");
        this.el.speed = _wrap.querySelector("button");

        this.el.speeds = this.speeds.map((speed) => {
            const _button = _el("button", "", `${speed}x`);
            _button.type = "button";
            _button.addEventListener(
                "click",
                () => {
                    this.video.playbackRate = speed;
                    this.menu.close(true);
                },
                { signal }
            );
            _panel.append(_button);
            return _button;
        });

        _wrap.addEventListener(
            "keydown",
            (e) => {
                if (this.menu.active < 0) return;
                // esc closes the menu only, not a lightbox around it
                if (e.key === "Escape") e.stopPropagation();

                const _step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
                const _index = this.el.speeds.indexOf(e.target);
                if (!_step || _index < 0) return;
                e.preventDefault();
                this.el.speeds.at((_index + _step) % this.el.speeds.length).focus();
            },
            { signal }
        );

        this.menu = new _dropdown({ target: _wrap, hover: false, events: { close: () => this.wake() } });
        return _wrap;
    }

    createFullscreen() {
        // iphone only has the video's own full screen
        if (!this.target.requestFullscreen && !this.video.webkitEnterFullscreen) return null;

        this.el.fullscreen = this.button("vidkit-btn", ["expand", "collapse"], () => this.fullscreen());
        return this.el.fullscreen;
    }

    bind() {
        const { signal } = this.abort;
        const _on = (names, callback, target = this.video) => names.split(" ").forEach((name) => target.addEventListener(name, callback, { signal }));

        _on("play pause ended volumechange ratechange", () => this.updateState());
        _on("play pause ended", () => this.wake());
        _on("durationchange", () => this.updateDuration());
        _on("progress seeked", () => this.updateBuffer());
        _on("seeked", () => this.seekNext());

        _on("play waiting", () => this.loading(!this.video.paused && this.video.readyState < 3));
        _on("playing canplay pause", () => this.loading(false));

        _on("click", () => this.press());

        _on(
            "pointerdown pointermove",
            (e) => {
                this.pointer = e.pointerType;
                // a tap shows the hidden bar on click, so it can't land on a button under it
                if (e.pointerType === "mouse" || !this.isIdle) this.wake();
            },
            this.target
        );
        _on("pointerleave", (e) => e.pointerType === "mouse" && this.wake(600), this.target);
        _on("pointercancel", () => this.scrubEnd(), this.target);
        _on("focusin", (e) => e.target !== this.target && this.wake(), this.target);
        _on("keydown", (e) => this.key(e), this.target);
        _on("fullscreenchange", () => this.updateState(), document);

        this.onError = () => this.loading(false);
        this.onDestroy = () => this.destroy();
        this.player.on("error", this.onError);
        this.player.on("destroy", this.onDestroy);
    }

    toggle() {
        this.video.paused ? this.player.play() : this.player.pause();
    }

    // a tap on a playing video shows or hides the bar, a click plays or pauses
    press() {
        if (this.pointer === "mouse" || this.video.paused) return this.toggle();
        this.isIdle ? this.wake() : this.target.classList.add("vidkit-idle");
    }

    key(e) {
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;

        const _onProgress = e.target === this.progress?.inputs[0];
        const _onVolume = e.target === this.volume?.inputs[0];
        const _key = e.key.toLowerCase();
        const _arrow = { arrowleft: [-1, 0], arrowright: [1, 0], arrowdown: [0, -1], arrowup: [0, 1] }[_key];

        if (_arrow) {
            const _step = _arrow[0] || _arrow[1];
            if (_onVolume) this.setVolume(this.video.volume + _step * 0.05);
            else if (_arrow[0] || _onProgress) this.seek(this.time + _step * 5);
            else this.setVolume((this.video.muted ? 0 : this.video.volume) + _step * 0.05);
        } else if (_key === "k" || (_key === " " && !e.target.closest("button"))) {
            if (!e.repeat) this.toggle();
        } else if (_key === "m") {
            if (!e.repeat) this.mute();
        } else if (_key === "f" && this.el.fullscreen) {
            if (!e.repeat) this.fullscreen();
        } else {
            return;
        }

        e.preventDefault();
        this.wake();
    }

    seek(time) {
        if (!this.duration) return;
        this.pending = _clamp(time, 0, this.duration);
        if (!this.video.seeking) this.seekNext();
        this.updateTime();
    }

    // one seek at a time, always to the latest spot, so dragging stays smooth
    seekNext() {
        if (this.pending !== null) {
            this.video.currentTime = this.pending;
            this.pending = null;
        }
        this.updateTime();
    }

    scrub(time) {
        if (!this.isScrubbing) {
            this.isScrubbing = true;
            this.resume = !this.video.paused;
            this.target.classList.add("vidkit-scrubbing");
            this.video.pause();
        }
        // just before the end, playing on from the very end would restart it
        this.seek(this.resume ? Math.min(time, this.duration - 0.1) : time);
    }

    scrubEnd() {
        if (!this.isScrubbing) return;
        this.isScrubbing = false;
        this.target.classList.remove("vidkit-scrubbing");
        if (this.resume) this.player.play();
        this.wake();
    }

    mute() {
        const _silent = this.video.muted || this.video.volume === 0;
        if (_silent && this.video.volume === 0) this.video.volume = 0.5;
        this.video.muted = !_silent;
    }

    setVolume(value) {
        this.video.volume = _clamp(value, 0, 1);
        this.video.muted = this.video.volume === 0;
    }

    fullscreen() {
        if (document.fullscreenElement === this.target) document.exitFullscreen();
        else if (this.target.requestFullscreen) this.target.requestFullscreen().catch(() => {});
        else this.video.webkitEnterFullscreen();
    }

    loading(on) {
        this.target.classList.toggle("vidkit-buffering", on);
    }

    // shows the bar, then hides it while playing
    wake(delay = 2500) {
        clearTimeout(this.timer);
        this.target.classList.remove("vidkit-idle");
        this.measureWave();
        this.updateTime();
        this.run();
        if (!this.video.paused) this.timer = setTimeout(() => this.sleep(), delay);
    }

    sleep() {
        const _busy = this.isScrubbing || this.menu?.active > -1 || this.el.bar.querySelector(":focus-visible") || (this.pointer === "mouse" && this.el.bar.matches(":hover"));
        if (_busy) return this.wake();
        if (!this.video.paused) this.target.classList.add("vidkit-idle");
    }

    // only while playing with the bar shown, and until the wave is flat
    run() {
        cancelAnimationFrame(this.frame);
        if (this.isIdle || (this.video.paused && !this.wave.level)) return;

        this.frame = requestAnimationFrame(() => {
            this.updateTime();
            this.run();
        });
    }

    // turns back from where it is when pressed midway
    morphTo(to) {
        const { paths, amount } = this.morph;
        if (!paths.length || this.morph.to === to) return;
        this.morph.to = to;

        const _start = performance.now();
        const _duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 250;
        const _draw = () => {
            const _progress = _duration ? Math.min((performance.now() - _start) / _duration, 1) : 1;
            this.morph.amount = amount + (to - amount) * (1 - (1 - _progress) ** 3);
            paths.forEach((path) => path.setAttribute("d", _morphPath(this.morph.amount)));
            if (_progress < 1) this.morph.frame = requestAnimationFrame(_draw);
        };

        cancelAnimationFrame(this.morph.frame);
        _draw();
    }

    updateTime() {
        const _label = _time(this.time);
        if (!this.isScrubbing) this.progress?.set(this.time);
        this.drawWave();

        if (this.label === _label) return;
        this.label = _label;
        if (this.el.current) this.el.current.textContent = _label;
        this.progress?.inputs[0].setAttribute("aria-valuetext", `${_label} / ${_time(this.duration)}`);
    }

    measureWave() {
        if (!this.wave.path) return;
        this.wave.width = this.progress.target.offsetWidth;
        this.wave.thumb = this.progress.target.offsetHeight;
    }

    // waves while playing, eases to flat when paused, dragging or loading
    drawWave() {
        const { path, width, thumb, reduce } = this.wave;
        if (!path || !width) return;

        const _now = performance.now();
        const _waving = !this.video.paused && !reduce.matches && !this.target.classList.contains("vidkit-buffering");
        const _delta = Math.min(_now - this.wave.last, 50);
        this.wave.last = _now;
        this.wave.level += (Number(_waving) - this.wave.level) * (1 - Math.exp(-_delta / 140));
        if (!_waving && this.wave.level < 0.01) this.wave.level = 0;

        const _ratio = this.progress.values[0] / this.progress.max;
        path.setAttribute("d", _wavePath(thumb / 2 + (width - thumb) * _ratio, this.wave.level, _now / 1000));
    }

    updateDuration() {
        this.isLive = this.video.duration === Infinity;
        this.target.classList.toggle("vidkit-live", this.isLive);

        if (this.el.duration) {
            this.el.duration.textContent = _time(this.duration);
            // digits differ in width, so the bar doesn't move every second
            this.el.current.style.minWidth = `${_time(this.duration).length}ch`;
        }
        if (this.progress) {
            this.progress.inputs[0].max = this.duration || 1;
            this.progress.inputs[0].disabled = !this.duration;
        }
        this.label = null;
        this.updateTime();
    }

    updateBuffer() {
        if (!this.el.buffer || !this.duration) return;

        const { buffered, currentTime } = this.video;
        let _end = 0;
        for (let i = 0; i < buffered.length; i++) {
            if (buffered.start(i) <= currentTime + 0.1) _end = buffered.end(i);
        }
        this.el.buffer.style.transform = `scaleX(${_clamp(_end / this.duration, 0, 1)})`;
    }

    updateState() {
        const { labels } = _vidkit;
        const { paused, muted, volume, playbackRate } = this.video;
        const _silent = muted || volume === 0;
        // dragging pauses for a moment, the button stays as it was
        const _playing = !paused || (this.isScrubbing && this.resume);
        const _full = document.fullscreenElement === this.target;

        [this.el.big, this.el.play].forEach((button) => button?.setAttribute("aria-label", _playing ? labels.pause : labels.play));
        this.morphTo(Number(_playing));
        this.el.mute?.setAttribute("aria-label", _silent ? labels.unmute : labels.mute);
        this.el.fullscreen?.setAttribute("aria-label", _full ? labels.exitFullscreen : labels.fullscreen);
        this.volume?.set(_silent ? 0 : volume);

        if (!this.el.speed) return;
        this.el.speed.textContent = `${playbackRate}x`;
        this.el.speed.setAttribute("aria-label", `${labels.speed}, ${playbackRate}x`);
        this.el.speeds.forEach((button, index) => button.setAttribute("aria-pressed", String(this.speeds[index] === playbackRate)));
    }

    destroy() {
        if (!this.el) return;

        clearTimeout(this.timer);
        cancelAnimationFrame(this.frame);
        cancelAnimationFrame(this.morph.frame);
        this.abort.abort();
        this.player.off("error", this.onError);
        this.player.off("destroy", this.onDestroy);
        this.offWave?.();
        this.progress?.destroy();
        this.volume?.destroy();
        this.menu?.destroy();

        if (document.fullscreenElement === this.target) document.exitFullscreen();
        this.el.layer.remove();
        this.video.controls = this.player.controls;
        this.target.classList.remove("vidkit", "vidkit-idle", "vidkit-live", "vidkit-buffering", "vidkit-scrubbing");
        ["tabindex", "role", "aria-label"].forEach((name) => this.target.removeAttribute(name));
        if (this.theme) delete this.target.dataset.vidkitTheme;
        if (this.accent) this.target.style.removeProperty("--vidkit-accent");
        if (this.line) delete this.target.dataset.vidkitProgress;

        this.emit("destroy");

        this.el = null;
    }
}
