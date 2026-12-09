/* keyhint.js — the keyboard-hint bar in the bottom-right corner.
 *
 *   KeyHint.set(items)   items = [{key, label}, ...]  render/replace the bar.
 *   KeyHint.clear()      empty the bar.
 *   KeyHint.hide()       KeyHint.show()   toggle visibility.
 *   KeyHint.dim(on)      fade it.
 * It binds no keys: the page owns the keydown handler, this only draws the legend.
 */
(function (global) {
  "use strict";
  let el = null;

  function mount() {
    if (el) return el;
    el = document.createElement("div");
    el.className = "keyhint";
    el.setAttribute("role", "status");
    el.setAttribute("aria-label", "keyboard shortcuts");
    (document.body || document.documentElement).appendChild(el);
    return el;
  }

  function set(items) {
    const node = mount();
    node.hidden = false;
    node.replaceChildren();
    (items || []).forEach(function (it) {
      if (!it || !it.key) return;
      const wrap = document.createElement("span");
      wrap.className = "kh-item";
      const k = document.createElement("span");
      k.className = "kh-key";
      k.textContent = it.key;
      const l = document.createElement("span");
      l.className = "kh-label";
      l.textContent = it.label || "";
      wrap.append(k, l);
      node.appendChild(wrap);
    });
  }

  const KeyHint = {
    set: set,
    clear: function () { set([]); },
    hide: function () { if (el) el.hidden = true; },
    show: function () { if (el) el.hidden = false; },
    dim: function (on) { mount().classList.toggle("kh-dim", on !== false); },
  };

  global.KeyHint = KeyHint;
})(window);
