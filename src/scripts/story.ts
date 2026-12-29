const reading = document.getElementById("story-content");
const index = document.querySelector<HTMLDetailsElement>("[data-story-index]");
const current = index?.querySelector("[data-story-current]");
const bar = index?.querySelector<HTMLElement>("[data-story-progress]");

if (reading && index && current && bar) {
  const wide = matchMedia("(min-width: 64rem)");
  const syncLayout = () => {
    index.open = wide.matches;
  };
  wide.addEventListener("change", syncLayout);
  syncLayout();

  index.addEventListener("toggle", () => {
    if (!index.open || wide.matches) return;
    if (index.lastElementChild!.getBoundingClientRect().bottom > innerHeight) {
      index.scrollIntoView({ block: "start", behavior: "instant" });
    }
  });

  const dismiss = ({ target, type }: Event) => {
    if (wide.matches || !index.open || !(target instanceof Element)) return;
    // WebKit can focus <main> between pressing a chapter link and clicking it.
    if (type === "focusin" && target.contains(index)) return;
    if (!index.contains(target) || (type === "click" && target.closest("a"))) {
      index.open = false;
    }
  };
  document.addEventListener("click", dismiss);
  document.addEventListener("focusin", dismiss);
  index.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && index.open) {
      index.open = false;
      index.querySelector("summary")?.focus();
    }
  });

  const chapters = [...index.querySelectorAll("a")].map((link) => ({
    link,
    heading: document.getElementById(link.hash.slice(1))!,
  }));
  let active: HTMLAnchorElement | undefined;

  const update = () => {
    const { bottom, height } = reading.getBoundingClientRect();
    const progress = 1 - (bottom - innerHeight) / height;
    const line = Math.max(144, innerHeight * 0.3);
    const next = chapters.findLast(
      ({ heading }) => heading.getBoundingClientRect().top <= line,
    ) ?? chapters[0];

    bar.style.scale = `${Math.min(Math.max(progress, 0), 1)} 1`;
    if (next.link === active) return;
    active?.removeAttribute("aria-current");
    active = next.link;
    active.setAttribute("aria-current", "location");
    current.textContent = active.dataset.label!;
  };

  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update, { passive: true });
  update();
}
