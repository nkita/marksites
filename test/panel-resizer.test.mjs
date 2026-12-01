import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { markdownToHtml } from "../dist/index.js";
import { knownFeatureScriptBodies } from "../dist/features/registry.js";

const fileTree = {
  breadcrumbs: [{ name: "guide.md", current: true }],
  items: [{ type: "file", name: "guide.md", href: "guide.html", current: true }],
};

function resizerScript(html) {
  return [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1])
    .find((body) => body.includes("--file-sidebar-width"));
}

function element(id = "") {
  return {
    id, hidden: false, dataset: {}, attributes: {}, listeners: {}, title: "",
    classList: {
      values: new Set(),
      add(value) { this.values.add(value); },
      remove(value) { this.values.delete(value); },
      contains(value) { return this.values.has(value); },
    },
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; },
    addEventListener(type, callback) { this.listeners[type] = callback; },
    setPointerCapture() {},
  };
}

function run(script, search = "") {
  const fileSidebar = element("file-sidebar");
  const documentSidebar = element("document-sidebar");
  const handles = {};
  fileSidebar.after = (handle) => { handles.file = handle; };
  documentSidebar.append = (handle) => { handles.document = handle; };
  const properties = new Map();
  const body = element();
  body.style = {
    setProperty: (name, value) => properties.set(name, value),
    removeProperty: (name) => properties.delete(name),
  };
  const link = {
    href: "file:///site/other.html",
    getAttribute: () => "other.html",
  };
  const context = {
    URL,
    innerWidth: 1600,
    location: { href: `file:///site/guide.html${search}`, protocol: "file:", host: "" },
    history: { replaceState(_state, _title, url) { context.location.href = String(url); } },
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    requestAnimationFrame: (callback) => callback(),
    cancelAnimationFrame() {},
    document: {
      body,
      createElement: () => element(),
      querySelector: (selector) => ({ ".file-sidebar": fileSidebar, ".document-sidebar": documentSidebar })[selector] ?? null,
      querySelectorAll: () => [link],
    },
  };
  vm.runInNewContext(script, context);
  return { handles, properties, context, link };
}

const pointer = (clientX) => ({ button: 0, pointerId: 1, clientX, preventDefault() {} });
const key = (name, shiftKey = false) => ({ key: name, shiftKey, preventDefault() {}, stopPropagation() {} });

test("embeds sidebar resizers only when a sidebar exists and registers the script for serve", () => {
  const html = markdownToHtml("# Title\n\n## Section\n");
  const script = resizerScript(html);
  assert.ok(script);
  assert.ok(knownFeatureScriptBodies.has(script));
  assert.match(html, /\.panel-resizer\{/);
  assert.match(html, /grid-template-columns: minmax\(0, 1fr\) var\(--document-sidebar-width, 300px\)/);

  const plain = markdownToHtml("# Title\n", { tableOfContents: false });
  assert.equal(resizerScript(plain), undefined);
  assert.doesNotMatch(plain, /\.panel-resizer\{/);

  const files = markdownToHtml("# Title\n", { tableOfContents: false, fileTree });
  assert.ok(resizerScript(files));
});

test("drags both sidebars, persists widths in links and resets on double click", () => {
  const html = markdownToHtml("# Guide\n\n## Start\n", { fileTree });
  const { handles, properties, context, link } = run(resizerScript(html));
  assert.equal(handles.file.attributes.role, "separator");
  assert.equal(handles.file.attributes["aria-valuenow"], "280");
  assert.equal(handles.document.attributes["aria-valuenow"], "300");
  assert.equal(properties.size, 0);

  handles.file.listeners.pointerdown(pointer(280));
  handles.file.listeners.pointermove(pointer(380));
  handles.file.listeners.pointerup(pointer(380));
  assert.equal(properties.get("--file-sidebar-width"), "380px");
  assert.match(context.location.href, /file-sidebar-width=380/);
  assert.match(link.href, /other\.html\?file-sidebar-width=380$/);

  handles.document.listeners.pointerdown(pointer(1300));
  handles.document.listeners.pointermove(pointer(1200));
  handles.document.listeners.pointerup(pointer(1200));
  assert.equal(properties.get("--document-sidebar-width"), "400px");
  assert.match(context.location.href, /document-sidebar-width=400/);

  handles.file.listeners.dblclick();
  assert.equal(properties.has("--file-sidebar-width"), false);
  assert.doesNotMatch(context.location.href, /file-sidebar-width/);
});

test("restores widths from the URL, clamps them and supports keyboard resizing", () => {
  const html = markdownToHtml("# Guide\n\n## Start\n", { fileTree });
  const { handles, properties } = run(
    resizerScript(html),
    "?file-sidebar-width=10&document-sidebar-width=9999",
  );
  assert.equal(properties.get("--file-sidebar-width"), "200px");
  assert.equal(properties.get("--document-sidebar-width"), "640px");

  handles.file.listeners.keydown(key("ArrowRight"));
  assert.equal(properties.get("--file-sidebar-width"), "216px");
  handles.document.listeners.keydown(key("ArrowRight", true));
  assert.equal(properties.get("--document-sidebar-width"), "576px");
  handles.document.listeners.keydown(key("ArrowLeft"));
  assert.equal(properties.get("--document-sidebar-width"), "592px");
  handles.document.listeners.keydown(key("Enter"));
  assert.equal(properties.has("--document-sidebar-width"), false);
  handles.file.listeners.keydown(key("Home"));
  assert.equal(handles.file.attributes["aria-valuenow"], "200");
});
