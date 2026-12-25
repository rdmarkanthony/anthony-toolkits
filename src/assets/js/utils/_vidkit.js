import { _emitter } from "./_emitter";
import { _event } from "./_event";
import { _rangeSlider } from "./_rangeSlider";
import { _dropdown } from "./_dropdown";

// our own video player: controls on a _videoPlayer's video (mp4, blob, m3u8, live), styles in vidkit.css
// usage: new _vidkit({ player, theme, accent, progress, captions, skip, controls, more, speeds, events }) in the player's afterInit
// controls and more (the menu): which ones and their order, theme: "dark" (default), "light" or your own, accent: any css color
// progress: "wave" makes the played part wave while playing, a straight line by default
// captions: a .vtt file on the same domain, skip: seconds for a double tap on a side and the j and l keys, 0 turns it off
// keys: space or k, arrows, j, l, m, c, f. player.destroy() removes the controls too
// icons and labels: override with Object.assign(_vidkit.labels, {...})
export class _vidkit extends _emitter {
    static speaker = '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>';

    static icons = {
        play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
        pause: '<path d="M8 6v12M16 6v12" stroke-width="3.5"/>',
        sound: `${this.speaker}<path d="M15.5 9a4.25 4.25 0 0 1 0 6M18 6.5a7.75 7.75 0 0 1 0 11"/>`,
        muted: `${this.speaker}<path d="m16 9.5 5 5M21 9.5l-5 5"/>`,
        expand: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
        collapse: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
        captions: '<path d="M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M10.5 10.6a2 2 0 1 0 0 2.8M17 10.6a2 2 0 1 0 0 2.8"/>',
        skip: '<path d="m5 6 6 6-6 6M13 6l6 6-6 6"/>',
        more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>',
    };

    // the icons the morphs are drawn for, your own ones swap instead
    static morphIcons = { ...this.icons };

    static morphs = {
        // play is one triangle cut in two, each half turns into a pause bar
        play: {
            icons: ["play", "pause"],
            html: '<path data-morph fill="currentColor"/>',
            draw: (amount) => {
                const _points = _vidkit.mix([8, 5.5, 13.25, 8.75, 13.25, 15.25, 8, 18.5, 13.25, 8.75, 18.5, 12, 18.5, 12, 13.25, 15.25], [7.25, 5.5, 8.75, 5.5, 8.75, 18.5, 7.25, 18.5, 15.25, 5.5, 16.75, 5.5, 16.75, 18.5, 15.25, 18.5], amount);
                return `M${_points.slice(0, 8).join(" ")}ZM${_points.slice(8).join(" ")}Z`;
            },
        },
        // each sound wave turns into a line of the x
        sound: {
            icons: ["sound", "muted"],
            html: `${this.speaker}<path data-morph/>`,
            draw: (amount) => {
                const _points = _vidkit.mix([15.5, 9, 17.15, 10.66, 17.15, 13.34, 15.5, 15, 18, 6.5, 21.05, 9.53, 21.05, 14.47, 18, 17.5], [16, 9.5, 17.67, 11.17, 19.33, 12.83, 21, 14.5, 21, 9.5, 19.33, 11.17, 17.67, 12.83, 16, 14.5], amount);
                return [0, 8].map((start) => `M${_points.slice(start, start + 2).join(" ")}C${_points.slice(start + 2, start + 8).join(" ")}`).join("");
            },
        },
        // the tip of each corner moves through its middle, the ends stay
        screen: {
            icons: ["expand", "collapse"],
            html: "<path data-morph/>",
            draw: (amount) => {
                const [_near, _far] = _vidkit.mix([4, 20], [9, 15], amount);
                return `M4 9L${_near} ${_near}L9 4M15 4L${_far} ${_near}L20 9M20 15L${_far} ${_far}L15 20M9 20L${_near} ${_far}L4 15`;
            },
        },
    };

    static labels = {
        player: "Video player",
        play: "Play",
        pause: "Pause",
        mute: "Mute",
        unmute: "Unmute",
        progress: "Seek",
        volume: "Volume",
        captions: "Captions",
        seconds: "seconds",
        more: "More",
        speed: "Speed",
        loop: "Loop",
        pip: "Picture in picture",
        fullscreen: "Full screen",
        exitFullscreen: "Exit full screen",
        live: "Live",
    };

