// load a script, stylesheet, json, image or font once, as a promise
// usage: await _load.script(src), const data = await _load.json(url)
// arrays load together, scripts still run in order, { progress: (done, total, item) => {} } for a preloader
// a second call gets the same promise, a failed one can be tried again
export const _load = {
    cache: new Map(),

    script(src, options = {}) {
        const ordered = Array.isArray(src);

        return _load.many(
            src,
            (item) =>
                _load.once(`script ${_load.url(item)}`, async () => {
                    const existing = [...document.scripts].find((el) => el.src === _load.url(item));
                    if (existing) return existing;

                    const el = document.createElement("script");
                    el.src = item;
                    el.async = !ordered;
                    return _load.tag(el, options.attrs);
                }),
            options.progress
        );
    },

    style(href, options = {}) {
        return _load.many(
            href,
            (item) =>
                _load.once(`style ${_load.url(item)}`, async () => {
                    const existing = [...document.querySelectorAll('link[rel="stylesheet"]')].find((el) => el.href === _load.url(item));
                    if (existing) return existing;

                    const el = document.createElement("link");
                    el.rel = "stylesheet";
                    el.href = item;
                    return _load.tag(el, options.attrs);
                }),
            options.progress
        );
    },

    // every caller gets the same object, { fresh: true } skips the cache
    json(url, options = {}) {
        const load = async (item) => {
            const response = await fetch(item);
            if (!response.ok) throw new Error(`_load: ${item} ${response.status}`);
            return response.json();
        };

        return _load.many(url, (item) => (options.fresh ? load(item) : _load.once(`json ${_load.url(item)}`, () => load(item))), options.progress);
    },

    image(src, options = {}) {
        return _load.many(
            src,
            (item) =>
                _load.once(`image ${_load.url(item)}`, async () => {
                    const img = new Image();
                    img.src = item;

                    try {
                        await img.decode();
                    } catch {
                        throw new Error(`_load: ${item} failed`);
                    }

                    return img;
                }),
            options.progress
        );
    },

    // e.g. before measuring text, { weight: 700, style: "italic" } for another face
    font(family, options = {}) {
        const face = (item) => `${options.style ?? "normal"} ${options.weight ?? 400} 1em "${item}"`;

        return _load.many(
            family,
            (item) =>
                _load.once(`font ${face(item)}`, async () => {
                    const faces = await document.fonts.load(face(item));
                    if (!faces.length) throw new Error(`_load: font "${item}" not found`);
                    return faces[0];
                }),
            options.progress
        );
    },

    url(url) {
        return new URL(url, location.href).href;
    },

    once(key, load) {
        if (!_load.cache.has(key)) {
            _load.cache.set(
                key,
                load().catch((error) => {
                    _load.cache.delete(key);
                    throw error;
                })
            );
        }

        return _load.cache.get(key);
    },

    many(items, load, progress) {
        const list = [items].flat();
        let done = 0;

        const all = Promise.all(
            list.map((item) =>
                load(item).then((result) => {
                    progress?.(++done, list.length, result);
                    return result;
                })
            )
        );

        return Array.isArray(items) ? all : all.then(([result]) => result);
    },

    // attrs: e.g. { integrity, crossorigin, "data-key": "..." }
    tag(el, attrs = {}) {
        return new Promise((resolve, reject) => {
            Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value === true ? "" : value));
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error(`_load: ${el.src || el.href} failed`));
            document.head.append(el);
        });
    },
};
