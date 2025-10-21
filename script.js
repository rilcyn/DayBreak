
const state = {
  spaces: [],
  cart: null,
  section: 'explore',
  selected: null,
  booking: { date: '', start: '21:00', end: '23:00', people: 2, insurance: false },
  user: { name: 'Robert Ilcyn', role: 'renter', verified: true },
  admin: { riskFlags: [] }
};

function $(sel){ return document.querySelector(sel); }
function $all(sel){ return [...document.querySelectorAll(sel)]; }

async function init(){
  const res = await fetch('data.json');
  state.spaces = await res.json();
  render();
  bind();
}

function bind(){
  $all('.tab').forEach(tab=>{
    tab.addEventListener('click', ()=>{
      $all('.tab').forEach(t=>t.classList.remove('active'));
      tab.classList.add('active');
      showSection(tab.dataset.section);
    });
  });

  $('#search').addEventListener('input', renderExplore);
  $('#type').addEventListener('change', renderExplore);
  $('#city').addEventListener('change', renderExplore);

  $('#bookBtn').addEventListener('click', onBook);
  $('#confirmPay').addEventListener('click', onConfirmPay);
  $('#closeModal').addEventListener('click', closeModal);
  $('#closeContract').addEventListener('click', ()=>$('#contractBackdrop').style.display='none');
  $('#signContract').addEventListener('click', signContract);

  // Host form
  $('#hostForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target).entries());
    // Simple injection into list for demo
    const newSpace = {
      id: 'new-'+Date.now(),
      name: data.name,
      type: data.type,
      city: data.city,
      price_hr: Number(data.price),
      img: 'assets/sample_3.svg',
      equipment: data.equipment.split(',').map(s=>s.trim()).filter(Boolean),
      offhours: data.offhours,
      insurance_required: data.insreq === 'on',
      verified: true,
      utilization: 0,
      rating: 5.0,
      rules: data.rules.split(',').map(s=>s.trim()).filter(Boolean),
      host: data.host || 'New Host'
    };
    state.spaces.unshift(newSpace);
    alert('Listing created! It now appears in Explore.');
    showSection('explore');
    renderExplore();
    e.target.reset();
  });

  // Booking controls
  ['date','start','end','people'].forEach(id=>{
    $('#'+id).addEventListener('change', (e)=>{
      state.booking[id] = e.target.value;
      if(state.selected) calcPrice(state.selected);
    });
  });
  $('#insurance').addEventListener('change', (e)=>{
    state.booking.insurance = e.target.checked;
    if(state.selected) calcPrice(state.selected);
  });
}

function showSection(key){
  state.section = key;
  $all('.section').forEach(s=>s.classList.remove('active'));
  $('#section-'+key).classList.add('active');
  if(key==='explore') renderExplore();
  if(key==='dashboard') renderDashboard();
  if(key==='admin') renderAdmin();
}

function render(){
  renderExplore();
  renderDashboard();
  renderAdmin();
}

