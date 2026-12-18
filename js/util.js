// Shared page state and small helpers.
let room, msg, isHost=false, seats={}, hostUser=null, mySeat=-1, lobby=[], state=null, mode=null, moveFrom=-1;
let roomCode, lastStart, retries=0, joinTimer;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const myName = () => ($('name').value.trim() || 'Player').slice(0,16);

// Shared HTML for a faction's rules: its trait and its special action.
const factionRules = f => `<small><b>Trait:</b> ${f.desc}<br><b>${f.special.icon} ${f.special.name}:</b> ${f.special.text}</small>`;

// Toast cards stacked at the top of the screen. kind: info | err | turn | ok. color: a faction colour for the side stripe.
function toast(msg, kind = 'info', color) {
  const box = $('toasts'), t = document.createElement('div');
  t.className = 'tc ' + kind; if (color) t.style.setProperty('--c', color);
  const icon = { err:'⛔', turn:'🎺', ok:'✅' }[kind];
  t.innerHTML = (icon ? `<span class="ti">${icon}</span>` : '') + `<span>${esc(msg)}</span>`;
  t.onclick = () => t.remove();
  box.append(t); while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, kind === 'err' ? 4200 : kind === 'turn' ? 2600 : 3400);
}
// A small choice dialog. options: [{ label, value, sub?, color?, main? }]. Resolves to the chosen value, or null if cancelled.
function ask(title, options, text = '') {
  return new Promise(done => {
    const box = $('ask'), close = v => { box.hidden = true; document.removeEventListener('keydown', key); done(v); };
    const key = e => { if (e.key === 'Escape') close(null); };
    box.innerHTML = `<div class="panel"><h3>${title}</h3>${text ? `<p class="hint">${text}</p>` : ''}<div class="opts">${options.map((o, i) =>
      `<button data-i="${i}" class="${o.main ? 'main' : ''}" ${o.color ? `style="--c:${o.color}"` : ''}>${o.label}${o.sub ? `<small>${o.sub}</small>` : ''}</button>`).join('')}</div>
      <button class="cancel">Cancel</button></div>`;
    box.querySelectorAll('.opts button').forEach(b => b.onclick = () => close(options[+b.dataset.i].value));
    box.querySelector('.cancel').onclick = () => close(null);
    box.onclick = e => { if (e.target === box) close(null); };
    document.addEventListener('keydown', key);
    box.hidden = false; box.querySelector('.opts button.main, .opts button')?.focus();
  });
}