    constructor({ player, theme = null, accent = null, progress = null, captions = null, skip = 10, controls = ["play", "time", "progress", "volume", "captions", "more", "fullscreen"], more = ["speed", "loop", "pip"], speeds = [0.5, 1, 1.25, 1.5, 2], events } = {}) {
        super(events);

        this.player = player ?? null;
        this.target = player?.target ?? null;
        this.video = player?.el?.video ?? null;
        this.theme = theme;
        this.accent = accent;
        this.line = progress;
        this.captions = captions;
        this.skipBy = skip;
        this.controls = controls;
        this.more = more;
        this.speeds = speeds;

        this.el = {};
        this.progress = null;
        this.volume = null;
        this.menu = null;
        this.menuTimer = null;
        this.menuOpen = false;
        this.track = null;
        this.tapped = { side: 0, time: 0, total: 0, timer: null };

        this.isLive = false;
        this.isScrubbing = false;
        this.resume = false;
        this.pending = null;
        this.pointer = "mouse";
        this.timer = null;
        this.frame = null;
        this.wave = { path: null, width: 0, level: 0, last: 0 };
        this.morphs = {
            play: { paths: [], amount: 0, to: 0, frame: null },
            sound: { paths: [], amount: 0, to: 0, frame: null },
            screen: { paths: [], amount: 0, to: 0, frame: null },
        };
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
        this.el.layer = _vidkit.node("div", "vidkit-layer", '<span class="vidkit-loader"></span>');
        this.el.big = this.morphButton("vidkit-big", "play", ["play"], () => this.toggle());
        this.el.bar = _vidkit.node("div", "vidkit-bar");

        const _create = {
            play: () => (this.el.play = this.morphButton("vidkit-btn", "play", ["play", "pause"], () => this.toggle())),
            time: () => this.createTime(),
            progress: () => this.createProgress(),
            volume: () => this.createVolume(),
            captions: () => this.createCaptions(),
            more: () => this.createMore(),
            fullscreen: () => this.createFullscreen(),
        };
        this.controls.forEach((name) => {
            const _control = _create[name]?.();
            if (_control) this.el.bar.append(_control);
        });

        this.el.skip = _vidkit.node("div", "vidkit-skip", `${_vidkit.svg(_vidkit.icons.skip, "skip")}<span></span>`);

        this.el.layer.append(this.el.big, this.el.skip, ...(this.el.caption ? [this.el.caption] : []), this.el.bar);
        this.target.append(this.el.layer);
    }

    button(className, icons, callback) {
        const _button = _vidkit.node("button", className, icons.map((name) => _vidkit.svg(_vidkit.icons[name], name)).join(""));
        _button.type = "button";
        _button.addEventListener("click", callback, { signal: this.abort.signal });
        return _button;
    }

    slider(className, label, extra = "") {
        const _slider = _vidkit.node("div", `range-slider ${className}`, `<div class="vidkit-track">${extra}</div><div class="range-fill vidkit-fill"></div><input class="range-input" type="range" min="0" max="1" step="any" value="0" />`);
        _slider.querySelector("input").setAttribute("aria-label", label);
        return _slider;
    }

    // your own icons swap instead of morphing
    morphButton(className, name, icons, callback) {
        const _morph = _vidkit.morphs[name];
        const _own = _morph.icons.some((icon) => _vidkit.icons[icon] !== _vidkit.morphIcons[icon]);

        const _button = this.button(className, _own ? icons : [], callback);
        if (!_own) {
            _button.innerHTML = _vidkit.svg(_morph.html, "morph");
            const _path = _button.querySelector("[data-morph]");
            _path.setAttribute("d", _morph.draw(0));
            this.morphs[name].paths.push(_path);
        }
        return _button;
    }

    createTime() {
        const _wrap = _vidkit.node("div", "vidkit-time", '<span></span><span class="vidkit-duration"></span><span class="vidkit-badge"></span>');
        [this.el.current, this.el.duration, this.el.live] = _wrap.children;
        this.el.live.textContent = _vidkit.labels.live;
        return _wrap;
    }

