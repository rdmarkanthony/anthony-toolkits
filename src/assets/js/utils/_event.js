export const _event = {
    resizeState: { listening: false, callbacks: new Set(), timer: null, width: 0, height: 0 },
    scrollState: { listening: false, callbacks: new Set(), ticking: false, event: null },
    observeState: { observer: null, callbacks: new Map(), initial: new WeakSet() },

    // states: init, ready, resize, after
    resize(callback) {
        if (!_event.resizeState.listening) {
            _event.resizeState.listening = true;
            _event.resizeState.width = window.innerWidth;
            _event.resizeState.height = window.innerHeight;

            window.addEventListener("load", (e) => _event.run(_event.resizeState.callbacks, "ready", e));

            window.addEventListener("resize", (e) => {
                if (_event.isToolbarResize()) return;

                _event.run(_event.resizeState.callbacks, "resize", e);

                clearTimeout(_event.resizeState.timer);
                _event.resizeState.timer = setTimeout(() => _event.run(_event.resizeState.callbacks, "after", e), 300);
            });
        }

        _event.resizeState.callbacks.add(callback);

        callback("init");
        if (document.readyState === "complete") callback("ready");

        return () => _event.offResize(callback);
    },
    offResize(callback) {
        _event.resizeState.callbacks.delete(callback);
    },

    scroll(callback) {
        if (!_event.scrollState.listening) {
            _event.scrollState.listening = true;

            window.addEventListener(
                "scroll",
                (e) => {
                    _event.scrollState.event = e;
                    if (_event.scrollState.ticking) return;

                    _event.scrollState.ticking = true;
                    requestAnimationFrame(() => {
                        _event.scrollState.ticking = false;
                        _event.run(_event.scrollState.callbacks, _event.scrollState.event);
                    });
                },
                { passive: true }
            );
        }

        _event.scrollState.callbacks.add(callback);

        callback();

        return () => _event.offScroll(callback);
    },
    offScroll(callback) {
        _event.scrollState.callbacks.delete(callback);
    },

    observeResize(callback, element = document.body) {
        if (!_event.observeState.observer) {
            _event.observeState.observer = new ResizeObserver((entries) => {
                entries.forEach((entry) => {
                    if (_event.observeState.initial.has(entry.target)) {
                        _event.observeState.initial.delete(entry.target);
                        return;
                    }

                    _event.run(_event.observeState.callbacks.get(entry.target) ?? [], entry);
                });
            });
        }

        if (!_event.observeState.callbacks.has(element)) {
            _event.observeState.callbacks.set(element, new Set());
            _event.observeState.initial.add(element);
            _event.observeState.observer.observe(element);
        }

        _event.observeState.callbacks.get(element).add(callback);

        callback();

        return () => _event.offObserveResize(callback, element);
    },
    offObserveResize(callback, element = document.body) {
        const _callbacks = _event.observeState.callbacks.get(element);
        if (!_callbacks) return;

        _callbacks.delete(callback);
        if (_callbacks.size) return;

        _event.observeState.observer.unobserve(element);
        _event.observeState.callbacks.delete(element);
        _event.observeState.initial.delete(element);
    },

    dispatch(elem, eventName, detail) {
        elem.dispatchEvent(new CustomEvent(eventName, { detail }));
    },

    run(callbacks, ...args) {
        callbacks.forEach((callback) => callback(...args));
    },

    // phone address bar: same width, small height change
    isToolbarResize() {
        const _width = window.innerWidth;
        const _height = window.innerHeight;

        if (window.matchMedia("(pointer: coarse)").matches && _width === _event.resizeState.width && Math.abs(_height - _event.resizeState.height) < _height * 0.25) return true;

        _event.resizeState.width = _width;
        _event.resizeState.height = _height;

        return false;
    },
};
