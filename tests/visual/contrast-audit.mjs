/* global document, getComputedStyle, innerHeight, innerWidth -- runs inside page.evaluate, in the browser */
// Contrast audit executed in the harness page. Returns the visible elements
// whose own text falls below WCAG AA (4.5:1, or 3:1 for large text and for
// disabled controls) and the borders that are present but nearly invisible
// (contrast between 1.02:1 and 1.3:1 against both neighbouring backgrounds).
// Colours are composed over every translucent background layer and the
// element's inherited opacity, so the result matches what is drawn on screen.
export function auditContrastInPage() {
  const parse = (color) => {
    const match = color.match(/rgba?\(([^)]+)\)/);
    if (!match) return null;
    const parts = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [parts[0], parts[1], parts[2], parts[3] === undefined ? 1 : parts[3]];
  };
  const luminance = ([r, g, b]) => {
    const channel = (value) => {
      const c = value / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const ratio = (a, b) => {
    const [light, dark] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (light + 0.05) / (dark + 0.05);
  };
  const over = (top, bottom) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1);
  const backgroundOf = (element) => {
    const layers = [];
    for (let current = element; current; current = current.parentElement) {
      const color = parse(getComputedStyle(current).backgroundColor);
      if (color && color[3] > 0) {
        layers.push(color);
        if (color[3] >= 1) break;
      }
    }
    let base = parse(getComputedStyle(document.body).backgroundColor) ?? [255, 255, 255, 1];
    if (base[3] < 1) base = [255, 255, 255, 1];
    for (let index = layers.length - 1; index >= 0; index -= 1) base = over(layers[index], base);
    return base;
  };
  const isVisible = (element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1 || rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth) return false;
    const style = getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0.05;
  };
  const opacityOf = (element) => {
    let opacity = 1;
    for (let current = element; current; current = current.parentElement) opacity *= Number(getComputedStyle(current).opacity);
    return opacity;
  };
  const describe = (element) => {
    const classes = typeof element.className === "string" ? element.className.split(" ").filter(Boolean).slice(0, 2).join(".") : "";
    return `${element.tagName.toLowerCase()}${classes ? `.${classes}` : ""}`;
  };
  const rgb = (color) => color.slice(0, 3).map(Math.round).join(",");

  const findings = [];
  for (const element of document.querySelectorAll("body *")) {
    if (!isVisible(element) || (element.closest("svg") && element.tagName.toLowerCase() !== "svg")) continue;
    const style = getComputedStyle(element);
    const ownText = [...element.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent.trim()).join(" ").trim()
      || (["INPUT", "TEXTAREA"].includes(element.tagName) ? (element.value || element.placeholder || "") : "");
    if (ownText) {
      const usesPlaceholder = element.tagName === "INPUT" && !element.value && element.placeholder;
      let foreground = parse(usesPlaceholder ? getComputedStyle(element, "::placeholder").color : style.color);
      const background = backgroundOf(element);
      if (foreground) {
        foreground = over([foreground[0], foreground[1], foreground[2], foreground[3] * opacityOf(element)], background);
        const contrast = ratio(foreground, background);
        const size = parseFloat(style.fontSize);
        const large = size >= 24 || (Number(style.fontWeight) >= 700 && size >= 18.66);
        const disabled = element.closest(":disabled, [aria-disabled='true']") !== null;
        const required = disabled || large ? 3 : 4.5;
        if (contrast < required) {
          findings.push({
            kind: disabled ? "text-disabled" : "text",
            ratio: Number(contrast.toFixed(2)),
            required,
            element: describe(element),
            text: ownText.slice(0, 40),
            foreground: rgb(foreground),
            background: rgb(background),
          });
        }
      }
    }
    for (const side of ["Top", "Right", "Bottom", "Left"]) {
      const width = parseFloat(style[`border${side}Width`]);
      if (!(width > 0) || style[`border${side}Style`] === "none") continue;
      const line = parse(style[`border${side}Color`]);
      if (!line || line[3] === 0) continue;
      const outer = element.parentElement ? backgroundOf(element.parentElement) : [255, 255, 255, 1];
      const inner = backgroundOf(element);
      const lineOuter = over(line, outer);
      const contrast = Math.max(ratio(lineOuter, outer), ratio(over(line, inner), inner));
      if (contrast > 1.02 && contrast < 1.3) {
        findings.push({ kind: "line", ratio: Number(contrast.toFixed(2)), element: describe(element), side, line: rgb(lineOuter), background: rgb(outer) });
      }
    }
  }
  const seen = new Set();
  return findings.filter((finding) => {
    const key = JSON.stringify([finding.kind, finding.element, finding.text ?? finding.side, finding.foreground ?? finding.line, finding.background]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
