const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
});

const state = {
  role: "seller",
  user: null,
  token: localStorage.getItem("aelam_token") || "",
  auctions: [],
  selectedAuction: null
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function api(path, options = {}) {
  return fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(state.token ? { "X-Session-Token": state.token } : {}),
      ...(options.headers || {})
    }
  }).then(async (response) => {
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed");
    return data;
  });
}

function setMessage(text, ok = false) {
  const box = $("#authMessage");
  box.textContent = text;
  box.className = `message ${ok ? "ok" : ""}`;
}

function showAuthTab(tabName) {
  $("#loginForm").classList.toggle("hidden", tabName !== "login");
  $("#registerForm").classList.toggle("hidden", tabName !== "register");
  $("#otpForm").classList.toggle("hidden", tabName !== "otp");
  const titles = {
    login: ["Secure access", "Login to your account", "Use your registered email and password. AELAM opens the correct panel automatically."],
    register: ["Create account", "Register as seller or bidder", "Choose your role, enter a real email, then verify the OTP sent to your inbox."],
    otp: ["Email verification", "Enter your OTP", "Check your email inbox or spam folder. The OTP expires in 10 minutes."]
  };
  const [eyebrow, title, hint] = titles[tabName];
  $("#authEyebrow").textContent = eyebrow;
  $("#authTitle").textContent = title;
  $("#authHint").textContent = hint;
  setMessage("", true);
}

function showApp() {
  $("#authScreen").classList.add("hidden");
  $("#app").classList.remove("hidden");
  $("#userName").textContent = state.user.name;
  $("#userRole").textContent = state.user.role;
  buildNav();
  showRoleView(state.user.role);
  loadAuctions();
  connectRealtime();
}

function showAuth() {
  $("#app").classList.add("hidden");
  $("#authScreen").classList.remove("hidden");
}

function buildNav() {
  const nav = $("#appNav");
  const role = state.user.role;
  const labels = {
    seller: [["seller", "Seller panel"]],
    bidder: [["bidder", "Bidder panel"]],
    admin: [["admin", "Admin panel"]]
  };
  nav.innerHTML = labels[role]
    .map(([view, label]) => `<button class="nav-button active" data-view="${view}">${label}</button>`)
    .join("");
}

function showRoleView(role) {
  $$(".view").forEach((view) => view.classList.remove("active"));
  $(`#${role}View`).classList.add("active");
  $("#workspaceTitle").textContent = role === "seller" ? "Seller dashboard" : role === "bidder" ? "Bidder dashboard" : "Admin dashboard";
}

async function loadAuctions() {
  const data = await api("/api/auctions");
  state.auctions = data.auctions;
  renderSeller();
  renderBidder();
  renderAdmin();
}

function auctionImage(auction) {
  return auction.imageUrl
    ? `<img src="${auction.imageUrl}" alt="${escapeHtml(auction.title)}" />`
    : `<div class="image-fallback">AELAM</div>`;
}

function statusClass(status) {
  return status === "live" ? "live" : status === "pending" ? "pending" : "removed";
}

function auctionCard(auction, actions = "") {
  return `
    <article class="auction-card ${auction.suspicious ? "danger" : ""}">
      <div class="auction-media">${auctionImage(auction)}</div>
      <div class="auction-body">
        <div class="card-top">
          <span class="status ${statusClass(auction.status)}">${auction.status}</span>
          ${auction.suspicious ? `<span class="flag">suspicious</span>` : ""}
        </div>
        <h4>${escapeHtml(auction.title)}</h4>
        <p>${escapeHtml(auction.description)}</p>
        <div class="card-meta">
          <span>${escapeHtml(auction.category)}</span>
          <span>${auction.bidCount} bids</span>
        </div>
        <div class="price-row">
          <span>Current bid</span>
          <strong>${money.format(auction.currentBid)}</strong>
        </div>
        <div class="card-meta">
          <span>Seller: ${escapeHtml(auction.seller)}</span>
          <span>Min +${money.format(auction.minIncrement)}</span>
        </div>
        ${actions}
      </div>
    </article>
  `;
}

