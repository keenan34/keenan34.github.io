// Built to /will-it-translate/track.js and loaded by the write-up, a static Quarto page:
// logs the visit, how far readers get, and the links they follow.
import { linkName, startTracking, track, watchSections } from "./track.js";

startTracking("writeup", null);
watchSections(null, ["locked-in-before-the-season", "technical-appendix"]);
document.addEventListener("click", (e) => {
  const a = e.target.closest?.("a[href]");
  if (a && !a.getAttribute("href").startsWith("#")) track("outbound", linkName(a));
});
