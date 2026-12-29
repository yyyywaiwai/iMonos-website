import { matchPath, normalize } from "./source-key-path.mjs";

const index = document.querySelector<HTMLElement>("#key-index")!;
const search = index.querySelector<HTMLElement>('[role="search"]')!;
const input = index.querySelector("input")!;
const reset = index.querySelector("button")!;
const resultCount = index.querySelector<HTMLElement>('[role="status"]')!;
const groups = [...index.querySelectorAll("details")];

const entries = [...index.querySelectorAll<HTMLElement>("[data-key]")].map((row) => {
  const group = row.closest("details")!;
  const prefix = row.querySelector<HTMLElement>(".prefix")!;
  return {
    row, group, prefix,
    parent: prefix.textContent ?? "",
    name: normalize(row.dataset.key!),
    child: row.dataset.child,
    ruleMap: row.hasAttribute("data-rule-map"),
    text: normalize(row.textContent),
    title: normalize(group.querySelector("summary span")!.textContent),
  };
});

function findKeys(query: string) {
  const exact = matchPath(entries, query);
  if (exact.length) return exact;
  const phrase = query.replace(/\s+/g, "");
  const direct = entries.filter(({ text }) => text.replace(/\s+/g, "").includes(phrase));
  if (direct.length) return direct;
  const terms = query.split(/\s+/);
  return entries.filter(({ text, title }) => terms.every((term) => text.includes(term) || title.includes(term)));
}

let expanded: HTMLDetailsElement[] = [];
function filter() {
  const value = input.value.normalize("NFKC").trim().replace(/^["`]|["`]$/g, "");
  const query = normalize(value);
  const active = Boolean(query);
  if (!index.classList.contains("filtering")) expanded = groups.filter((group) => group.open);
  index.classList.toggle("filtering", active);
  reset.hidden = !input.value;
  const matches = new Set(active ? findKeys(query) : entries);
  const dot = value.lastIndexOf(".");
  for (const entry of entries) {
    entry.row.hidden = !matches.has(entry);
    if (entry.row.hidden) continue;
    const suffix = normalize(entry.parent + entry.name).endsWith("." + query);
    entry.prefix.textContent = dot > 0 && !suffix && query.endsWith("." + entry.name)
      ? value.slice(0, dot + 1) : entry.parent;
  }
  for (const group of groups) {
    group.hidden = !group.querySelector("[data-key]:not([hidden])");
    group.open = active ? !group.hidden : expanded.includes(group);
  }
  resultCount.textContent = !active ? "" : matches.size ? matches.size + " 件" : "一致するキーがありません。別の言葉でお試しください。";
}

function reveal() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target || !index.contains(target)) return;
  if (input.value) {
    input.value = "";
    filter();
  }
  const group = target.closest("details");
  if (group) group.open = true;
  target.scrollIntoView({ block: "start" });
}

search.hidden = false;
input.addEventListener("input", filter);
reset.addEventListener("click", () => {
  input.value = "";
  filter();
  input.focus();
});
window.addEventListener("hashchange", reveal);
index.addEventListener("click", (event) => {
  const link = event.target instanceof Element && event.target.closest("a");
  if (link && link.hash && link.hash === location.hash) reveal();
});
// Wait for WebKit to restore the scroll position before jumping to a key on reload.
if (location.hash) window.addEventListener("pageshow", () => requestAnimationFrame(reveal), { once: true });
else if (input.value) filter();
