const col = n => db.collection(n);
const list = async q => (await q.get()).docs.map(d => ({ id: d.id, ...d.data() }));
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
function nights(a, b) {
  const r = [];
  for (let d = new Date(a + 'T00:00Z'); d.toISOString().slice(0, 10) < b && r.length <= 30; d.setUTCDate(d.getUTCDate() + 1)) r.push(d.toISOString().slice(0, 10));
  return r;
}
const log = action => col('logs').add({ action: action.slice(0, 200), by: auth.currentUser.uid, at: firebase.firestore.FieldValue.serverTimestamp() });

// One "nights" document per room per date prevents double-booking.
async function saveBooking(old, b, advance) {
  const days = nights(b.inDate, b.outDate);
  if (!days.length || days.length > 30) throw Error('Stay must be 1 to 30 nights.');
  const ref = old ? col('bookings').doc(old.id) : col('bookings').doc();
  const keys = days.map(d => b.room + '_' + d);
  const had = old ? nights(old.inDate, old.outDate).map(d => old.room + '_' + d) : [];
  await db.runTransaction(async t => {
    const add = keys.filter(k => !had.includes(k));
    for (const k of add) if ((await t.get(col('nights').doc(k))).exists) throw Error('Room is already booked on ' + k.split('_')[1]);
    had.filter(k => !keys.includes(k)).forEach(k => t.delete(col('nights').doc(k)));
    add.forEach(k => t.set(col('nights').doc(k), { room: b.room, date: k.split('_')[1], bookingId: ref.id }));
    t.set(ref, b);
    if (advance > 0) t.set(ref.collection('payments').doc(), payment(advance, 'cash'));
  });
  log((old ? 'Edited' : 'Created') + ' booking, room ' + b.room + ', rate ' + b.rate);
}
const payment = (amount, method) => ({ amount, method, date: today(), by: auth.currentUser.uid });

async function setStatus(b, status, total) {
  const batch = db.batch(), ref = col('bookings').doc(b.id), room = col('rooms').doc(b.room);
  batch.update(ref, total === undefined ? { status } : { status, total });
  if (status === 'in') {
    if (b.inDate > today()) throw Error('Arrival date is in the future.');
    if ((await room.get()).data().status !== 'available') throw Error('Room is not ready.');
    batch.update(room, { status: 'occupied', bookingId: b.id });
  }
  if (status === 'out') batch.update(room, { status: 'cleaning', bookingId: '' });
  if (status !== 'in') nights(b.inDate, b.outDate).filter(d => status === 'cancelled' || d >= today()).forEach(d => batch.delete(col('nights').doc(b.room + '_' + d)));
  await batch.commit();
  log('Booking ' + status + ', room ' + b.room);
}

async function bill(b) {
  const ref = col('bookings').doc(b.id);
  const orders = await list(ref.collection('orders')), pays = await list(ref.collection('payments'));
  const end = b.status === 'in' && today() < b.outDate ? today() : b.outDate;
  const n = Math.max(1, nights(b.inDate, end).length);
  const total = n * b.rate + orders.reduce((s, o) => s + o.qty * o.price, 0);
  const paid = pays.reduce((s, p) => s + p.amount, 0);
  return { orders, pays, n, total: b.status === 'out' ? b.total : total, paid };
}
