"use strict";

const $ = (s) => document.querySelector(s);
const calcEl = $("#calc");
const exprEl = $("#expression");
const valueEl = $("#value");
const keys = $("#keys");

const SYM = { "+": "+", "-": "−", "*": "×", "/": "÷" };
const MAX_DIGITS = 15;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

let cur = "0"; // number being typed / shown
let acc = null; // stored left operand
let op = null; // pending operator
let fresh = true; // next digit starts a new number
let error = false;
let expr = "";

// ---------- helpers ----------
// Rounds floating point noise: 0.1 + 0.2 -> 0.3
const clean = (n) => (Number.isFinite(n) ? parseFloat(n.toPrecision(12)) : null);

function compute(a, b, o) {
  switch (o) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/": return b === 0 ? null : a / b;
    default: return b;
  }
}

// 1234567.5 -> "1,234,567.5"
function group(s) {
  if (/e/i.test(s)) return s;
  const [i, d] = s.split(".");
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return d === undefined ? g : g + "." + d;
}

function render(animate = true) {
  exprEl.textContent = expr;
  valueEl.textContent = error ? "Can’t divide by 0" : group(cur);
  const len = valueEl.textContent.length;
  valueEl.dataset.size = len > 15 ? "xs" : len > 9 ? "s" : "m";
  keys.querySelectorAll('[data-type="op"]').forEach((b) => b.classList.toggle("selected", !error && fresh && op === b.dataset.value));
  if (animate && !reduceMotion) {
    valueEl.animate([{ opacity: 0.5, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 160, easing: "ease-out" });
  }
}

function fail() {
  error = true;
  acc = null; op = null; cur = "0"; fresh = true; expr = "";
  render(false);
  if (!reduceMotion) {
    calcEl.animate([{ transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(0)" }], { duration: 300 });
  }
}

// ---------- actions ----------
function reset() {
  cur = "0"; acc = null; op = null; fresh = true; error = false; expr = "";
  render();
}

function digit(d) {
  if (error) reset();
  if (expr.endsWith("=")) expr = "";
  if (fresh) { cur = d; fresh = false; }
  else if (cur.replace(/[-.]/g, "").length < MAX_DIGITS) cur = cur === "0" ? d : cur + d;
  render(false);
}

function dot() {
  if (error) reset();
  if (fresh) { if (expr.endsWith("=")) expr = ""; cur = "0."; fresh = false; }
  else if (!cur.includes(".")) cur += ".";
  render(false);
}

function operator(o) {
  if (error) return;
  if (acc !== null && op && !fresh) {
    const r = clean(compute(acc, parseFloat(cur), op)); // chain: 2 + 3 + ... -> 5 +
    if (r === null) return fail();
    acc = r;
  } else if (acc === null) {
    acc = parseFloat(cur);
  }
  op = o; cur = String(acc); fresh = true;
  expr = `${group(String(acc))} ${SYM[o]}`;
  render();
}

function equals() {
  if (error || acc === null || !op || fresh) return;
  const r = clean(compute(acc, parseFloat(cur), op));
  if (r === null) return fail();
  expr = `${group(String(acc))} ${SYM[op]} ${group(cur)} =`;
  cur = String(r); acc = null; op = null; fresh = true;
  render();
}

function back() {
  if (error) return reset();
  if (fresh) return;
  cur = cur.length > 1 ? cur.slice(0, -1) : "0";
  render(false);
}

function percent() {
  if (error) return;
  cur = String(clean(parseFloat(cur) / 100));
  fresh = !op; // with a pending operator, "=" still works afterwards
  render();
}

// ---------- events ----------
const handlers = {
  digit: (v) => digit(v),
  op: (v) => operator(v),
  dot, equals, back, percent,
  clear: reset,
};

keys.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) handlers[b.dataset.type]?.(b.dataset.value);
});

// Ripple effect
keys.addEventListener("pointerdown", (e) => {
  const b = e.target.closest("button");
  if (!b || reduceMotion) return;
  const r = b.getBoundingClientRect();
  const d = Math.max(r.width, r.height);
  const s = document.createElement("span");
  s.className = "ripple";
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.appendChild(s);
  s.addEventListener("animationend", () => s.remove());
});

// Keyboard support
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  let k = e.key;
  if (k === ",") k = ".";
  if (k === "=") k = "Enter";
  if (k === "x" || k === "X") k = "*";
  const b = keys.querySelector(`[data-key="${k}"]`);
  if (!b) return;
  e.preventDefault();
  b.click();
  b.classList.add("pressed");
  setTimeout(() => b.classList.remove("pressed"), 120);
});

render(false);