    createProgress() {
        const _slider = this.slider("vidkit-progress", _vidkit.labels.progress, '<div class="vidkit-buffer"></div>');
        this.el.buffer = _slider.querySelector(".vidkit-buffer");
        if (this.line === "wave") {
            _slider.querySelector(".vidkit-fill").innerHTML = '<svg class="vidkit-wave" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>';
            this.wave.path = _slider.querySelector(".vidkit-wave path");
            this.wave.reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
        }

        // the time under the mouse or the dragging finger
        this.el.hint = _vidkit.node("span", "vidkit-hint");
        _slider.append(this.el.hint);
        ["pointerdown", "pointermove"].forEach((name) => _slider.addEventListener(name, (e) => this.hint(e), { signal: this.abort.signal }));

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
        const _wrap = _vidkit.node("div", "vidkit-volume");
        this.el.mute = this.morphButton("vidkit-btn", "sound", ["sound", "muted"], () => this.mute());

        const _slider = this.slider("", _vidkit.labels.volume);
        _slider.querySelector("input").step = 0.05;
        this.volume = new _rangeSlider({ target: _slider, vertical: true, events: { input: () => this.setVolume(this.volume.values[0]) } });

        // the slider shows over the icon on hover or keyboard focus
        const _panel = _vidkit.node("div", "vidkit-panel");
        _panel.append(_slider);
        _wrap.append(this.el.mute, _panel);
        return _wrap;
    }

    // drawn by us, so they look the same everywhere and stay above the bar
    createCaptions() {
        if (!this.captions) return null;

        this.el.track = document.createElement("track");
        this.el.track.kind = "captions";
        this.el.track.label = _vidkit.labels.captions;
        this.el.track.src = this.captions;
        this.video.append(this.el.track);
        this.track = this.el.track.track;
        this.track.mode = "disabled";

        this.el.caption = _vidkit.node("div", "vidkit-caption");
        this.el.caption.dir = "auto";
        this.el.captions = this.button("vidkit-btn vidkit-cc", ["captions"], () => this.toggleCaptions());
        this.el.captions.setAttribute("aria-label", _vidkit.labels.captions);
        this.el.captions.setAttribute("aria-pressed", "false");
        return this.el.captions;
    }

    createMore() {
        const { signal } = this.abort;
        const _create = {
            speed: () => this.createSpeeds(),
            loop: () => (this.el.loop = this.option("loop", () => (this.video.loop = !this.video.loop))),
            pip: () => document.pictureInPictureEnabled && (this.el.pip = this.option("pip", () => this.pip())),
        };
        const _rows = this.more.map((name) => _create[name]?.()).filter(Boolean);
        if (!_rows.length) return null;

        const _wrap = _vidkit.node("div", "vidkit-more", `<div class="js-dropdown-item"><button class="vidkit-btn js-dropdown-toggle" type="button">${_vidkit.svg(_vidkit.icons.more, "more")}</button><div class="vidkit-menu js-dropdown-panel"></div></div>`);
        const _panel = _wrap.querySelector(".vidkit-menu");
        _panel.append(..._rows);
        this.el.more = _wrap.querySelector("button");

        _wrap.addEventListener(
            "keydown",
            (e) => {
                if (this.menu.active < 0) return;
                // esc closes the menu only, not a lightbox around it
                if (e.key === "Escape") e.stopPropagation();

                const _buttons = [..._panel.querySelectorAll("button")];
                const _step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
                const _index = _buttons.indexOf(e.target);
                if (!_step || _index < 0) return;
                e.preventDefault();
                _buttons.at((_index + _step) % _buttons.length).focus();
            },
            { signal }
        );

        this.menu = new _dropdown({ target: _wrap, hover: false, events: { close: () => this.wake() } });
        return _wrap;
    }

