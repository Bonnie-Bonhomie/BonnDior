const API = "https://bonndior.onrender.com/api";
const app = document.querySelector("#admin-app");
const statuses = ["pending", "paid", "shipped", "delivered", "cancelled"];
let adminKey = "";
let products = [];
let orders = [];
let customers = [];
let activeSection = "overview";
let loadingSection = "";

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));
const money = (value) => "₦" + Number(value || 0).toLocaleString("en-NG");
const date = (value) => value ? new Date(value).toLocaleString() : "—";

async function adminApi(path, options = {}) {
  // console.log(adminKey);
  const response = await fetch(API + path, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Key": adminKey,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error || "The admin request failed.");
    error.status = response.status;
    throw error;
  }
  return data;
}

function showLogin(message = "") {
  app.innerHTML = `<section class="admin-login">
    <p class="eyebrow">Store management</p>
    <h1>Admin sign in</h1>
    <p class="admin-muted">Enter the admin key configured on the BonnDior backend.</p>
    ${message ? `<p class="err" role="alert">${escapeHtml(message)}</p>` : ""}
    <form id="admin-login-form">
      <label for="admin-key">Admin key</label>
      <input id="admin-key" name="key" type="password" autocomplete="current-password" required>
      <button class="btn" type="submit">Continue</button>
    </form>
    <p class="admin-hint">Set a private <code>ADMIN_KEY</code> environment variable on the server. Do not use the backend’s default key in production.</p>
  </section>`;
}

function productRows() {
  if (!products.length) return `<tr><td colspan="5" class="admin-empty">No products found.</td></tr>`;
  return products.map((product) => `<tr>
    <td><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.tagline)}</small></td>
    <td>${money(product.price)}</td>
    <td>${product.stock}</td>
    <td><span class="admin-status ${product.active ? "is-active" : "is-inactive"}">${product.active ? "Active" : "Archived"}</span></td>
    <td class="admin-actions"><button class="text-btn" type="button" data-edit-product="${product.id}">Edit</button>
      ${product.active ? `<button class="text-btn danger" type="button" data-delete-product="${product.id}">Archive</button>` : ""}</td>
  </tr>`).join("");
}

function orderRows() {
  if (!orders.length) return `<tr><td colspan="6" class="admin-empty">No orders found.</td></tr>`;
  return orders.map((order) => `<tr data-order-row="${escapeHtml(order.id)}">
    <td><strong>${escapeHtml(order.id)}</strong><small>${date(order.created_at)}</small></td>
    <td>${escapeHtml(order.name)}<small>${escapeHtml(order.email)}</small></td>
    <td>${order.items.map((item) => `${escapeHtml(item.name)} × ${item.qty}`).join("<br>")}</td>
    <td>${money(order.total)}</td>
    <td><select aria-label="Status for ${escapeHtml(order.id)}" data-order-status>${statuses.map((status) => `<option value="${status}" ${status === order.status ? "selected" : ""}>${status}</option>`).join("")}</select></td>
    <td><button class="text-btn" type="button" data-save-order="${escapeHtml(order.id)}">Save</button></td>
  </tr>`).join("");
}

function customerRows() {
  if (!customers.length) return `<tr><td colspan="5" class="admin-empty">No customers found. Customers appear after their first order.</td></tr>`;
  return customers.map((customer) => `<tr>
    <td><strong>${escapeHtml(customer.name)}</strong></td>
    <td>${escapeHtml(customer.email)}</td>
    <td>${escapeHtml(customer.phone)}</td>
    <td>${customer.order_count}</td>
    <td>${money(customer.total_spent)}</td>
  </tr>`).join("");
}

function inventoryRows() {
  if (!products.length) return `<tr><td colspan="4" class="admin-empty">No products found.</td></tr>`;
  return products.map((product) => `<tr data-inventory-row="${product.id}">
    <td><strong>${escapeHtml(product.name)}</strong><small>${product.active ? "Active listing" : "Archived listing"}</small></td>
    <td>${product.stock === 0 ? `<span class="admin-status is-inactive">Out of stock</span>` : `${product.stock} in stock`}</td>
    <td><input data-stock-input type="number" min="0" step="1" value="${product.stock}" aria-label="Stock for ${escapeHtml(product.name)}"></td>
    <td><button class="text-btn" type="button" data-save-stock="${product.id}">Update stock</button></td>
  </tr>`).join("");
}

function sectionContent(section, content) {
  if (loadingSection !== section) return content;
  return `<div class="admin-loading" role="status"><span class="admin-spinner" aria-hidden="true"></span><span>Loading ${section}…</span></div>`;
}