function renderExplore(){
  const q = ($('#search').value||'').toLowerCase();
  const type = $('#type').value;
  const city = $('#city').value;

  const wrap = $('#cards');
  wrap.innerHTML = '';
  let items = state.spaces.filter(s=> 
    (!q || s.name.toLowerCase().includes(q) || s.equipment.join(' ').toLowerCase().includes(q)) &&
    (!type || s.type===type) &&
    (!city || s.city===city)
  );
  if(items.length===0){
    wrap.innerHTML = `<div class="small">No spaces match your filters. Try clearing them.</div>`;
    return;
  }
  items.forEach(s=>{
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <img src="${s.img}" alt="${s.name}"/>
      <div class="card-body">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-weight:800;font-size:18px;">${s.name}</div>
            <div class="small">${s.type} • ${s.city}</div>
          </div>
          <div><span class="pill">$${s.price_hr}/hr</span></div>
        </div>
        <div class="small">Off-hours: ${s.offhours}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0;">
          ${s.equipment.slice(0,4).map(e=>`<code class="tag">${e}</code>`).join('')}
        </div>
        <div style="display:flex;gap:10px;align-items:center;">
          <div class="badge">${s.verified?'Verified ✅':'New'}</div>
          <div class="badge">⭐ ${s.rating.toFixed(1)}</div>
          <div class="badge">Utilization ${s.utilization}%</div>
        </div>
        <div style="display:flex;gap:10px;margin-top:8px;">
          <button class="btn btn-primary" data-id="${s.id}">View & Book</button>
          <button class="btn btn-ghost" data-save="${s.id}">Save</button>
        </div>
      </div>`;
    el.querySelector('[data-id]').addEventListener('click', ()=>openDetail(s.id));
    wrap.appendChild(el);
  });
}

function openDetail(id){
  const s = state.spaces.find(x=>x.id===id);
  state.selected = s;
  $('#detailName').textContent = s.name;
  $('#detailMeta').textContent = `${s.type} • ${s.city} • Host: ${s.host}`;
  $('#detailImg').src = s.img;
  $('#detailEquip').innerHTML = s.equipment.map(e=>`<code class="tag">${e}</code>`).join(' ');
  $('#detailRules').innerHTML = s.rules.map(r=>`<li>${r}</li>`).join('');
  $('#detailPrice').textContent = `$${s.price_hr}/hr`;
  $('#detailOff').textContent = s.offhours;
  $('#insBadge').textContent = s.insurance_required ? 'Insurance required' : 'Insurance optional';
  calcPrice(s);
  showSection('detail');
}

function hoursBetween(start,end){
  const [sh,sm]=start.split(':').map(Number);
  const [eh,em]=end.split(':').map(Number);
  let diff = (eh*60+em)-(sh*60+sm);
  if(diff<0) diff += 24*60;
  return Math.max(0, diff/60);
}

function calcPrice(s){
  const hrs = hoursBetween($('#start').value, $('#end').value);
  const base = s.price_hr * hrs;
  const clean = Math.ceil(base*0.07); // simple cleaning fee
  const ins = (s.insurance_required || $('#insurance').checked) ? Math.ceil(Math.max(5, base*0.05)) : 0;
  const fee = Math.ceil(base*0.06); // platform fee
  const total = base + clean + ins + fee;
  $('#quote').innerHTML = `
    <div class="kpi"><span>Base (${hrs.toFixed(1)} h)</span><b>$${base.toFixed(2)}</b></div>
    <div class="kpi"><span>Cleaning</span><b>$${clean.toFixed(2)}</b></div>
    <div class="kpi"><span>${ins? 'Insurance (partner)' : 'Insurance (optional)'}</span><b>$${ins.toFixed(2)}</b></div>
    <div class="kpi"><span>Platform fee</span><b>$${fee.toFixed(2)}</b></div>
    <div class="kpi" style="border-color:rgba(255,255,255,.2)"><span>Total</span><b>$${total.toFixed(2)}</b></div>
  `;
  state.cart = {space: s, hrs, base, clean, ins, fee, total};
}

function onBook(){
  if(!state.cart){ alert('Select a time first.'); return; }
  $('#payBackdrop').style.display='flex';
  $('#paySummary').textContent = `${state.cart.space.name} • ${state.booking.date||'Select date'} • ${$('#start').value}-${$('#end').value}`;
  $('#payTotal').textContent = `$${state.cart.total.toFixed(2)}`;
}

function closeModal(){ $('#payBackdrop').style.display='none'; }

function onConfirmPay(){
  // mock payment success
  closeModal();
  // show contract modal
  const now = new Date().toLocaleString();
  const s = state.cart.space;
  $('#contractText').innerHTML = `
    <h3 style="margin:0 0 8px">DayBreak License Agreement</h3>
    <p class="small">Booking #DB-${Date.now().toString().slice(-6)} • Generated ${now}</p>
    <p>This License Agreement ("Agreement") is between <b>${state.user.name}</b> ("Renter") and <b>${s.host}</b> ("Host") for the temporary, revocable license to use <b>${s.name}</b> located in <b>${s.city}</b> on <b>${state.booking.date||'[date]'}</b> from <b>${$('#start').value}</b> to <b>${$('#end').value}</b>.</p>
    <ol>
      <li>Use: Renter will use the space solely for activities consistent with a ${s.type}. No unlawful or hazardous activities.</li>
      <li>Rules: Renter agrees to comply with House Rules: ${s.rules.join('; ')}.</li>
      <li>Insurance: ${s.insurance_required? 'Proof of general liability insurance is required.' : 'Insurance is recommended.'} If purchased via DayBreak partner, coverage certificate will be attached to this booking.</li>
      <li>Damages: Renter is responsible for any damages; associated charges may be applied to the payment method on file.</li>
      <li>Access: A time-bound access code will be issued for the booking window only.</li>
      <li>License: This is a license to use, not a lease; no tenancy rights are created.</li>
      <li>Cancellation/Overtime: Platform policies apply; overtime may incur additional fees.</li>
      <li>Indemnity: Each party indemnifies the other to the maximum extent permitted by law.</li>
      <li>Dispute Resolution: Good-faith negotiation, then binding arbitration in the host’s state.</li>
    </ol>
  `;
  $('#contractBackdrop').style.display='flex';

  // push to dashboard "upcoming bookings"
  pushBooking();
}

function signContract(){
  $('#contractBackdrop').style.display='none';
  alert('Contract signed. Access code will be available 15 minutes before start time.');
}

function pushBooking(){
  const b = {
    id: 'DB'+Date.now(),
    name: state.cart.space.name,
    when: `${state.booking.date||'[date]'} ${$('#start').value}-${$('#end').value}`,
    city: state.cart.space.city,
    total: state.cart.total.toFixed(2),
    status: 'Confirmed',
    access: '****-**** (releases 15 min prior)'
  };
  const existing = JSON.parse(localStorage.getItem('bookings')||'[]');
  existing.unshift(b);
  localStorage.setItem('bookings', JSON.stringify(existing));
  renderDashboard();
}

function renderDashboard(){
  const wrap = $('#bookings');
  const arr = JSON.parse(localStorage.getItem('bookings')||'[]');
  if(arr.length===0){
    wrap.innerHTML = '<div class="small">No bookings yet. Your confirmed reservations will appear here.</div>';
    return;
  }
  wrap.innerHTML = `<table class="table">
    <thead><tr><th>Booking</th><th>When</th><th>Location</th><th>Total</th><th>Status</th><th>Access</th></tr></thead>
    <tbody>
      ${arr.map(x=>`<tr>
        <td>${x.name}</td>
        <td>${x.when}</td>
        <td>${x.city}</td>
        <td>$${x.total}</td>
        <td><span class="pill">${x.status}</span></td>
        <td>${x.access}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;
}

function renderAdmin(){
  // simple risk flags based on heuristic
  const flags = [];
  const arr = state.spaces;
  arr.forEach(s=>{
    if(!s.verified) flags.push({space:s.name, issue:'Unverified host'});
    if(s.price_hr<20) flags.push({space:s.name, issue:'Below-floor pricing'});
  });
  state.admin.riskFlags = flags;
  const wrap = $('#flags');
  wrap.innerHTML = flags.length? flags.map(f=>`<div class="kpi"><b>${f.space}</b> — ${f.issue}</div>`).join('') : '<div class="small">No flags.</div>';
}

init();