    createSpeeds() {
        const _row = _vidkit.node("div", "vidkit-row vidkit-speeds", "<span></span>");
        _row.dataset.more = "speed";
        _row.setAttribute("role", "group");
        _row.setAttribute("aria-label", _vidkit.labels.speed);
        _row.firstChild.textContent = _vidkit.labels.speed;

        this.el.speeds = this.speeds.map((speed) => {
            const _button = this.button("", [], () => {
                this.video.playbackRate = speed;
                this.closeMenu();
            });
            _button.textContent = speed;
            _button.setAttribute("aria-label", `${speed}x`);
            _row.append(_button);
            return _button;
        });
        return _row;
    }

    // a menu row with an on/off switch
    option(name, callback) {
        const _button = this.button("vidkit-row", [], () => {
            callback();
            this.updateState();
            this.closeMenu();
        });
        _button.dataset.more = name;
        _button.innerHTML = '<span></span><span class="vidkit-switch"></span>';
        _button.firstChild.textContent = _vidkit.labels[name];
        return _button;
    }

    // waits a bit, so the change shows first
    closeMenu() {
        clearTimeout(this.menuTimer);
        this.menuTimer = setTimeout(() => this.menu?.close(true), 250);
    }

    createFullscreen() {
        // iphone only has the video's own full screen
        if (!this.target.requestFullscreen && !this.video.webkitEnterFullscreen) return null;

        this.el.fullscreen = this.morphButton("vidkit-btn", "screen", ["expand", "collapse"], () => this.fullscreen());
        return this.el.fullscreen;
    }

