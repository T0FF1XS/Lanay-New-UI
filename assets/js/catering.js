const CATERING_BASE = new URL('../../', document.currentScript.src);
const CATERING_API = new URL('api.php', CATERING_BASE).href;
const REQUEST_KEYS = 'lanay.customer.catering-requests';

document.getElementById('logo').src = LOGO;
document.getElementById('logo-big').src = LOGO;

const form = document.getElementById('cateringForm');
const done = document.getElementById('done');
const msg = document.getElementById('formMsg');
const button = document.getElementById('submitBtn');
const dishList = document.getElementById('dishList');
const dishHint = document.getElementById('dishHint');
let requestKey = '';
let pending = false;

const newKey = () =>
  globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const setMessage = (text) => {
  msg.textContent = text;
  msg.hidden = !text;
};

const rememberKey = (key) => {
  try {
    const saved = JSON.parse(localStorage.getItem(REQUEST_KEYS) || '[]');
    const keys = (Array.isArray(saved) ? saved : []).filter((item) => typeof item === 'string' && item !== key);
    localStorage.setItem(REQUEST_KEYS, JSON.stringify([...keys, key].slice(-50)));
  } catch (error) {
    return;
  }
};

const selectedItems = () =>
  [...dishList.querySelectorAll('input[type="checkbox"]:checked')].map((box) => ({
    id: +box.value,
    quantity: Math.max(1, Math.min(10000, parseInt(dishList.querySelector(`[data-qty="${box.value}"]`).value, 10) || 1)),
  }));

const updateCounts = () => {
  dishList.querySelectorAll('.cat').forEach((group) => {
    const count = group.querySelectorAll('input[type="checkbox"]:checked').length;
    const badge = group.querySelector('.count');
    badge.textContent = count;
    badge.hidden = !count;
  });
  const total = selectedItems().length;
  dishHint.textContent = total
    ? `${total} dish${total === 1 ? '' : 'es'} selected. Set the quantity for each.`
    : 'Choose at least one dish. You can adjust quantities with the restaurant later.';
};

const renderMenu = (menu, categories) => {
  const groups = categories
    .map((name) => [name, menu.filter((item) => item.c === name && item.on)])
    .filter(([, items]) => items.length);
  dishList.innerHTML = groups
    .map(
      ([name, items]) =>
        `<details class="cat"><summary>${name}<span class="count" hidden>0</span></summary>${items
          .map(
            (item) =>
              `<div class="dish"><input type="checkbox" id="dish${item.id}" value="${item.id}"><label for="dish${item.id}">${item.n}${
                item.d ? `<small>${item.d}</small>` : ''
              }</label><input type="number" min="1" max="10000" step="1" value="1" data-qty="${item.id}" aria-label="Quantity for ${item.n}" disabled></div>`
          )
          .join('')}</details>`
    )
    .join('');
  updateCounts();
};

const loadMenu = async () => {
  try {
    const response = await fetch(`${CATERING_API}?action=bootstrap&public=1`, { credentials: 'same-origin', cache: 'no-store' });
    const state = await response.json();
    if (!response.ok) throw new Error(state.error || 'The menu could not be loaded.');
    renderMenu(state.MENU || [], state.CATS || []);
  } catch (error) {
    dishHint.textContent = 'The menu could not be loaded. Please refresh the page and try again.';
    button.disabled = true;
  }
};

dishList.addEventListener('change', (event) => {
  const box = event.target.closest('input[type="checkbox"]');
  if (box) dishList.querySelector(`[data-qty="${box.value}"]`).disabled = !box.checked;
  updateCounts();
});

form.addEventListener('input', () => {
  requestKey = '';
  setMessage('');
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (pending) return;
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }
  const items = selectedItems();
  if (!items.length) {
    setMessage('Choose at least one dish so we can prepare your quote.');
    dishList.querySelector('.cat')?.setAttribute('open', '');
    return;
  }
  const field = (name) => form.elements[name].value.trim();
  pending = true;
  button.disabled = true;
  button.textContent = 'Sending...';
  setMessage('');
  try {
    requestKey = requestKey || newKey();
    const response = await fetch(`${CATERING_API}?action=catering-inquiry&public=1`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: field('name'),
        phone: field('phone'),
        eventDate: field('eventDate'),
        guestCount: field('guestCount'),
        requirements: field('requirements'),
        items,
        requestKey,
      }),
    });
    let result = {};
    try {
      result = await response.json();
    } catch (error) {
      throw new Error('The server returned an invalid response.');
    }
    if (!response.ok) throw new Error(result.error || 'Your inquiry could not be sent. Please try again.');
    rememberKey(requestKey);
    form.hidden = true;
    done.hidden = false;
    done.focus();
  } catch (error) {
    setMessage(error.message);
  } finally {
    pending = false;
    button.disabled = false;
    button.textContent = 'Send catering inquiry';
  }
});

document.getElementById('again').addEventListener('click', () => {
  form.reset();
  requestKey = '';
  setMessage('');
  dishList.querySelectorAll('[data-qty]').forEach((input) => {
    input.disabled = true;
  });
  updateCounts();
  done.hidden = true;
  form.hidden = false;
  form.elements.name.focus();
});

done.tabIndex = -1;
setMessage('');
loadMenu();
