let me, rooms = [];
const $ = id => document.getElementById(id);
function h(tag, props, ...kids) { // text is always inserted safely, never as HTML
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}
function toast(t) { $('msg').textContent = t; $('msg').hidden = false; setTimeout(() => $('msg').hidden = true, 4000); }
const run = async fn => { try { await fn(); } catch (e) { toast(e.code === 'permission-denied' ? 'Not allowed.' : e.message); } };
const btn = (text, fn) => h('button', { type: 'button', onclick: () => run(fn) }, text);
const rs = n => 'Rs ' + Number(n).toLocaleString();
function form(fields, label, submit) {
  const f = h('form');
  fields.forEach(([name, text, type = 'text', val = '']) => {
    const i = Array.isArray(type) ? h('select', { name }, type.map(o => h('option', { value: o }, o))) : h('input', { name, type, required: true, maxLength: 80 });
    if (type === 'number') i.min = 0;
    if (val !== '') i.value = val;
    f.append(h('label', {}, text, i));
  });
  const b = h('button', {}, label);
  f.append(b);
  f.onsubmit = async e => {
    e.preventDefault(); b.disabled = true;
    await run(() => submit(Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()]))));
    b.disabled = false;
  };
  return f;
}
function table(heads, rows) {
  const body = h('tbody', {}, rows.map(r => h('tr', {}, r.map(c => h('td', {}, c)))));
  const find = h('input', { placeholder: 'Search', className: 'noprint', oninput: () => [...body.rows].forEach(r => r.hidden = !r.textContent.toLowerCase().includes(find.value.toLowerCase())) });
  return h('div', {}, find, rows.length ? h('table', {}, h('thead', {}, h('tr', {}, heads.map(x => h('th', {}, x)))), body) : h('p', {}, 'No records yet.'));
}
const ALL = ['owner', 'receptionist', 'kitchen', 'housekeeping'], DESK = ['owner', 'receptionist'], OWN = ['owner'];