    bind() {
        const { signal } = this.abort;
        const _on = (names, callback, target = this.video) => names.split(" ").forEach((name) => target.addEventListener(name, callback, { signal }));

        _on("play pause ended volumechange ratechange enterpictureinpicture leavepictureinpicture", () => this.updateState());
        _on("play pause ended", () => this.wake());
        _on("durationchange", () => this.updateDuration());
        _on("progress seeked", () => this.updateBuffer());
        _on("seeked", () => this.seekNext());

        _on("play waiting", () => this.loading(!this.video.paused && this.video.readyState < 3));
        _on("playing canplay pause", () => this.loading(false));

        _on("click", (e) => this.press(e));

        _on(
            "pointerdown pointermove",
            (e) => {
                this.pointer = e.pointerType;
                if (e.type === "pointerdown") this.menuOpen = this.menu?.active > -1;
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

        if (this.track) {
            _on("cuechange", () => this.updateCaption(), this.track);
            // iphone's own full screen only shows its own captions
            _on("webkitbeginfullscreen", () => this.track.mode === "hidden" && (this.track.mode = "showing"));
            _on("webkitendfullscreen", () => this.track.mode === "showing" && (this.track.mode = "hidden"));
        }

        this.onError = () => this.loading(false);
        this.onDestroy = () => this.destroy();
        this.player.on("error", this.onError);
        this.player.on("destroy", this.onDestroy);
    }

    toggle() {
        this.video.paused ? this.player.play() : this.player.pause();
    }

    // a double tap on a side skips, so a single tap there waits a bit
    press(e) {
        // that click only closed the menu
        if (this.menuOpen) return;

        const _rect = this.target.getBoundingClientRect();
        const _x = (e.clientX - _rect.left) / _rect.width;
        const _side = _x < 1 / 3 ? -1 : _x > 2 / 3 ? 1 : 0;
        if (this.pointer === "mouse" || !_side || !this.canSkip) return this.tap();

        const { side, time, total, timer } = this.tapped;
        const _again = side === _side && e.timeStamp - time < (total ? 700 : 300);
        clearTimeout(timer);
        Object.assign(this.tapped, { side: _side, time: e.timeStamp });

        if (_again) return this.skip(_side);
        this.tapped.total = 0;
        this.tapped.timer = setTimeout(() => this.tap(), 300);
    }

    // a tap on a playing video shows or hides the bar, a click plays or pauses
    tap() {
        if (this.pointer === "mouse" || this.video.paused) return this.toggle();
        this.isIdle ? this.wake() : this.target.classList.add("vidkit-idle");
    }

    get canSkip() {
        return this.skipBy > 0 && this.duration > 0;
    }

    // more skips in a row add up
    skip(side) {
        const { skip } = this.el;
        const _going = skip.getAnimations().length && Number(skip.dataset.side) === side;
        this.tapped.total = (_going ? this.tapped.total : 0) + this.skipBy;
        this.seek(this.time + side * this.skipBy);

        skip.dataset.side = side;
        skip.lastElementChild.textContent = `${this.tapped.total} ${_vidkit.labels.seconds}`;
        skip.getAnimations().forEach((animation) => animation.cancel());
        skip.animate({ opacity: [_going ? 1 : 0, 1, 1, 0], offset: [0, 0.15, 0.7, 1] }, 700);
    }

    hint(e) {
        if (!this.duration) return;
        const { hint } = this.el;
        const _rect = this.progress.target.getBoundingClientRect();
        hint.textContent = _vidkit.formatTime(this.progress.valueAt(e));

        const _half = hint.offsetWidth / 2;
        hint.style.left = `${_vidkit.clamp(e.clientX - _rect.left, _half, _rect.width - _half)}px`;
    }

    toggleCaptions() {
        this.track.mode = this.track.mode === "disabled" ? "hidden" : "disabled";
        this.el.captions.setAttribute("aria-pressed", String(this.track.mode !== "disabled"));
        this.updateCaption();
    }

    updateCaption() {
        const _cues = this.track.mode === "disabled" ? [] : [...(this.track.activeCues ?? [])];
        this.el.caption.replaceChildren(
            ..._cues.map((cue) => {
                const _line = _vidkit.node("p", "");
                const _text = document.createElement("span");
                _text.append(cue.getCueAsHTML());
                _line.append(_text);
                return _line;
            })
        );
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
        } else if ((_key === "j" || _key === "l") && this.canSkip) {
            this.skip(_key === "j" ? -1 : 1);
        } else if (_key === "c" && this.track) {
            if (!e.repeat) this.toggleCaptions();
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
        this.pending = _vidkit.clamp(time, 0, this.duration);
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
        this.video.volume = _vidkit.clamp(value, 0, 1);
        this.video.muted = this.video.volume === 0;
    }

    fullscreen() {
        if (document.fullscreenElement === this.target) document.exitFullscreen();
        else if (this.target.requestFullscreen) this.target.requestFullscreen().catch(() => {});
        else this.video.webkitEnterFullscreen();
    }

    pip() {
        if (document.pictureInPictureElement === this.video) document.exitPictureInPicture();
        else this.video.requestPictureInPicture().catch(() => {});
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
    morphTo(name, to) {
        const _state = this.morphs[name];
        const { paths, amount } = _state;
        if (!paths.length || _state.to === to) return;
        _state.to = to;

        const _start = performance.now();
        const _duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 250;
        const _draw = () => {
            const _progress = _duration ? Math.min((performance.now() - _start) / _duration, 1) : 1;
            _state.amount = amount + (to - amount) * (1 - (1 - _progress) ** 3);
            const _path = _vidkit.morphs[name].draw(_state.amount);
            paths.forEach((path) => path.setAttribute("d", _path));
            if (_progress < 1) _state.frame = requestAnimationFrame(_draw);
        };

        cancelAnimationFrame(_state.frame);
        _draw();
    }

    updateTime() {
        const _label = _vidkit.formatTime(this.time);
        if (!this.isScrubbing) this.progress?.set(this.time);
        this.drawWave();

        if (this.label === _label) return;
        this.label = _label;
        if (this.el.current) {
            this.el.current.textContent = _label;
            this.el.current.dataset.size = _label.replace(/\d/g, "0");
        }
        this.progress?.inputs[0].setAttribute("aria-valuetext", `${_label} / ${_vidkit.formatTime(this.duration)}`);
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
        path.setAttribute("d", _vidkit.wavePath(thumb / 2 + (width - thumb) * _ratio, this.wave.level, _now / 1000));
    }

    updateDuration() {
        this.isLive = this.video.duration === Infinity;
        this.target.classList.toggle("vidkit-live", this.isLive);

        if (this.el.duration) this.el.duration.textContent = _vidkit.formatTime(this.duration);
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
        this.el.buffer.style.transform = `scaleX(${_vidkit.clamp(_end / this.duration, 0, 1)})`;
    }

    updateState() {
        const { labels } = _vidkit;
        const { paused, muted, volume, playbackRate } = this.video;
        const _silent = muted || volume === 0;
        // dragging pauses for a moment, the button stays as it was
        const _playing = !paused || (this.isScrubbing && this.resume);
        const _full = document.fullscreenElement === this.target;

        [this.el.big, this.el.play].forEach((button) => button?.setAttribute("aria-label", _playing ? labels.pause : labels.play));
        this.morphTo("play", Number(_playing));
        this.morphTo("sound", Number(_silent));
        this.morphTo("screen", Number(_full));
        this.el.mute?.setAttribute("aria-label", _silent ? labels.unmute : labels.mute);
        this.el.fullscreen?.setAttribute("aria-label", _full ? labels.exitFullscreen : labels.fullscreen);
        this.volume?.set(_silent ? 0 : volume);

        const _speed = playbackRate === 1 ? "" : `, ${playbackRate}x`;
        this.el.more?.setAttribute("aria-label", `${labels.more}${_speed}`);
        this.el.more?.toggleAttribute("data-dot", playbackRate !== 1);
        this.el.speeds?.forEach((button, index) => button.setAttribute("aria-pressed", String(this.speeds[index] === playbackRate)));
        this.el.loop?.setAttribute("aria-pressed", String(this.video.loop));
        this.el.pip?.setAttribute("aria-pressed", String(document.pictureInPictureElement === this.video));
    }

    destroy() {
        if (!this.el) return;

        clearTimeout(this.timer);
        clearTimeout(this.menuTimer);
        clearTimeout(this.tapped.timer);
        cancelAnimationFrame(this.frame);
        Object.values(this.morphs).forEach(({ frame }) => cancelAnimationFrame(frame));
        this.abort.abort();
        this.player.off("error", this.onError);
        this.player.off("destroy", this.onDestroy);
        this.offWave?.();
        this.progress?.destroy();
        this.volume?.destroy();
        this.menu?.destroy();

        if (document.fullscreenElement === this.target) document.exitFullscreen();
        this.el.layer.remove();
        this.el.track?.remove();
        this.video.controls = this.player.controls;
        this.target.classList.remove("vidkit", "vidkit-idle", "vidkit-live", "vidkit-buffering", "vidkit-scrubbing");
        ["tabindex", "role", "aria-label"].forEach((name) => this.target.removeAttribute(name));
        if (this.theme) delete this.target.dataset.vidkitTheme;
        if (this.accent) this.target.style.removeProperty("--vidkit-accent");
        if (this.line) delete this.target.dataset.vidkitProgress;

        this.emit("destroy");

        this.el = null;
    }

    static svg(paths, name) {
        return `<svg data-icon="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
    }

    static node(tag, className, html = "") {
        const _node = document.createElement(tag);
        _node.className = className;
        _node.innerHTML = html;
        return _node;
    }

    static clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    // 75 to 1:15, 3675 to 1:01:15
    static formatTime(seconds) {
        const _total = Math.floor(seconds || 0);
        const _hours = Math.floor(_total / 3600);
        const _minutes = Math.floor((_total % 3600) / 60);
        const _seconds = String(_total % 60).padStart(2, "0");

        return _hours ? `${_hours}:${String(_minutes).padStart(2, "0")}:${_seconds}` : `${_minutes}:${_seconds}`;
    }

    // from and to have the same number of points, amount goes from 0 to 1
    static mix(from, to, amount) {
        return from.map((value, index) => (value + (to[index] - value) * amount).toFixed(2));
    }

    // starts flat at the thumb and grows as it travels back to the loose start
    static wavePath(width, level, time) {
        const _end = Math.max(width, 2);
        if (!level) return `M2 1H${_end}`;

        const _height = 6 * level * Math.min(1, _end / 100);
        const _y = (x) => (1 + Math.sin((x / 32 + time) * Math.PI * 2) * _height * (1 - x / _end) ** 1.2).toFixed(2);

        let _path = `M2 ${_y(2)}`;
        for (let x = 5; x < _end; x += 3) _path += `L${x} ${_y(x)}`;
        return `${_path}L${_end} 1`;
    }
}
