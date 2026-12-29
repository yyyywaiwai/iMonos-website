import { matchPath, normalize } from "./source-key-path.mjs";

const index = document.querySelector<HTMLElement>("#key-index")!;
const search = index.querySelector<HTMLElement>('[role="search"]')!;
const input = index.querySelector("input")!;
const reset = index.querySelector("button")!;
const resultCount = index.querySelector<HTMLElement>('[role="status"]')!;
const results = index.querySelector<HTMLTableElement>(".results")!;

const entries = [...index.querySelectorAll<HTMLTableRowElement>("[data-key]")].map((row) => {
  const group = row.closest("details")!;
  const prefix = row.querySelector<HTMLElement>(".prefix")!;
  return {
    row, group, prefix,
    body: row.closest("tbody")!,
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

function filter() {
  const value = input.value.normalize("NFKC").trim().replace(/^["`]|["`]$/g, "");
  const query = normalize(value);
  const active = Boolean(query);
  // Move the original rows so filtered keys share one header and keep their deep links.
  if (active !== index.classList.contains("filtering")) {
    index.classList.toggle("filtering", active);
    for (const { row, body } of entries) (active ? results.tBodies[0] : body).append(row);
  }
  reset.hidden = !input.value;
  const matches = new Set(active ? findKeys(query) : entries);
  const dot = value.lastIndexOf(".");
  for (const entry of entries) {
    entry.row.hidden = !matches.has(entry);
    if (entry.row.hidden) continue;
    const suffix = normalize(entry.parent + entry.name).endsWith("." + query);
    const path = dot > 0 && !suffix && query.endsWith("." + entry.name)
      ? value.slice(0, dot + 1) : entry.parent;
    if (entry.prefix.textContent !== path) {
      const parts = path.split(".").slice(0, -1);
      entry.prefix.replaceChildren(...parts.flatMap((part) => [part + ".", document.createElement("wbr")]));
    }
  }
  results.hidden = !active || !matches.size;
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
