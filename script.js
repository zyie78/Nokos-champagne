// Data demo
const COUNTRIES = [
  { flag:"🇮🇩", name:"Indonesia" },
  { flag:"🇺🇸", name:"Amerika Serikat" },
  { flag:"🇬🇧", name:"Inggris" },
  { flag:"🇩🇪", name:"Jerman" },
  { flag:"🇨🇦", name:"Kanada" },
  { flag:"🇦🇺", name:"Australia" },
  { flag:"🇷🇺", name:"Rusia" },
  { flag:"🇫🇷", name:"Prancis" },
  { flag:"🇯🇵", name:"Jepang" },
];

const NUMBERS = [
  { flag:"🇮🇩", country:"Indonesia", number:"+62 812-0000-4829" },
  { flag:"🇺🇸", country:"Amerika Serikat", number:"+1 415-555-0192" },
  { flag:"🇬🇧", country:"Inggris", number:"+44 7700 900123" },
  { flag:"🇯🇵", country:"Jepang", number:"+81 90-1234-5678" },
  { flag:"🇩🇪", country:"Jerman", number:"+49 151 23456789" },
  { flag:"🇫🇷", country:"Prancis", number:"+33 6 12 34 56 78" },
];

// Render negara
const cg = document.getElementById("countryGrid");
COUNTRIES.forEach(c => {
  const el = document.createElement("div");
  el.className = "country-card";
  el.innerHTML = `
    <div class="country-flag">${c.flag}</div>
    <div class="country-name">${c.name}</div>
    <div class="country-arrow">→</div>
  `;
  cg.appendChild(el);
});

// Render nomor
const nl = document.getElementById("numberList");
NUMBERS.forEach(n => {
  const el = document.createElement("div");
  el.className = "number-item";
  el.innerHTML = `
    <div class="number-flag">${n.flag}</div>
    <div class="number-info">
      <div class="number-val">${n.number}</div>
      <div class="number-country">${n.country}</div>
    </div>
    <div class="number-status">AKTIF</div>
    <button class="copy-btn" onclick="copyNumber('${n.number}')">Salin</button>
  `;
  nl.appendChild(el);
});

function copyNumber(num){
  if(navigator.clipboard){
    navigator.clipboard.writeText(num);
    alert("Nomor disalin: " + num);
  }else{
    alert("Nomor: " + num);
  }
}

// Toggle sidebar mobile
function toggleSidebar(){
  document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("overlay").classList.toggle("on");
}

// Animasi angka statistik
function animateValue(el, start, end, duration, suffix=""){
  const range = end - start;
  const startTime = performance.now();
  function step(now){
    const progress = Math.min((now - startTime) / duration, 1);
    const value = Math.floor(progress * range + start);
    el.innerText = value.toLocaleString("id-ID") + suffix;
    if(progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
window.addEventListener("load", () => {
  animateValue(document.getElementById("sNum"), 0, 12480, 1400);
  animateValue(document.getElementById("sCountry"), 0, 46, 1200);
  const up = document.getElementById("sUp");
  let p = 0;
  const t = setInterval(() => {
    p += 1;
    if(p >= 99.9){ p = 99.9; clearInterval(t); }
    up.innerText = p.toFixed(1) + "%";
  }, 18);
});

document.querySelectorAll(".menu-item").forEach(item => {
  item.addEventListener("click", () => {
    document.querySelectorAll(".menu-item").forEach(i => i.classList.remove("active"));
    item.classList.add("active");
    if(window.innerWidth <= 720) toggleSidebar();
  });
});
