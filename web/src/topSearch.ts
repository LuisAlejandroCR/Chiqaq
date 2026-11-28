// topSearch.ts: the big search bar at the very top of the page, before chapter 0; it hands the query to the existing search section (askcorpus).
import { el } from './util';
import { t } from './i18n';

export function buildTopSearch(host: HTMLElement): void {
  const form = el('form', 'top-ask');
  form.setAttribute('role', 'search');
  host.setAttribute('aria-label', t('topsearch.label'));
  const label = el('label', 'top-ask-label', t('topsearch.label'));
  label.htmlFor = 'top-ask-input';
  const row = el('div', 'top-ask-row');
  const input = el('input');
  input.id = 'top-ask-input';
  input.type = 'search';
  input.autocomplete = 'off';
  input.placeholder = t('topsearch.placeholder');
  const go = el('button', 'btn top-ask-go', t('hsearch.find'));
  go.type = 'submit';
  row.append(input, go);
  form.append(label, row);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (q) document.dispatchEvent(new CustomEvent('askcorpus', { detail: q }));
  });
  host.append(form);
}
