const menu = document.getElementById("mobile-nav");
matchMedia("(min-width: 48rem)").addEventListener("change", () => menu?.hidePopover?.());
menu?.addEventListener("click", (event) => {
  if (event.target instanceof Element && event.target.closest("a")) menu.hidePopover();
});

if ("IntersectionObserver" in window) {
  const sections = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const links = document.querySelectorAll(`header a[href="/#${target.id}"]`);
        for (const link of links) {
          if (isIntersecting) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        }
      }
    },
    { rootMargin: "-20% 0px -79%" },
  );
  document.querySelectorAll("main > section[id]").forEach((section) => sections.observe(section));
}
