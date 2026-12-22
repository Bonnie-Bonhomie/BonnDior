/* BoniDior front end: talks to the Flask API on the same origin (/api). */
const BASEURL = "/api";

const API = "http://127.0.0.1:5000/api";
const $ = (s) => document.querySelector(s);
const money = (n) => "₦" + Number(n).toLocaleString("en-NG");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mem = {};
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
  del: (k) => { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } },
};

async function api(path, opt = {}) {
  const res = await fetch(API + path, {
    method: opt.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: opt.body ? JSON.stringify(opt.body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data?.error || "Something went wrong"); e.status = res.status; throw e; }
  return data;
}

/* cart id lives in the browser, the cart itself lives on the server */
async function loadCart(create = false) {
  const id = store.get("bd_cart");
  if (id) {
    try { return await api("/cart/" + id); }
    catch (e) { if (e.status !== 404) throw e; store.del("bd_cart"); }
  }
  if (!create) return null;
  const c = await api("/cart", { method: "POST" });
  store.set("bd_cart", c.cart_id);
  return c;
}
function setBadge(n, animate) {
  const b = $("#badge"); if (!b) return;
  b.textContent = n;
  if (animate) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
}
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 2200);
}

/* animations */
function wire() {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.15 });
  document.querySelectorAll(".reveal").forEach((el, i) => { el.style.transitionDelay = (i % 4) * 90 + "ms"; io.observe(el); });
  document.querySelectorAll(".imgwrap").forEach((w) => {
    const t = w.querySelector(".tilt");
    w.addEventListener("mousemove", (e) => {
      const r = w.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      t.style.transform = `rotateY(${x * 28}deg) rotateX(${-y * 28}deg) translateY(-8px) scale(1.08)`;
    });
    w.addEventListener("mouseleave", () => (t.style.transform = ""));
  });
  const s = $("#stage");
  if (s) {
    const im = s.querySelector("img"), hero = s.parentElement;
    hero.addEventListener("mousemove", (e) => {
      const r = s.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height;
      im.style.transform = `rotateY(${x * 30}deg) rotateX(${-y * 30}deg)`;
    });
    hero.addEventListener("mouseleave", () => (im.style.transform = ""));
  }
}

const summary = (c, extra = "") => `<div class="box"><h3 style="margin-bottom:12px">Order Summary</h3>
  ${c.items.map((i) => `<div class="r"><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.line_total)}</span></div>`).join("")}
  <div class="r"><span>Subtotal</span><span>${money(c.subtotal)}</span></div>
  <div class="r"><span>Delivery</span><span>${c.shipping ? money(c.shipping) : "Free"}</span></div>
  <div class="r t"><span>Total</span><span>${money(c.total)}</span></div>${extra}</div>`;

const LOCAL_PRODUCTS = [
  { name: "Crescent Monogram Hobo", tagline: "A timeless everyday statement", price: 85000, image_url: "/images/hobo-front.jpg", hover_image: "/images/hobo-back.jpg" },
  { name: "Classic Green Satchel", tagline: "Polished style for every occasion", price: 95000, image_url: "/images/green-satchel.jpg" },
  { name: "Everyday Smile Backpack", tagline: "Room to move, made to stand out", price: 75000, image_url: "/images/smile-backpack.jpg" },
  { name: "Artisan Weave Backpack", tagline: "Textured by hand, designed to last", price: 90000, image_url: "/images/weave-backpack.jpg" },
];

function renderProducts(list, local = false) {
  return list.map((p) => `<div class="pcard reveal"><div class="imgwrap"><div class="tilt ${p.hover_image ? "has-alt" : ""}"><img class="main" src="${esc(p.image_url)}" alt="${esc(p.name)}">${p.hover_image ? `<img class="alt" src="${esc(p.hover_image)}" alt="${esc(p.name)} back view">` : ""}</div></div>
    <div class="pinfo"><h3>${esc(p.name)}</h3><div class="tag">${esc(p.tagline)}</div><div class="row"><span class="price">${money(p.price)}</span><button class="add" ${local ? "disabled" : `data-add="${p.id}" ${p.stock < 1 ? "disabled" : ""}`}>${local ? "Unavailable" : p.stock < 1 ? "Sold out" : "Add to cart"}</button></div></div></div>`).join("");
}