function renderSeller() {
  if (!state.user || state.user.role !== "seller") return;
  const mine = state.auctions.filter((auction) => auction.sellerId === state.user.id);
  $("#sellerAuctions").innerHTML = mine.length
    ? mine.map((auction) => auctionCard(auction)).join("")
    : `<div class="empty-state">No listings yet. Upload your first item and admin will approve it.</div>`;
}

function renderBidder() {
  if (!state.user || state.user.role !== "bidder") return;
  const live = state.auctions.filter((auction) => auction.status === "live");
  $("#liveAuctions").innerHTML = live.length
    ? live
        .map((auction) =>
          auctionCard(
            auction,
            `<form class="bid-form" data-bid="${auction.id}">
              <input name="amount" type="number" min="${auction.currentBid + auction.minIncrement}" value="${auction.currentBid + auction.minIncrement}" />
              <button class="primary-button">Bid</button>
              <button class="ghost-button" type="button" data-history="${auction.id}">History</button>
            </form>`
          )
        )
        .join("")
    : `<div class="empty-state">No live auctions yet. Wait for admin to approve seller uploads.</div>`;

  $$("[data-bid]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const auctionId = Number(form.dataset.bid);
      const amount = Number(new FormData(form).get("amount"));
      try {
        await api("/api/bids", {
          method: "POST",
          body: JSON.stringify({ auctionId, amount })
        });
        await loadAuctions();
      } catch (error) {
        alert(error.message);
      }
    });
  });

  $$("[data-history]").forEach((button) => {
    button.addEventListener("click", () => showBidHistory(Number(button.dataset.history)));
  });
}

function renderAdmin() {
  if (!state.user || state.user.role !== "admin") return;
  const pending = state.auctions.filter((auction) => auction.status === "pending").length;
  const live = state.auctions.filter((auction) => auction.status === "live").length;
  const suspicious = state.auctions.filter((auction) => auction.suspicious && auction.status !== "removed").length;
  $("#adminStats").innerHTML = [
    ["Pending", pending],
    ["Live", live],
    ["Suspicious", suspicious],
    ["Total", state.auctions.length]
  ]
    .map(([label, value]) => `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`)
    .join("");

  $("#adminAuctions").innerHTML = state.auctions.length
    ? state.auctions
        .map((auction) =>
          auctionCard(
            auction,
            `<div class="action-row">
              <button class="primary-button" data-admin="approve" data-id="${auction.id}">Approve</button>
              <button class="ghost-button" data-admin="reject" data-id="${auction.id}">Reject</button>
              <button class="danger-button" data-admin="remove" data-id="${auction.id}">Remove suspicious</button>
            </div>`
          )
        )
        .join("")
    : `<div class="empty-state">No seller uploads yet.</div>`;

  $$("[data-admin]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await api(`/api/admin/auctions/${button.dataset.id}/${button.dataset.admin}`, { method: "POST" });
        await loadAuctions();
      } catch (error) {
        alert(error.message);
      }
    });
  });
}

async function showBidHistory(auctionId) {
  const data = await api(`/api/bids?auctionId=${auctionId}`);
  $("#bidHistory").innerHTML = `
    <h3>Bid history</h3>
    ${
      data.bids.length
        ? data.bids.map((bid) => `<p><strong>${escapeHtml(bid.bidder)}</strong> ${money.format(bid.amount)}</p>`).join("")
        : "<p>No bids yet.</p>"
    }
  `;
}

function connectRealtime() {
  if (window.aelamEvents) return;
  window.aelamEvents = new EventSource("/api/events");
  window.aelamEvents.addEventListener("bid", async (event) => {
    const data = JSON.parse(event.data);
    toast(`${data.bidder} bid ${money.format(data.amount)}`);
    await loadAuctions();
    if (state.user.role === "bidder") showBidHistory(data.auctionId);
  });
  window.aelamEvents.addEventListener("auction_created", async () => {
    toast("New seller upload waiting for admin");
    await loadAuctions();
  });
  window.aelamEvents.addEventListener("admin_action", async () => {
    toast("Admin updated an auction");
    await loadAuctions();
  });
}

