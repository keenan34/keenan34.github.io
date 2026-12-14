(() => {
  const article = "/will-it-translate/";
  const teams = article + "teams/";
  const other = location.pathname === teams ? article : teams;
  if (document.referrer && new URL(document.referrer).pathname === other) {
    document.documentElement.classList.add("wit-arrival");
  }

  // Navigate immediately and fade while the next page loads.
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a");
    if (link?.pathname !== other || link.origin !== location.origin || link.target ||
        event.defaultPrevented || event.button || event.ctrlKey || event.metaKey ||
        event.altKey || event.shiftKey || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.body.animate?.([{ opacity: 1 }, { opacity: 0.45 }], { duration: 180, easing: "ease-out" });
  });
})();