function renderAdmin(message = "") {
  const activeProducts = products.filter((product) => product.active).length;
  const lowStock = products.filter((product) => product.active && product.stock <= 5).length;
  app.innerHTML = `${message ? `<p class="admin-alert" role="alert">${escapeHtml(message)}</p>` : ""}
    <div class="admin-heading"><div><p class="eyebrow">Store management</p><h1>Admin dashboard</h1></div>
      <button class="text-btn" type="button" data-logout>Sign out</button></div>
    <nav class="admin-tabs" aria-label="Admin sections">
      ${[["overview", "Overview"], ["products", "Products"], ["orders", "Orders"], ["customers", "Customers"], ["inventory", "Inventory"]].map(([key, title]) => `<button type="button" data-section="${key}" class="${activeSection === key ? "selected" : ""}" aria-current="${activeSection === key ? "page" : "false"}" ${loadingSection ? "disabled" : ""}>${title}</button>`).join("")}
    </nav>
    <section class="admin-section" data-admin-section="overview" ${activeSection !== "overview" ? "hidden" : ""}>
      ${sectionContent("overview", `<div class="admin-stats">
        <article class="admin-stat"><span>Active products</span><strong>${activeProducts}</strong></article>
        <article class="admin-stat"><span>Total orders</span><strong>${orders.length}</strong></article>
        <article class="admin-stat"><span>Customers</span><strong>${customers.length}</strong></article>
        <article class="admin-stat"><span>Low stock (5 or fewer)</span><strong>${lowStock}</strong></article>
      </div>
      <div class="admin-card"><h2>Recent orders</h2><div class="admin-table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>${orderRows()}</tbody></table></div></div>`)}
    </section>
    <section class="admin-section" data-admin-section="products" ${activeSection !== "products" ? "hidden" : ""}>
      ${sectionContent("products", `<div class="admin-card"><h2>Products</h2><p class="admin-muted">Create, edit, or archive products. Archived items are removed from the storefront but remain in order history.</p>
        <div class="admin-table-wrap"><table><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>${productRows()}</tbody></table></div>
      </div>
      <div class="admin-card"><h2 id="product-form-title">Add a product</h2>
        <form id="product-form" class="admin-form">
          <input type="hidden" name="id">
          <label>Name<input name="name" required maxlength="160"></label>
          <label>Tagline<input name="tagline" maxlength="240"></label>
          <div class="two">
            <label>Price (₦)<input name="price" type="number" min="0" step="1" required></label>
            <label>Stock<input name="stock" type="number" min="0" step="1" required></label>
          </div>
          <label>Image URL<input name="image_url" type="text"></label>
          <label>Hover image URL<input name="hover_image" type="text"></label>
          <label class="admin-check"><input name="active" type="checkbox" checked> Active on storefront</label>
          <div class="admin-actions"><button class="btn" type="submit">Save product</button><button class="text-btn" type="reset">Clear form</button></div>
        </form>
      </div>`)}
    </section>
    <section class="admin-section" data-admin-section="orders" ${activeSection !== "orders" ? "hidden" : ""}>
      ${sectionContent("orders", `<div class="admin-card"><h2>Orders</h2><div class="admin-table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>${orderRows()}</tbody></table></div></div>`)}
    </section>
    <section class="admin-section" data-admin-section="customers" ${activeSection !== "customers" ? "hidden" : ""}>
      ${sectionContent("customers", `<div class="admin-card"><h2>Customers</h2><p class="admin-muted">Customer records are summarized from checkout orders.</p><div class="admin-table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Orders</th><th>Total spent</th></tr></thead><tbody>${customerRows()}</tbody></table></div></div>`)}
    </section>
    <section class="admin-section" data-admin-section="inventory" ${activeSection !== "inventory" ? "hidden" : ""}>
      ${sectionContent("inventory", `<div class="admin-card"><h2>Inventory</h2><p class="admin-muted">Update stock quantities. Products with five or fewer items are counted as low stock.</p><div class="admin-table-wrap"><table><thead><tr><th>Product</th><th>Available</th><th>New quantity</th><th></th></tr></thead><tbody>${inventoryRows()}</tbody></table></div></div>`)}
    </section>`;
}

async function loadAdminData() {
  loadingSection = adminKey ? activeSection : "";
  if (loadingSection) renderAdmin();
  const [productList, orderList, customerList] = await Promise.all([
    adminApi("/products/admin"),
    adminApi("/admin/orders"),
    adminApi("/admin/customers"),
  ]);
  products = productList;
  orders = orderList;
  customers = customerList;
  loadingSection = "";
  renderAdmin();
}

async function loadAdminSection(section) {
  activeSection = section;
  loadingSection = section;
  renderAdmin();
  try {
    if (section === "overview") {
      const [productList, orderList, customerList] = await Promise.all([
        adminApi("/products/admin"),
        adminApi("/admin/orders"),
        adminApi("/admin/customers"),
      ]);
      products = productList;
      orders = orderList;
      customers = customerList;
    } else if (section === "products" || section === "inventory") {
      products = await adminApi("/products/admin");
    } else if (section === "orders") {
      orders = await adminApi("/admin/orders");
    } else if (section === "customers") {
      customers = await adminApi("/admin/customers");
    }
    loadingSection = "";
    renderAdmin();
  } catch (error) {
    handleAdminError(error);
  }
}

function handleAdminError(error) {
  loadingSection = "";
  if (error.status === 401) {
    adminKey = "";
    products = [];
    orders = [];
    customers = [];
    showLogin("Your admin key is no longer valid. Please sign in again.");
    return;
  }
  renderAdmin(error.message);
}

async function updateProduct(product, id) {
  return adminApi(id ? `/products/${id}` : "/products", {
    method: id ? "PUT" : "POST",
    body: product,
  });
}

app.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.id === "admin-login-form") {
    adminKey = new FormData(form).get("key").trim();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = "Signing in…";
    try {
      await loadAdminData();
    } catch (error) {
      adminKey = "";
      showLogin(error.status === 401 ? "That admin key was not accepted." : error.message);
    }
    return;
  }
  if (form.id !== "product-form") return;
  const values = new FormData(form);
  const id = values.get("id");
  const product = {
    name: values.get("name").trim(),
    tagline: values.get("tagline").trim(),
    price: Number(values.get("price")),
    stock: Number(values.get("stock")),
    image_url: values.get("image_url").trim(),
    hover_image: values.get("hover_image").trim(),
    active: values.has("active"),
  };
  try {
    activeSection = "products";
    loadingSection = activeSection;
    renderAdmin();
    await updateProduct(product, id);
    await loadAdminData();
  } catch (error) {
    handleAdminError(error);
  }
});

app.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.section) {
    await loadAdminSection(button.dataset.section);
    return;
  }
  if (button.hasAttribute("data-logout")) {
    adminKey = "";
    products = [];
    orders = [];
    customers = [];
    showLogin();
    return;
  }
  if (button.dataset.editProduct) {
    const product = products.find((item) => item.id === Number(button.dataset.editProduct));
    if (!product) return;
    const form = document.querySelector("#product-form");
    form.elements.id.value = product.id;
    form.elements.name.value = product.name;
    form.elements.tagline.value = product.tagline;
    form.elements.price.value = product.price;
    form.elements.stock.value = product.stock;
    form.elements.image_url.value = product.image_url;
    form.elements.hover_image.value = product.hover_image;
    form.elements.active.checked = Boolean(product.active);
    document.querySelector("#product-form-title").textContent = `Edit ${product.name}`;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  try {
    if (button.dataset.deleteProduct) {
      const product = products.find((item) => item.id === Number(button.dataset.deleteProduct));
      if (!product || !confirm(`Archive "${product.name}" from the storefront?`)) return;
      loadingSection = activeSection;
      renderAdmin();
      await adminApi(`/products/${product.id}`, { method: "DELETE" });
      await loadAdminData();
    } else if (button.dataset.saveStock) {
      const row = button.closest("[data-inventory-row]");
      const product = products.find((item) => item.id === Number(button.dataset.saveStock));
      const stock = Number(row.querySelector("[data-stock-input]").value);
      if (!product || !Number.isInteger(stock) || stock < 0) throw new Error("Enter a whole stock quantity of zero or more.");
      activeSection = "inventory";
      loadingSection = activeSection;
      renderAdmin();
      await updateProduct({ ...product, stock }, product.id);
      await loadAdminData();
    } else if (button.dataset.saveOrder) {
      const row = button.closest("[data-order-row]");
      const status = row.querySelector("[data-order-status]").value;
      loadingSection = activeSection;
      renderAdmin();
      await adminApi(`/admin/orders/${encodeURIComponent(button.dataset.saveOrder)}/status`, {
        method: "PATCH",
        body: { status },
      });
      await loadAdminData();
    }
  } catch (error) {
    handleAdminError(error);
  }
});

app.addEventListener("reset", (event) => {
  if (event.target.id !== "product-form") return;
  setTimeout(() => {
    event.target.elements.id.value = "";
    document.querySelector("#product-form-title").textContent = "Add a product";
  });
});

showLogin();
