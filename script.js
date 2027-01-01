/* =========================================================
   NOKOS — script.js (fixed OAuth redirect)
   Project: vozvxispivcjqksdmjgi.supabase.co
========================================================= */

const SUPABASE_URL = "https://vozvxispivcjqksdmjgi.supabase.co";
const SUPABASE_KEY = "sb_publishable_huX1OQ6NktQnqYgdptoGtQ_DoUbjlMq";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
let currentUser = null;
let products = [];

const $ = (id) => document.getElementById(id);
const rupiah = (n) => "Rp " + Number(n).toLocaleString("id-ID");

function showPage(id){
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  const pg = $("page-" + id);
  if (pg) pg.classList.add("active");
  document.querySelectorAll(".sb-link").forEach(l => {
    l.classList.toggle("active", l.dataset.page === id);
  });
}
function showLoader(show){
  const l = $("loader"); if (!l) return;
  l.classList.toggle("hide", !show);
}

async function init(){
  const { data } = await sb.auth.getSession();
  if (data?.session?.user){
    currentUser = data.session.user;
    await loadProfile();
    goToDashboard();
  } else {
    goToLanding();
  }
  setTimeout(() => showLoader(false), 600);
}

function goToLanding(){
  $("landing").style.display = "block";
  $("loginPage").style.display = "none";
  $("dashboard").style.display = "none";
}
function goToLogin(){
  $("landing").style.display = "none";
  $("loginPage").style.display = "flex";
  $("dashboard").style.display = "none";
}
function goToDashboard(){
  $("landing").style.display = "none";
  $("loginPage").style.display = "none";
  $("dashboard").style.display = "flex";
  showPage("dashboard");
}

async function loginGoogle(){
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin + window.location.pathname
    }
  });
  if (error) alert("Gagal login: " + error.message);
}

async function logout(){
  await sb.auth.signOut();
  currentUser = null;
  location.reload();
}

async function getUserId(){
  if (!currentUser) return null;
  const { data } = await sb.from("users")
    .select("id").eq("email", currentUser.email).maybeSingle();
  return data?.id;
}

async function loadProfile(){
  const { data } = await sb.from("users")
    .select("*").eq("email", currentUser.email).maybeSingle();

  let profile = data;
  if (!profile){
    const { data: ins } = await sb.from("users").insert({
      email: currentUser.email,
      name: currentUser.user_metadata?.full_name || currentUser.email.split("@")[0],
      avatar_url: currentUser.user_metadata?.avatar_url || "",
      role: "user",
      balance: 0
    }).select().single();
    profile = ins;
  }
  if (!profile) return;

  if ($("userName")) $("userName").textContent = profile.name || "-";
  if ($("userEmail")) $("userEmail").textContent = profile.email || "-";
  if ($("userAvatar")) $("userAvatar").src = profile.avatar_url || "https://via.placeholder.com/40";
  if ($("statSaldo")) $("statSaldo").textContent = rupiah(profile.balance || 0);
  if ($("saldoBig")) $("saldoBig").textContent = rupiah(profile.balance || 0);
  if ($("setName")) $("setName").textContent = profile.name || "-";
  if ($("setEmail")) $("setEmail").textContent = profile.email || "-";

  await loadStats();
  await loadProducts();
  await loadOrders();
  await loadRiwayat();
}

async function loadStats(){
  const uid = await getUserId(); if (!uid) return;
  const { count: trx } = await sb.from("orders")
    .select("*", { count: "exact", head: true }).eq("user_id", uid);
  const { data: active } = await sb.from("orders")
    .select("*").eq("user_id", uid).eq("status", "waiting_otp");
  if ($("statTrx")) $("statTrx").textContent = trx ?? 0;
  if ($("statAktif")) $("statAktif").textContent = active?.length ?? 0;
}

async function loadProducts(){
  const { data } = await sb.from("products").select("*").eq("active", true);
  products = data || [];
  renderProducts();
  renderCountryFilter();
}

function renderCountryFilter(){
  const sel = $("filterCountry"); if (!sel) return;
  const countries = [...new Set(products.map(p => p.country))];
  sel.innerHTML = '<option value="">Semua Negara</option>' +
    countries.map(c => `<option value="${c}">${c}</option>`).join("");
}

function renderProducts(){
  const grid = $("productGrid"); if (!grid) return;
  const search = ($("searchProduct")?.value || "").toLowerCase();
  const country = $("filterCountry")?.value || "";
  const filtered = products.filter(p => {
    const okSearch = !search ||
      (p.service || "").toLowerCase().includes(search) ||
      (p.country || "").toLowerCase().includes(search);
    const okCountry = !country || p.country === country;
    return okSearch && okCountry;
  });
  if (!filtered.length){
    grid.innerHTML = '<p style="color:#a59bc0;font-size:12px">Belum ada produk.</p>';
    return;
  }
  grid.innerHTML = filtered.map(p => `
    <div class="product-card">
      <div class="pc-flag">${p.flag || "🌐"}</div>
      <div class="pc-info">
        <b>${p.service} · ${p.country}</b>
        <span>${rupiah(p.price)} · Stok ${p.stock}</span>
      </div>
      <button class="btn-primary" onclick="buyProduct('${p.id}')">Beli</button>
    </div>
  `).join("");
}

