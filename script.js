const MODEL_URL = './my_model/';
let model, camStream, camLoop, camOn = false;

async function loadModel() {
  try {
    model = await tmImage.load(MODEL_URL + 'model.json', MODEL_URL + 'metadata.json');
    animateGlyph(16, 0);
  } catch (e) {
    console.warn('Model not loaded — add my_model/ folder after training.');
  }
}
loadModel();

function animateGlyph(total, count) {
  const dots = document.querySelectorAll('#glyphRow .g');
  dots.forEach((d, i) => d.classList.toggle('on', i < count));
  if (count < total) setTimeout(() => animateGlyph(total, count + 1), 60);
}

function switchTab(tab, btn) {
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.pane').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('pane-' + tab).classList.add('active');
  if (tab === 'upload' && camOn) stopCam();
}

function handleFile(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    const img = document.getElementById('preview');
    img.src = ev.target.result;
    img.style.display = 'block';
    document.getElementById('predictBtn').style.display = 'flex';
    document.getElementById('uzTitle').textContent = f.name;
    document.getElementById('resultCard').style.display = 'none';
    animateGlyph(16, 16);
  };
  r.readAsDataURL(f);
}

async function predictUpload() {
  if (!model) return alert('Model not loaded. Add your my_model/ folder first.');
  const pb = document.getElementById('progressBar');
  const pf = document.getElementById('progressFill');
  pb.style.display = 'block'; pf.style.width = '70%';
  const preds = await model.predict(document.getElementById('preview'));
  pf.style.width = '100%';
  setTimeout(() => { pb.style.display = 'none'; pf.style.width = '0%'; }, 400);
  showResult(preds);
}

async function toggleCamera() { camOn ? stopCam() : await startCam(); }

async function startCam() {
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: true });
    document.getElementById('webcam').srcObject = camStream;
    camOn = true;
    document.getElementById('camBtn').innerHTML = '<i class="ti ti-player-stop"></i> Stop Camera';
    camLoop = setInterval(async () => {
      if (model && camOn) {
        const p = await model.predict(document.getElementById('webcam'));
        showResult(p);
      }
    }, 1200);
  } catch { alert('Camera unavailable or permission denied.'); }
}

function stopCam() {
  if (camStream) camStream.getTracks().forEach(t => t.stop());
  clearInterval(camLoop); camOn = false;
  document.getElementById('camBtn').innerHTML = '<i class="ti ti-player-play"></i> Start Camera';
}

const fillMap = { 'Empty': 0, '25% Full': 25, '50% Full': 50, '75% Full': 75, '100% Full': 100 };
const statusMap = { 'Empty': 'CRITICAL', '25% Full': 'LOW', '50% Full': 'HALF', '75% Full': 'GOOD', '100% Full': 'FULL' };
const colorMap = { 'Empty': '#ff3c3c', '25% Full': '#ff6b35', '50% Full': '#ffaa00', '75% Full': '#88cc44', '100% Full': '#44dd88' };

function showResult(preds) {
  const top = preds.reduce((a, b) => a.probability > b.probability ? a : b);
  const conf = Math.round(top.probability * 100);
  const label = top.className;
  const fill = fillMap[label] ?? 0;
  const color = colorMap[label] ?? '#ff3c3c';

  document.getElementById('resultCard').style.display = 'block';
  document.getElementById('rStatus').textContent = label.toUpperCase();
  document.getElementById('rConf').textContent = 'Confidence score: ' + conf + '%';
  document.getElementById('rTag').textContent = statusMap[label] || '—';

  const badge = document.getElementById('rBadge');
  badge.style.display = 'inline-block';
  badge.textContent = label;
  badge.style.color = color;
  badge.style.borderColor = color + '44';

  document.getElementById('icFill').textContent = fill + '%';
  document.getElementById('icConf').textContent = conf + '%';
  const icStatus = document.getElementById('icStatus');
  icStatus.textContent = statusMap[label] || '—';
  icStatus.style.color = color;
  document.getElementById('bPct').textContent = fill + '%';
  document.getElementById('bPct').style.color = color;

  // Animated bottle liquid
  const totalH = 68;
  const filledH = Math.round((fill / 100) * totalH);
  const newY = 86 - filledH;
  const liq = document.getElementById('liqFill');
  liq.setAttribute('y', newY);
  liq.setAttribute('height', filledH);
  liq.setAttribute('fill', color);
  document.getElementById('bcrect').setAttribute('y', newY);
  document.getElementById('bcrect').setAttribute('height', filledH);

  // All-class bars
  const sec = document.getElementById('barsSection');
  sec.innerHTML = '<div class="bars-title">All Predictions</div>';
  preds.sort((a, b) => b.probability - a.probability).forEach(p => {
    const pct = Math.round(p.probability * 100);
    const c = colorMap[p.className] || '#333';
    const row = document.createElement('div');
    row.className = 'bar-row';
    row.innerHTML = `
      <div class="bar-name">${p.className.replace(' Full', '').toUpperCase()}</div>
      <div class="bar-track"><div class="bar-fill" data-w="${pct}" style="background:${c};width:0%"></div></div>
      <div class="bar-num">${pct}%</div>`;
    sec.appendChild(row);
  });
  setTimeout(() => {
    sec.querySelectorAll('.bar-fill').forEach(el => el.style.width = el.dataset.w + '%');
  }, 40);
}