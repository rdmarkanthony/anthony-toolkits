import { _event } from "./_event";

// usage: _groupHeight.init(), runs on load and after each resize
// [data-gh-parent]: equal heights for the [data-gh] of the same group
// [data-rgh-parent]: the same, per row of [data-rgh-item]
export const _groupHeight = {
    init() {
        _event.resize((state) => {
            if (state !== "resize") this.update();
        });
    },

    update() {
        document.querySelectorAll("[data-gh-parent]").forEach((parent) => {
            _groupHeight.groups(parent.querySelectorAll("[data-gh]"), "gh").forEach(_groupHeight.equalHeight);
        });

        document.querySelectorAll("[data-rgh-parent]").forEach((parent) => {
            const _rows = {};

            parent.querySelectorAll("[data-rgh-item]").forEach((item) => {
                if (!_rows[item.offsetTop]) _rows[item.offsetTop] = [];
                _rows[item.offsetTop].push(...item.querySelectorAll("[data-rgh]"));
            });

            Object.values(_rows).forEach((row) => _groupHeight.groups(row, "rgh").forEach(_groupHeight.equalHeight));
        });
    },

    // equal min-height for each group, from the given width up
    equalHeight(list) {
        if (list.length <= 0) return;

        list.forEach((item) => (item.target.style.minHeight = ""));

        if (list.length <= 1) return;

        const _height = Math.max(...list.map((item) => item.target.offsetHeight));
        list.forEach((item) => {
            if (window.innerWidth >= item.within) item.target.style.minHeight = `${_height}px`;
        });
    },

    // data-gh / data-rgh="group,within", within: min window width
    groups(items, attribute) {
        const _list = {};

        items.forEach((item) => {
            const [_group = 0, _within] = item.dataset[attribute].split(",");

            if (!_list[_group]) _list[_group] = [];
            _list[_group].push({ target: item, within: parseFloat(_within) || 0 });
        });

        return Object.values(_list);
    },
};
