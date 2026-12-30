/* =========================================================
   NOKOS — script.js
   Supabase SDK + Google OAuth + Semua Logika Fitur
========================================================= */

const SUPABASE_URL = "https://tobgwmdulctucigeciks.supabase.co";
const SUPABASE_KEY = "sb_publishable_S--L6y_bvzYTVlPU3S5wdw_VlyiShq_";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;
let products = [];

/* ================= UTIL ================= */
const $ = (id) => document.getElementById(id);
const rupiah = (n) => "Rp " + Number(n).toLocaleString("id-ID");

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  const pg = $("page-" + pageId);
  if (pg) pg.classList.add("active");
  document.querySelectorAll(".sb-link").forEach(l => {
    l.classList.toggle("active", l.dataset.page === pageId);
  });
}

function showLoader(show) {
  const l = $("loader");
  if (!l) return;
  l.classList.toggle("hide", !show);
}

/* ================= INIT ================= */
async function init() {
  const { data } = await sb.auth.getSession();
  if (data?.session?.user) {
    currentUser = data.session.user;
    await loadProfile();
    goToDashboard();
  } else {
    goToLanding();
  }
  setTimeout(() => showLoader(false), 600);
}

function goToLanding() {
  $("landing").style.display = "block";
  $("loginPage").style.display = "none";
  $("dashboard").style.display = "none";
}

function goToLogin() {
  $("landing").style.display = "none";
  $("loginPage").style.display = "flex";
  $("dashboard").style.display = "none";
}

function goToDashboard() {
  $("landing").style.display = "none";
  $("loginPage").style.display = "none";
  $("dashboard").style.display = "flex";
  showPage("dashboard");
}

/* ================= AUTH ================= */
async function loginGoogle() {
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin + window.location.pathname
    }
  });
  if (error) alert("Gagal login: " + error.message);
}

async function logout() {
  await sb.auth.signOut();
  currentUser = null;
  location.reload();
}

/* ================= PROFILE ================= */
async function loadProfile() {
  const { data, error } = await sb
    .from("users")
    .select("*")
    .eq("email", currentUser.email)
    .maybeSingle();

  if (error) { console.error(error); return; }

  // kalau belum ada di DB, insert otomatis
  let profile = data;
  if (!profile) {
    const { data: inserted } = await sb.from("users").insert({
      email: currentUser.email,
      name: currentUser.user_metadata?.full_name || currentUser.email.split("@")[0],
      avatar_url: currentUser.user_metadata?.avatar_url || "",
      role: "user",
      balance: 0
    }).select().single();
    profile = inserted;
  }

  // update UI
  $("userName").textContent = profile.name || "-";
  $("userEmail").textContent = profile.email || "-";
  $("userAvatar").src = profile.avatar_url || "https://via.placeholder.com/40";

  $("statSaldo").textContent = rupiah(profile.balance || 0);
  $("saldoBig").textContent = rupiah(profile.balance || 0);
  $("setName").textContent = profile.name || "-";
  $("setEmail").textContent = profile.email || "-";

  await loadStats();
  await loadProducts();
  await loadOrders();
  await loadRiwayat();
}

async function loadStats() {
  const uid = await getUserId();
  if (!uid) return;

  const { count: trx } = await sb.from("orders")
    .select("*", { count: "exact", head: true })
    .eq("user_id", uid);

  const { data: active } = await sb.from("orders")
    .select("*").eq("user_id", uid).eq("status", "waiting_otp");

  $("statTrx").textContent = trx ?? 0;
  $("statAktif").textContent = active?.length ?? 0;
}

async function getUserId() {
  if (!currentUser) return null;
  const { data } = await sb.from("users")
    .select("id").eq("email", currentUser.email).maybeSingle();
  return data?.id;
}

/* ================= PRODUCTS ================= */
async function loadProducts() {
  const { data, error } = await sb.from("products").select("*").eq("active", true);
  if (error) { console.error(error); return; }
  products = data || [];
  renderProducts();
  renderCountryFilter();
}

function renderCountryFilter() {
  const sel = $("filterCountry");
  if (!sel) return;
  const countries = [...new Set(products.map(p => p.country))];
  sel.innerHTML = '<option value="">Semua Negara</option>' +
    countries.map(c => `<option value="${c}">${c}</option>`).join("");
}