function toast(text) {
  const note = document.createElement("div");
  note.className = "toast";
  note.textContent = text;
  document.body.appendChild(note);
  setTimeout(() => note.remove(), 3200);
}

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function wireAuth() {
  $$(".role-pill").forEach((card) => {
    card.addEventListener("click", () => {
      state.role = card.dataset.role;
      $$(".role-pill").forEach((item) => item.classList.remove("active"));
      card.classList.add("active");
    });
  });

  $$("[data-auth]").forEach((button) => button.addEventListener("click", () => showAuthTab(button.dataset.auth)));

  $("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const form = new FormData(event.currentTarget);
      const data = await api("/api/login", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password")
        })
      });
      state.token = data.token;
      state.user = data.user;
      localStorage.setItem("aelam_token", state.token);
      showApp();
    } catch (error) {
      setMessage(error.message);
    }
  });

  $("#registerForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const form = new FormData(event.currentTarget);
      const data = await api("/api/register", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password"),
          role: state.role
        })
      });
      $("#otpForm [name='email']").value = form.get("email");
      showAuthTab("otp");
      setMessage("OTP sent to your email. Check inbox or spam folder.", true);
    } catch (error) {
      setMessage(error.message);
    }
  });

  const otpDigits = $$(".otp-digit");
  const otpFull = $("#otpFull");

  otpDigits.forEach((input, index) => {
    input.addEventListener("input", (e) => {
      if (e.target.value.length === 1 && index < otpDigits.length - 1) {
        otpDigits[index + 1].focus();
      }
      updateOtpFull();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !e.target.value && index > 0) {
        otpDigits[index - 1].focus();
      }
    });

    input.addEventListener("paste", (e) => {
      e.preventDefault();
      const pasteData = e.clipboardData.getData("text").slice(0, 6).split("");
      pasteData.forEach((char, i) => {
        if (otpDigits[i]) otpDigits[i].value = char;
      });
      updateOtpFull();
      const nextIndex = Math.min(pasteData.length, otpDigits.length - 1);
      otpDigits[nextIndex].focus();
    });
  });

  function updateOtpFull() {
    otpFull.value = otpDigits.map((d) => d.value).join("");
  }

  $("#otpForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      updateOtpFull();
      const form = new FormData(event.currentTarget);
      await api("/api/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email: form.get("email"), otp: form.get("otp") })
      });
      showAuthTab("login");
      $("#loginForm [name='email']").value = form.get("email");
      setMessage("Account verified. You can login now.", true);
    } catch (error) {
      setMessage(error.message);
    }
  });

  $("#resendOtp").addEventListener("click", async () => {
    const email = $("#otpForm [name='email']").value;
    try {
      await api("/api/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email })
      });
      setMessage("A new OTP has been sent to your email.", true);
    } catch (error) {
      setMessage(error.message);
    }
  });
}

function wireApp() {
  $("#logoutButton").addEventListener("click", () => {
    localStorage.removeItem("aelam_token");
    state.token = "";
    state.user = null;
    if (window.aelamEvents) {
      window.aelamEvents.close();
      window.aelamEvents = null;
    }
    showAuth();
  });

  $("#auctionForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("image");
    const imageData = await fileToDataUrl(file && file.size ? file : null);
    try {
      await api("/api/auctions", {
        method: "POST",
        body: JSON.stringify({
          title: form.get("title"),
          category: form.get("category"),
          startPrice: form.get("startPrice"),
          reservePrice: form.get("reservePrice"),
          minIncrement: form.get("minIncrement"),
          description: form.get("description"),
          imageData,
          imageName: file?.name
        })
      });
      event.currentTarget.reset();
      toast("Item uploaded. Waiting for admin approval.");
      await loadAuctions();
    } catch (error) {
      alert(error.message);
    }
  });
}

async function boot() {
  wireAuth();
  wireApp();
  setTimeout(async () => {
    $("#splash").classList.add("hidden");
    if (state.token) {
      try {
        const data = await api("/api/me");
        if (data.user) {
          state.user = data.user;
          showApp();
          return;
        }
      } catch {
        localStorage.removeItem("aelam_token");
      }
    }
    showAuth();
  }, 1400);
}

boot();