const pages = {
  async home(app) {
    app.innerHTML = `<section class="hero"><div><div class="eyebrow">New Collection</div><h1>Carry elegance,<br>everywhere.</h1><p>Handcrafted handbags and backpacks designed to turn every entrance into a statement.</p><a class="btn" href="#shop">Shop the collection</a></div><div class="stage" id="stage"><img src="/images/hobo-front.jpg" alt="Crescent Monogram Hobo bag"></div></section>
    <section class="sec" id="shop"><h2 class="reveal">The Collection</h2><p class="sub reveal">Hover a bag to see it move.</p><div class="grid" id="grid"><p class="empty">Loading…</p></div></section>
    <section class="sec feat"><div class="reveal"><b>Free Delivery</b>On orders above ₦150,000</div><div class="reveal"><b>Premium Quality</b>Finished by skilled artisans</div><div class="reveal"><b>Easy Returns</b>7-day hassle-free returns</div></section>`;
    try {
      const list = await api("/products");
      $("#grid").innerHTML = list.length ? renderProducts(list) : `<p class="empty">No products yet.</p>`;
    } catch (e) {
      $("#grid").innerHTML = `<p class="empty" style="grid-column:1/-1">Showing our local collection. Online ordering is temporarily unavailable.</p>${renderProducts(LOCAL_PRODUCTS, true)}`;
    }
  },

  async cart(app) {
    const c = await loadCart();
    if (!c || !c.items.length) { app.innerHTML = `<div class="page"><h2>Your Cart</h2><div class="empty"><p>Your cart is empty.</p><br><a class="btn" href="index.html">Start shopping</a></div></div>`; return; }
    app.innerHTML = `<div class="page"><h2>Your Cart</h2><div class="layout"><div>${c.items.map((i) => `<div class="item"><img src="${esc(i.image_url)}" alt=""><div><b>${esc(i.name)}</b><div class="tag">${money(i.price)}</div>
      <div class="qty"><button data-qty="${i.product_id}" data-d="-1" aria-label="Decrease">−</button><span>${i.qty}</span><button data-qty="${i.product_id}" data-d="1" aria-label="Increase">+</button></div>
      <button class="rm" data-rm="${i.product_id}">Remove</button></div><b>${money(i.line_total)}</b></div>`).join("")}</div>
      ${summary(c, `<a class="btn" href="checkout.html">Proceed to checkout</a>`)}</div></div>`;
    pages._cart = c;
  },

  async checkout(app) {
    const c = await loadCart();
    if (!c || !c.items.length) { location.replace("cart.html"); return; }
    app.innerHTML = `<div class="page"><h2>Checkout</h2><div class="layout"><form id="f" novalidate>
      <div class="two"><div><label>Full name</label><input name="name" autocomplete="name" required></div><div><label>Phone</label><input name="phone" type="tel" autocomplete="tel" required></div></div>
      <label>Email</label><input name="email" type="email" autocomplete="email" required>
      <label>Delivery address</label><input name="address" autocomplete="street-address" required>
      <div class="two"><div><label>City</label><input name="city" required></div><div><label>State</label><input name="state" required></div></div>
      <label>Payment method</label><select name="payment"><option>Pay on delivery</option><option>Bank transfer</option><option>Card</option></select>
      <p class="err" id="err"></p><br><button class="btn" id="pay" type="submit">Place order · ${money(c.total)}</button></form>${summary(c)}</div></div>`;
    $("#f").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("#pay"); btn.disabled = true; $("#err").textContent = "";
      try {
        const body = { ...Object.fromEntries(new FormData(e.target)), cart_id: c.cart_id };
        const o = await api("/checkout", { method: "POST", body });
        store.set("bd_last", JSON.stringify({ id: o.id, email: o.email }));
        location.href = "order.html";
      } catch (err) { $("#err").textContent = err.message; btn.disabled = false; }
    });
  },

  async order(app) {
    let last = null; try { last = JSON.parse(store.get("bd_last")); } catch (e) {}
    if (!last) { location.replace("index.html"); return; }
    try {
      const o = await api(`/orders/${encodeURIComponent(last.id)}?email=${encodeURIComponent(last.email)}`);
      app.innerHTML = `<div class="page" style="text-align:center;max-width:640px"><div class="ok">✓</div><h2>Thank you, ${esc(o.name.split(" ")[0])}!</h2>
      <p class="tag">Your order <b style="color:var(--gold)">${esc(o.id)}</b> has been placed (status: ${esc(o.status)}). A confirmation will be sent to ${esc(o.email)}.</p>
      <div class="box" style="position:static;text-align:left;margin-top:28px">${o.items.map((i) => `<div class="r"><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join("")}
      <div class="r"><span>Delivery</span><span>${o.shipping ? money(o.shipping) : "Free"}</span></div><div class="r t"><span>Total</span><span>${money(o.total)}</span></div>
      <div class="r"><span>Ship to</span><span>${esc(o.address)}, ${esc(o.city)}, ${esc(o.state)}</span></div><div class="r"><span>Payment</span><span>${esc(o.payment)}</span></div></div>
      <br><a class="btn" href="index.html">Continue shopping</a></div>`;
    } catch (e) { app.innerHTML = `<div class="page empty"><p>${esc(e.message)}</p><br><a class="btn" href="index.html">Back to shop</a></div>`; }
  },
};

document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-add],[data-qty],[data-rm]"); if (!t) return;
  try {
    if (t.dataset.add) {
      t.disabled = true;
      const c0 = await loadCart(true);
      const c = await api(`/cart/${c0.cart_id}/items`, { method: "POST", body: { product_id: +t.dataset.add, qty: 1 } });
      setBadge(c.count, true); toast("Added to your cart"); t.disabled = false;
    } else {
      const id = store.get("bd_cart");
      const c = t.dataset.rm
        ? await api(`/cart/${id}/items/${t.dataset.rm}`, { method: "DELETE" })
        : await api(`/cart/${id}/items/${t.dataset.qty}`, { method: "PATCH", body: { qty: pages._cart.items.find((i) => i.product_id == t.dataset.qty).qty + +t.dataset.d } });
      setBadge(c.count); await pages.cart($("#app"));
    }
  } catch (err) { toast(err.message); if (t.dataset.add) t.disabled = false; }
});

document.addEventListener("DOMContentLoaded", async () => {
  $("#hd").innerHTML = `<a class="logo" href="index.html">Boni<span>Dior</span></a><nav><a class="hide" href="index.html">Home</a><a class="hide" href="index.html#shop">Shop</a><a href="admin.html">Admin</a><a class="cartbtn" href="cart.html">Cart <span class="badge" id="badge">0</span></a></nav>`;
  $("#ft").textContent = "© 2026 BoniDior. Crafted for those who carry style.";
  loadCart().then((c) => c && setBadge(c.count)).catch(() => {});
  try { await pages[document.body.dataset.page]($("#app")); } catch (e) { $("#app").innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
  wire();
});
