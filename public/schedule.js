import { icon } from './data.js';

const dialog = document.getElementById('schedule-dialog');
const form = document.getElementById('schedule-form');
const flightInput = document.getElementById('schedule-flight');
const dateInput = document.getElementById('schedule-date');
const searchButton = document.getElementById('schedule-search');
const notice = document.getElementById('schedule-notice');
const results = document.getElementById('schedule-results');
const external = document.getElementById('schedule-external');
let pending;

const statuses = {
  Unknown: 'Stav neuvedený', Expected:'Plánovaný', Scheduled:'Plánovaný', EnRoute:'Vo vzduchu',
  CheckIn:'Odbavenie', Boarding:'Nástup', GateClosed:'Brána zatvorená', Departed:'Odletel',
  Delayed:'Mešká', Approaching:'Približuje sa', Arrived:'Pristál', Canceled:'Zrušený',
  Diverted:'Odklonený', CanceledUncertain:'Možné zrušenie'
};

function localDate(days = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const two = value => String(value).padStart(2, '0');
  return date.getFullYear() + '-' + two(date.getMonth() + 1) + '-' + two(date.getDate());
}

function dateLabel(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('sk-SK', { dateStyle:'long', timeZone:'UTC' })
    .format(new Date(Date.UTC(year, month - 1, day)));
}

function airportTime(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})/.exec(value || '');
  return match ? Number(match[3]) + '. ' + Number(match[2]) + '. · ' + match[4] : null;
}

function el(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function setNotice(text) {
  notice.textContent = text;
  notice.hidden = !text;
}

function resetResult() {
  pending?.abort();
  pending = null;
  searchButton.disabled = false;
  setNotice('');
  results.replaceChildren();
  external.hidden = true;
}

function flightLeg(label, movement) {
  const leg = el('div', 'schedule-leg');
  leg.append(el('span', 'schedule-label', label), el('strong', 'schedule-code', movement.code || '—'),
    el('span', 'schedule-airport', movement.airport || 'Letisko neuvedené'),
    el('b', 'schedule-time', airportTime(movement.scheduled) || 'Čas neuvedený'));
  const revised = airportTime(movement.revised);
  if (revised && revised !== airportTime(movement.scheduled)) leg.append(el('span', 'schedule-revised', 'Aktualizované ' + revised));
  const details = [movement.terminal && 'Terminál ' + movement.terminal, movement.gate && 'Brána ' + movement.gate].filter(Boolean);
  if (details.length) leg.append(el('span', 'schedule-airport', details.join(' · ')));
  return leg;
}

function flightCard(flight, date, example = false) {
  const article = el('article', 'schedule-card');
  const top = el('div', 'schedule-card-top');
  const title = el('div');
  title.append(el('h3', '', flight.number), el('p', '', [flight.airline, dateLabel(date)].filter(Boolean).join(' · ')));
  const status = Object.hasOwn(statuses, flight.status) ? statuses[flight.status] : statuses.Unknown;
  top.append(title, el('span', 'schedule-tag' + (example ? ' sample' : ''), example ? 'Ukážka' : status));
  const route = el('div', 'schedule-route');
  const routeIcon = el('span', 'schedule-route-icon');
  routeIcon.innerHTML = icon('plane');
  route.append(flightLeg('Odlet', flight.departure), routeIcon, flightLeg('Prílet', flight.arrival));
  const equipment = el('div', 'schedule-equipment');
  const aircraft = el('div');
  const aircraftIcon = el('span', 'heading-icon');
  aircraftIcon.innerHTML = icon('plane');
  aircraft.append(el('span', 'schedule-label', 'Plánovaný typ lietadla'), el('b', '', flight.aircraft || 'Zatiaľ neuvedený'));
  if (flight.registration) aircraft.append(el('span', 'schedule-airport', 'Registrácia ' + flight.registration));
  equipment.append(aircraftIcon, aircraft);
  article.append(top, route, equipment);
  article.append(el('p', 'schedule-card-note', example ? 'Ilustračné časy a typ lietadla.' :
    'Časy sú miestne pre každé letisko. Nasadenie lietadla sa môže zmeniť.'));
  return article;
}

function setExternal(number) {
  external.href = 'https://www.flightradar24.com/data/flights/' + encodeURIComponent(number.toLowerCase());
  external.hidden = false;
}

document.getElementById('open-schedule').addEventListener('click', () => {
  if (!dateInput.value) dateInput.value = localDate(2);
  dialog.showModal();
  flightInput.focus();
});
dialog.addEventListener('close', () => {
  if (pending) resetResult();
});
for (const button of dialog.querySelectorAll('[data-day]')) {
  button.addEventListener('click', () => {
    dateInput.value = localDate(Number(button.dataset.day));
    resetResult();
  });
}
form.addEventListener('input', resetResult);

document.getElementById('schedule-example').addEventListener('click', () => {
  resetResult();
  flightInput.value = 'UX9164';
  const date = dateInput.value || localDate(2);
  dateInput.value = date;
  results.append(flightCard({
    number:'UX9164', airline:'Air Europa', aircraft:'Boeing 737-800',
    departure:{code:'MAD', airport:'Madrid–Barajas', scheduled:date + ' 12:15'},
    arrival:{code:'LPA', airport:'Gran Canaria', scheduled:date + ' 14:15'}
  }, date, true));
  setExternal('UX9164');
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  resetResult();
  const number = flightInput.value.replace(/\s/g, '').toUpperCase();
  const date = dateInput.value;
  if (!/^[A-Z0-9]{2,3}\d{1,4}[A-Z]?$/.test(number)) {
    setNotice('Zadaj platné číslo letu, napríklad UX9164.');
    return;
  }
  setExternal(number);
  const request = new AbortController();
  pending = request;
  searchButton.disabled = true;
  setNotice('Hľadám plán letu…');
  try {
    const response = await fetch('/api/schedule?' + new URLSearchParams({ flight:number, date }), { signal:request.signal });
    const data = await response.json();
    if (pending !== request) return;
    if (!response.ok) {
      setNotice(data.error || 'Plán letu sa nepodarilo načítať.');
    } else if (!data.flights.length) {
      setNotice('Na vybraný deň sa v zdroji nenašiel odlet s týmto číslom.');
    } else {
      setNotice('Zdroj rozpisu AeroDataBox');
      results.replaceChildren(...data.flights.map(flight => flightCard(flight, date)));
    }
  } catch {
    if (pending === request) setNotice('Plán letu sa nepodarilo načítať. Skontroluj pripojenie.');
  } finally {
    if (pending === request) {
      pending = null;
      searchButton.disabled = false;
    }
  }
});
