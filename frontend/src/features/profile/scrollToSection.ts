// Brings a profile section into view and gives it the focus (keyboard and screen reader users).
// Smooth scrolling, unless the user asked their system to reduce motion.
export function scrollToSection(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
}