const PAGES = {
  Dashboard: [ALL, async v => {
    const booked = (await list(col('nights').where('date', '==', today()))).map(n => n.room);
    v.append(h('div', { className: 'grid' }, rooms.map(r => {
      const s = r.status === 'available' && booked.includes(r.id) ? 'booked' : r.status;
      return h('div', { className: 'room ' + s }, h('h3', {}, r.id), s.replaceAll('_', ' '));
    })));
    if (!DESK.includes(me.role)) return;
    const all = await list(col('bookings').where('status', 'in', ['booked', 'in']));
    const arr = all.filter(b => b.status === 'booked' && b.inDate <= today()), dep = all.filter(b => b.status === 'in' && b.outDate <= today());
    [['Arrivals', arr], ['Departures', dep]].forEach(([t, l]) => v.append(h('h3', {}, t + ' due (' + l.length + ')'), table(['Room', 'Guest', 'Phone'], l.map(b => [b.room, b.guest, b.phone]))));
  }],
  Bookings: [DESK, async (v, edit) => {
    const e = edit || {};
    v.append(h('h3', {}, edit ? 'Edit booking' : 'New booking'), form([
      ['room', 'Room', rooms.map(r => r.id), e.room || ''], ['guest', 'Guest name', 'text', e.guest], ['phone', 'Phone', 'tel', e.phone],
      ['persons', 'Persons', 'number', e.persons || 1], ['inDate', 'Check-in', 'date', e.inDate || today()], ['outDate', 'Check-out', 'date', e.outDate],
      ['rate', 'Rate per night (0 = room rate)', 'number', e.rate || 0], ['advance', 'Advance paid', 'number', 0]
    ], 'Save booking', async d => {
      const rate = +d.rate || rooms.find(r => r.id === d.room).rate;
      await saveBooking(edit, { room: d.room, guest: d.guest, phone: d.phone, persons: +d.persons, inDate: d.inDate, outDate: d.outDate, rate, status: 'booked', total: 0 }, +d.advance);
      toast('Booking saved'); show('Bookings');
    }));
    const out = h('p');
    v.append(h('h3', {}, 'Check availability'), form([['a', 'From', 'date', today()], ['b', 'To', 'date']], 'Check', async d => {
      const used = (await list(col('nights').where('date', '>=', d.a).where('date', '<', d.b))).map(n => n.room);
      out.textContent = 'Free rooms: ' + (rooms.filter(r => !used.includes(r.id) && r.status !== 'out_of_order').map(r => r.id).join(', ') || 'none');
    }), out);
    const all = await list(col('bookings').orderBy('inDate', 'desc').limit(200));
    v.append(h('h3', {}, 'Bookings'), table(['Room', 'Guest', 'Dates', 'Status', 'Actions'], all.map(b => [b.room, b.guest, b.inDate + ' to ' + b.outDate, b.status, h('div', {},
      b.status === 'booked' && [btn('Check in', async () => { await setStatus(b, 'in'); await refresh('Bookings'); }), btn('Edit', () => show('Bookings', b)),
        btn('Cancel', async () => { if (confirm('Cancel this booking?')) { await setStatus(b, 'cancelled'); show('Bookings'); } })],
      btn('Bill', () => show('Bill', b)))])));
  }],
  Bill: [DESK, async (v, b) => {
    const x = await bill(b), due = x.total - x.paid;
    v.append(h('div', { className: 'box' }, h('h2', {}, 'Hotel Plaza Park, Nathiagali'),
      h('p', {}, `Bill for ${b.guest}, room ${b.room}. ${b.inDate} to ${b.outDate}. Printed ${today()}.`),
      h('table', {}, [[`Room: ${x.n} night(s) x ${rs(b.rate)}`, x.n * b.rate], ...x.orders.map(o => [`${o.item} x ${o.qty}`, o.qty * o.price]),
        ['Total', x.total], ['Paid', x.paid], ['Balance due', due]].map(([a, c]) => h('tr', {}, h('td', {}, a), h('td', {}, rs(c)))))),
      btn('Print bill', () => print()));
    if (['booked', 'in'].includes(b.status)) v.append(form([['amount', 'Payment', 'number', Math.max(due, 0)], ['method', 'Method', ['cash', 'card', 'bank']]], 'Record payment', async d => {
      if (+d.amount <= 0) throw Error('Enter an amount.');
      await col('bookings').doc(b.id).collection('payments').add(payment(+d.amount, d.method));
      show('Bill', b);
    }));
    if (b.status === 'in') v.append(btn('Check out', async () => {
      if (due > 0) throw Error('Record the balance first.');
      if (!confirm('Check out and finalize this bill?')) return;
      await setStatus(b, 'out', x.total); b.status = 'out'; b.total = x.total; await refresh('Bill', b);
    }));
  }],
  Kitchen: [['owner', 'receptionist', 'kitchen'], async v => {
    const occ = rooms.filter(r => r.status === 'occupied');
    if (!occ.length) return v.append(h('p', {}, 'No checked-in rooms.'));
    v.append(form([['room', 'Room', occ.map(r => r.id)], ['item', 'Food item'], ['qty', 'Quantity', 'number', 1], ['price', 'Price each', 'number']], 'Add to bill', async d => {
      if (+d.qty < 1) throw Error('Quantity must be at least 1.');
      await col('bookings').doc(occ.find(r => r.id === d.room).bookingId).collection('orders').add({ item: d.item, qty: +d.qty, price: +d.price, by: me.id, at: today() });
      toast('Order added'); show('Kitchen');
    }));
  }],
  Rooms: [ALL.filter(r => r !== 'kitchen'), async v => {
    if (me.role === 'owner' && rooms.length < 18) v.append(btn('Create rooms 101-118', async () => {
      const batch = db.batch();
      for (let n = 101; n <= 118; n++) if (!rooms.some(r => r.id === '' + n)) batch.set(col('rooms').doc('' + n), { rate: 5000, status: 'available', bookingId: '' });
      await batch.commit(); await refresh('Rooms');
    }));
    v.append(table(['Room', 'Status', 'Rate', 'Change'], rooms.map(r => [r.id, r.status, rs(r.rate), h('div', {},
      r.status !== 'occupied' && ['available', 'cleaning', 'out_of_order'].filter(s => s !== r.status).map(s => btn(s.replaceAll('_', ' '), async () => { await col('rooms').doc(r.id).update({ status: s }); await refresh('Rooms'); })),
      me.role === 'owner' && btn('Rate', async () => {
        const n = Number(prompt('New rate for room ' + r.id, r.rate));
        if (!Number.isInteger(n) || n <= 0) return;
        await col('rooms').doc(r.id).update({ rate: n }); await log(`Rate room ${r.id}: ${r.rate} to ${n}`); await refresh('Rooms');
      }))])));
  }],
  Expenses: [OWN, async v => {
    v.append(form([['date', 'Date', 'date', today()], ['category', 'Category', ['kitchen', 'salary', 'utilities', 'maintenance', 'other']], ['amount', 'Amount', 'number'], ['note', 'Note']], 'Add expense', async d => {
      await col('expenses').add({ ...d, amount: +d.amount }); log('Expense ' + d.amount); show('Expenses');
    }));
    const l = await list(col('expenses').orderBy('date', 'desc').limit(200));
    v.append(table(['Date', 'Category', 'Amount', 'Note', ''], l.map(x => [x.date, x.category, rs(x.amount), x.note, btn('Delete', async () => {
      if (confirm('Delete this expense?')) { await col('expenses').doc(x.id).delete(); log('Deleted expense ' + x.amount); show('Expenses'); }
    })])));
  }],
  Reports: [OWN, async v => {
    const out = h('div', { className: 'box' });
    v.append(form([['a', 'From', 'date', today().slice(0, 8) + '01'], ['b', 'To', 'date', today()]], 'Show report', async d => {
      if (d.b < d.a) throw Error('End date is before start date.');
      const q = c => list(c.where('date', '>=', d.a).where('date', '<=', d.b));
      const [p, x, n] = await Promise.all([q(db.collectionGroup('payments')), q(col('expenses')), q(col('nights'))]);
      const sum = l => l.reduce((s, i) => s + i.amount, 0), days = (new Date(d.b) - new Date(d.a)) / 864e5 + 1;
      out.replaceChildren(...[`Income: ${rs(sum(p))}`, `Expenses: ${rs(sum(x))}`, `Net: ${rs(sum(p) - sum(x))}`, `Occupancy (booked room nights): ${(100 * n.length / (rooms.length * days || 1)).toFixed(1)}%`].map(t => h('h3', {}, t)));
    }), out);
  }],
  Staff: [OWN, async v => {
    v.append(h('p', {}, 'Create the login in Firebase Console first, then paste its UID here. Set active to "no" to block someone.'),
      form([['uid', 'User UID'], ['name', 'Name'], ['role', 'Role', ALL], ['active', 'Active', ['yes', 'no']]], 'Save staff', async d => {
        await col('users').doc(d.uid).set({ name: d.name, role: d.role, active: d.active === 'yes' }); log(`Staff ${d.name}: ${d.role}, active ${d.active}`); show('Staff');
      }));
    v.append(table(['Name', 'Role', 'Active', 'UID'], (await list(col('users'))).map(u => [u.name, u.role, u.active ? 'yes' : 'no', u.id])));
  }],
  'Activity log': [OWN, async v => {
    const l = await list(col('logs').orderBy('at', 'desc').limit(100));
    v.append(table(['When', 'Action', 'By (UID)'], l.map(x => [x.at ? x.at.toDate().toLocaleString() : '', x.action, x.by])));
  }]
};
let seq = 0;
async function show(name, arg) {
  const s = ++seq, v = h('div', {}, h('h1', {}, name));
  $('view').replaceChildren(h('p', {}, 'Loading...'));
  [...$('nav').children].forEach(b => b.classList.toggle('on', b.textContent === name));
  await run(() => PAGES[name][1](v, arg));
  if (s === seq) $('view').replaceChildren(v);
}
async function refresh(name, arg) { rooms = await list(col('rooms')); await show(name, arg); }