async function buyProduct(productId){
  const uid = await getUserId(); if (!uid){ alert("Login dulu"); return; }
  const { data, error } = await sb.rpc("purchase_order", {
    p_user: uid, p_product: productId
  });
  if (error){ alert("Error: " + error.message); return; }
  if (!data.ok){ alert(data.error); return; }
  alert("Pembelian berhasil! Order ID: " + data.order_id);
  await loadProfile();
  showPage("pesanan");
}

async function loadOrders(){
  const uid = await getUserId(); if (!uid) return;
  const { data } = await sb.from("orders")
    .select("*").eq("user_id", uid).order("created_at", { ascending: false });
  const list = $("orderList"); if (!list) return;
  if (!data || !data.length){
    list.innerHTML = '<p style="color:#a59bc0;font-size:12px">Belum ada pesanan.</p>';
    return;
  }
  list.innerHTML = data.map(o => `
    <div class="list-item">
      <div>
        <b>${o.service || "-"} · ${o.country || "-"}</b>
        <span>${rupiah(o.price)} · Status: ${o.status}</span>
      </div>
      <div class="status-badge status-${o.status}">${o.status}</div>
    </div>
  `).join("");
}

async function submitTopup(){
  const uid = await getUserId(); if (!uid){ alert("Login dulu"); return; }
  const amount = Number($("topupAmount").value);
  const ref = $("topupRef").value.trim();
  const msg = $("topupMsg");
  if (!amount || amount < 1000){
    msg.textContent = "Nominal minimal Rp 1.000";
    msg.style.color = "#f87171";
    return;
  }
  const { error } = await sb.from("topups").insert({
    user_id: uid, amount, reference: ref, status: "pending"
  });
  if (error){
    msg.textContent = "Gagal: " + error.message;
    msg.style.color = "#f87171";
  } else {
    msg.textContent = "Top up diajukan. Tunggu verifikasi admin.";
    msg.style.color = "#4ade80";
    $("topupAmount").value = "";
    $("topupRef").value = "";
  }
}

async function loadRiwayat(){
  const uid = await getUserId(); if (!uid) return;
  const { data } = await sb.from("transactions")
    .select("*").eq("user_id", uid).order("created_at", { ascending: false });
  const list = $("riwayatList"); if (!list) return;
  if (!data || !data.length){
    list.innerHTML = '<p style="color:#a59bc0;font-size:12px">Belum ada transaksi.</p>';
    return;
  }
  list.innerHTML = data.map(t => `
    <div class="list-item">
      <div>
        <b>${t.type}</b>
        <span>${t.note || "-"} · ${new Date(t.created_at).toLocaleString("id-ID")}</span>
      </div>
      <div style="color:${t.amount < 0 ? "#f87171" : "#4ade80"};font-weight:800">
        ${t.amount < 0 ? "-" : "+"}${rupiah(Math.abs(t.amount))}
      </div>
    </div>
  `).join("");
}

async function submitComplaint(){
  const uid = await getUserId(); if (!uid){ alert("Login dulu"); return; }
  const subject = $("compSubject").value.trim();
  const message = $("compMsg").value.trim();
  const res = $("compResult");
  if (!message){
    res.textContent = "Isi pesan komplain";
    res.style.color = "#f87171";
    return;
  }
  const { error } = await sb.from("complaints").insert({
    user_id: uid, subject: subject || "Tanpa subjek", message, status: "open"
  });
  if (error){
    res.textContent = "Gagal kirim: " + error.message;
    res.style.color = "#f87171";
  } else {
    res.textContent = "Komplain terkirim. Admin akan merespon.";
    res.style.color = "#4ade80";
    $("compSubject").value = "";
    $("compMsg").value = "";
  }
}

function bindEvents(){
  $("btnLoginNav")?.addEventListener("click", goToLogin);
  $("btnMulai")?.addEventListener("click", () => {
    sb.auth.getSession().then(({ data }) => {
      if (data?.session) goToDashboard(); else goToLogin();
    });
  });
  $("btnGoogle")?.addEventListener("click", loginGoogle);
  $("btnBackToLanding")?.addEventListener("click", goToLanding);
  $("btnLogout")?.addEventListener("click", logout);
  $("btnLogout2")?.addEventListener("click", logout);
  document.querySelectorAll(".sb-link[data-page]").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      showPage(link.dataset.page);
    });
  });
  document.querySelectorAll("[data-go]").forEach(el => {
    el.addEventListener("click", () => showPage(el.dataset.go));
  });
  $("btnTopupSubmit")?.addEventListener("click", submitTopup);
  $("btnCompSubmit")?.addEventListener("click", submitComplaint);
  $("searchProduct")?.addEventListener("input", renderProducts);
  $("filterCountry")?.addEventListener("change", renderProducts);
}

// TANGKAP OAUTH REDIRECT
sb.auth.onAuthStateChange(async (event, session) => {
  if (event === "SIGNED_IN" && session?.user){
    currentUser = session.user;
    await loadProfile();
    goToDashboard();
  }
});

// CEK ULANG SESSION KALAU HASH OAUTH BELUM KEBACA
window.addEventListener("load", async () => {
  setTimeout(async () => {
    const { data } = await sb.auth.getSession();
    if (data?.session?.user){
      currentUser = data.session.user;
      await loadProfile();
      goToDashboard();
    }
  }, 700);
});

document.addEventListener("DOMContentLoaded", async () => {
  bindEvents();
  await init();
});

window.buyProduct = buyProduct;