function renderProducts() {
  const grid = $("productGrid");
  if (!grid) return;
  const search = ($("searchProduct")?.value || "").toLowerCase();
  const country = $("filterCountry")?.value || "";

  const filtered = products.filter(p => {
    const okSearch = !search ||
      (p.service || "").toLowerCase().includes(search) ||
      (p.country || "").toLowerCase().includes(search);
    const okCountry = !country || p.country === country;
    return okSearch && okCountry;
  });

  if (!filtered.length) {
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

async function buyProduct(productId) {
  const uid = await getUserId();
  if (!uid) { alert("Login dulu"); return; }

  const { data, error } = await sb.rpc("purchase_order", {
    p_user: uid,
    p_product: productId
  });

  if (error) { alert("Error: " + error.message); return; }
  if (!data.ok) { alert(data.error); return; }

  alert("Pembelian berhasil! Order ID: " + data.order_id);
  await loadProfile();
  showPage("pesanan");
}

/* ================= ORDERS ================= */
async function loadOrders() {
  const uid = await getUserId();
  if (!uid) return;
  const { data } = await sb.from("orders")
    .select("*").eq("user_id", uid)
    .order("created_at", { ascending: false });
  const list = $("orderList");
  if (!list) return;
  if (!data || !data.length) {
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

/* ================= TOPUP ================= */
async function submitTopup() {
  const uid = await getUserId();
  if (!uid) { alert("Login dulu"); return; }
  const amount = Number($("topupAmount").value);
  const ref = $("topupRef").value.trim();
  const msg = $("topupMsg");

  if (!amount || amount < 1000) {
    msg.textContent = "Nominal minimal Rp 1.000";
    msg.style.color = "#f87171";
    return;
  }

  const { error } = await sb.from("topups").insert({
    user_id: uid,
    amount: amount,
    reference: ref,
    status: "pending"
  });

  if (error) {
    msg.textContent = "Gagal: " + error.message;
    msg.style.color = "#f87171";
  } else {
    msg.textContent = "Top up diajukan. Tunggu verifikasi admin.";
    msg.style.color = "#4ade80";
    $("topupAmount").value = "";
    $("topupRef").value = "";
  }
}

/* ================= RIWAYAT ================= */
async function loadRiwayat() {
  const uid = await getUserId();
  if (!uid) return;
  const { data } = await sb.from("transactions")
    .select("*").eq("user_id", uid)
    .order("created_at", { ascending: false });
  const list = $("riwayatList");
  if (!list) return;
  if (!data || !data.length) {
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

/* ================= KOMPLAIN ================= */
async function submitComplaint() {
  const uid = await getUserId();
  if (!uid) { alert("Login dulu"); return; }
  const subject = $("compSubject").value.trim();
  const message = $("compMsg").value.trim();
  const res = $("compResult");

  if (!message) {
    res.textContent = "Isi pesan komplain";
    res.style.color = "#f87171";
    return;
  }

  const { error } = await sb.from("complaints").insert({
    user_id: uid,
    subject: subject || "Tanpa subjek",
    message: message,
    status: "open"
  });

  if (error) {
    res.textContent = "Gagal kirim: " + error.message;
    res.style.color = "#f87171";
  } else {
    res.textContent = "Komplain terkirim. Admin akan merespon.";
    res.style.color = "#4ade80";
    $("compSubject").value = "";
    $("compMsg").value = "";
  }
}

/* ================= SIDEBAR & EVENT ================= */
function bindEvents() {
  // Login
  $("btnLoginNav")?.addEventListener("click", goToLogin);
  $("btnMulai")?.addEventListener("click", () => {
    sb.auth.getSession().then(({ data }) => {
      if (data?.session) goToDashboard(); else goToLogin();
    });
  });
  $("btnGoogle")?.addEventListener("click", loginGoogle);
  $("btnBackToLanding")?.addEventListener("click", goToLanding);

  // Logout
  $("btnLogout")?.addEventListener("click", logout);
  $("btnLogout2")?.addEventListener("click", logout);

  // Sidebar navigation
  document.querySelectorAll(".sb-link[data-page]").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      showPage(link.dataset.page);
    });
  });

  // Quick actions
  document.querySelectorAll("[data-go]").forEach(el => {
    el.addEventListener("click", () => showPage(el.dataset.go));
  });

  // Topup
  $("btnTopupSubmit")?.addEventListener("click", submitTopup);

  // Komplain
  $("btnCompSubmit")?.addEventListener("click", submitComplaint);

  // Filter produk
  $("searchProduct")?.addEventListener("input", renderProducts);
  $("filterCountry")?.addEventListener("change", renderProducts);
}

/* ================= START ================= */
document.addEventListener("DOMContentLoaded", async () => {
  bindEvents();
  await init();
});

// expose fungsi biar bisa dipanggil dari onclick di HTML
window.buyProduct = buyProduct;
