import { _event } from "./_event";

// usage: _tooltip.init(), then data-tooltip="Text" shows on hover and focus
// data-tooltip-content="#id" opens a <template> on click, until a click outside, Escape or [data-tooltip-close]
// data-tooltip-place="bottom" | "left" | "right", data-tooltip-anchor=".card" (closest), data-tooltip-class="..."
// _tooltip.show(target, "Copied", { duration: 1500 }) instead of alert(), _tooltip.hide(target) closes it
export const _tooltip = {
    id: "js-tooltip",
    flip: { top: "bottom", bottom: "top", left: "right", right: "left" },

    // override with Object.assign(_tooltip.classes, {...})
    // data-visible, data-content for a template, data-place for the side
    classes: {
        base: "pointer-events-none fixed inset-auto m-0 overflow-visible opacity-0 transition-opacity duration-150 before:absolute before:top-(--arrow-y) before:left-(--arrow-x) before:size-2 before:-translate-1/2 before:rotate-45 before:bg-inherit data-visible:opacity-100 data-content:data-visible:pointer-events-auto starting:data-visible:opacity-0 motion-reduce:transition-none",
        tip: "max-w-xs rounded-md bg-gray-950 px-3 py-1.5 text-sm font-medium text-white data-content:rounded-lg data-content:p-4 data-content:font-normal",
    },

    el: null,
    live: null,
    target: null,
    anchor: null,
    place: "top",
    timer: null,
    content: false,
    ready: false,

    init() {
        if (_tooltip.ready) return;
        _tooltip.ready = true;

        const open = (target) => target !== _tooltip.target && !_tooltip.content && _tooltip.show(target, target.dataset.tooltip, _tooltip.props(target));
        const close = (target) => target === _tooltip.target && !_tooltip.timer && !_tooltip.content && _tooltip.hide();

        document.addEventListener("pointerover", (e) => e.pointerType === "mouse" && _tooltip.find(e) && open(_tooltip.find(e)));
        document.addEventListener("pointerout", (e) => _tooltip.find(e) && !_tooltip.find(e).contains(e.relatedTarget) && close(_tooltip.find(e)));
        document.addEventListener("focusin", (e) => _tooltip.find(e)?.matches(":focus-visible") && open(_tooltip.find(e)));
        document.addEventListener("focusout", (e) => _tooltip.find(e) && close(_tooltip.find(e)));
        document.addEventListener("keydown", (e) => e.key === "Escape" && _tooltip.hide());

        document.addEventListener("click", (e) => {
            const trigger = e.target.closest("[data-tooltip-content]");

            if (trigger) {
                e.preventDefault();
                if (_tooltip.content && trigger === _tooltip.target) _tooltip.hide();
                else _tooltip.show(trigger, null, { ..._tooltip.props(trigger), content: trigger.dataset.tooltipContent });
                return;
            }

            if (_tooltip.content && _tooltip.el.contains(e.target) && e.target.closest("[data-tooltip-close]")) _tooltip.hide();
        });

        // pointerdown, so a click that opens one from code doesn't close it
        document.addEventListener("pointerdown", (e) => _tooltip.content && !_tooltip.el.contains(e.target) && !_tooltip.target.contains(e.target) && _tooltip.hide());
    },

    // options: { duration, place, anchor, content, class }, content is a <template> or its selector
    show(target, text, options = {}) {
        const _target = typeof target === "string" ? document.querySelector(target) : target;
        const _template = typeof options.content === "string" ? document.querySelector(options.content) : options.content;
        if (!_target || !(text || _template)) return;

        _tooltip.create();
        _tooltip.hide();

        _tooltip.target = _target;
        _tooltip.anchor = (typeof options.anchor === "string" ? _target.closest(options.anchor) : options.anchor) ?? _target;
        _tooltip.place = _tooltip.flip[options.place] ? options.place : "top";
        _tooltip.content = !!_template;

        if (_tooltip.content) _tooltip.el.replaceChildren(_template.content.cloneNode(true));
        else _tooltip.el.textContent = text;

        _tooltip.el.className = `${_tooltip.classes.base} ${options.class || _tooltip.classes.tip}`;
        _tooltip.el.setAttribute("role", _tooltip.content ? "dialog" : "tooltip");
        _tooltip.el.toggleAttribute("data-content", _tooltip.content);

        if (_tooltip.el.matches(":popover-open")) _tooltip.el.hidePopover();
        _tooltip.el.showPopover({ source: _target });
        _tooltip.position();
        _tooltip.el.toggleAttribute("data-visible", true);

        if (_tooltip.content || !options.duration) _tooltip.aria(true);

        if (options.duration) {
            _tooltip.live.textContent = text;
            _tooltip.timer = setTimeout(_tooltip.hide, options.duration);
        }
    },

    hide(target) {
        if (!_tooltip.el || (target && target !== _tooltip.target)) return;

        if (_tooltip.el.contains(document.activeElement)) _tooltip.target?.focus();

        clearTimeout(_tooltip.timer);
        _tooltip.timer = null;
        _tooltip.aria(false);

        _tooltip.el.removeAttribute("data-visible");
        _tooltip.live.textContent = "";
        _tooltip.target = null;
        _tooltip.content = false;
    },

    find(e) {
        return e.target.closest?.("[data-tooltip]");
    },

    props(target) {
        return { place: target.dataset.tooltipPlace, anchor: target.dataset.tooltipAnchor, class: target.dataset.tooltipClass };
    },

    aria(on) {
        const target = _tooltip.target;
        if (!target) return;

        if (_tooltip.content) {
            target.setAttribute("aria-expanded", String(on));
            return;
        }

        const ids = (target.getAttribute("aria-describedby") ?? "").split(" ").filter((id) => id && id !== _tooltip.id);
        if (on) ids.push(_tooltip.id);
        ids.length ? target.setAttribute("aria-describedby", ids.join(" ")) : target.removeAttribute("aria-describedby");
    },

    position() {
        const gap = 8;
        const rect = _tooltip.anchor.getBoundingClientRect();
        const width = document.documentElement.clientWidth;
        const w = _tooltip.el.offsetWidth;
        const h = _tooltip.el.offsetHeight;

        const room = { top: rect.top - h, bottom: innerHeight - rect.bottom - h, left: rect.left - w, right: width - rect.right - w };
        let place = room[_tooltip.place] < gap && room[_tooltip.flip[_tooltip.place]] >= gap ? _tooltip.flip[_tooltip.place] : _tooltip.place;
        if (room[place] < gap && (place === "left" || place === "right")) place = room.top >= gap ? "top" : "bottom";

        const clamp = (value, max) => Math.min(Math.max(value, gap), max - gap);

        const x = place === "left" ? rect.left - w - gap : place === "right" ? rect.right + gap : clamp(rect.left + rect.width / 2 - w / 2, width - w);
        const y = place === "top" ? rect.top - h - gap : place === "bottom" ? rect.bottom + gap : clamp(rect.top + rect.height / 2 - h / 2, innerHeight - h);

        const side = place === "top" || place === "bottom";
        _tooltip.el.style.left = `${x}px`;
        _tooltip.el.style.top = `${y}px`;
        _tooltip.el.style.setProperty("--arrow-x", side ? `${rect.left + rect.width / 2 - x}px` : place === "left" ? "100%" : "0px");
        _tooltip.el.style.setProperty("--arrow-y", side ? (place === "top" ? "100%" : "0px") : `${rect.top + rect.height / 2 - y}px`);
        _tooltip.el.dataset.place = place;
    },

    create() {
        if (_tooltip.el) return;

        _tooltip.el = document.createElement("div");
        _tooltip.el.id = _tooltip.id;
        _tooltip.el.popover = "manual";

        _tooltip.live = document.createElement("div");
        _tooltip.live.className = "sr-only";
        _tooltip.live.setAttribute("aria-live", "polite");

        document.body.append(_tooltip.el, _tooltip.live);

        const update = () => _tooltip.target && _tooltip.position();
        window.addEventListener("scroll", update, { capture: true, passive: true });
        _event.resize(update);
    },
};
