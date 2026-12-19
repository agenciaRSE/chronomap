import './lib/analytics';
import './page.css';

// The links are static HTML on every page. On narrow screens the same links
// become a native menu with light dismissal, keyboard focus and Escape support.
const links = document.querySelector<HTMLElement>('.site-links');
if (links && 'popover' in HTMLElement.prototype) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = document.documentElement.lang === 'es' ? 'Explorar' : 'Explore';
  button.className = 'cm-button site-toggle';
  button.popoverTargetElement = links;
  const compact = window.matchMedia('(max-width: 859px)');
  const syncMenu = () => {
    if (compact.matches) {
      links.popover = 'auto';
      links.before(button);
    } else {
      links.removeAttribute('popover');
      button.remove();
    }
  };
  syncMenu();
  compact.addEventListener('change', syncMenu);
}
