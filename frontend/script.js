const API_URL =
  typeof window.GRIT_API_URL === "string"
    ? window.GRIT_API_URL
    : "http://localhost:3000";
const ticketsById = new Map();
let snapLoadPromise;
let ticketSalesOpen = false;

const navToggle = document.querySelector(".nav-toggle");
const navMenu = document.querySelector(".nav-menu");
let sectionScrollFrame = null;

function animateScrollTo(target) {
  const scrollContainer = document.scrollingElement;
  if (!scrollContainer) {
    return;
  }

  if (sectionScrollFrame !== null) {
    cancelAnimationFrame(sectionScrollFrame);
  }

  const start = scrollContainer.scrollTop;
  const scrollMargin = Number.parseFloat(
    window.getComputedStyle(target).scrollMarginTop
  ) || 0;
  const maximumScroll = scrollContainer.scrollHeight - window.innerHeight;
  const destination = Math.max(
    0,
    Math.min(
      maximumScroll,
      start + target.getBoundingClientRect().top - scrollMargin
    )
  );
  const distance = destination - start;

  if (Math.abs(distance) < 1) {
    return;
  }

  const duration = Math.min(1000, Math.max(500, Math.abs(distance) * 0.25));
  let startTime = null;

  function step(timestamp) {
    if (startTime === null) {
      startTime = timestamp;
    }

    const progress = Math.min((timestamp - startTime) / duration, 1);
    const easedProgress = 1 - Math.pow(1 - progress, 3);
    scrollContainer.scrollTop = start + distance * easedProgress;

    if (progress < 1) {
      sectionScrollFrame = requestAnimationFrame(step);
    } else {
      scrollContainer.scrollTop = destination;
      sectionScrollFrame = null;
    }
  }

  sectionScrollFrame = requestAnimationFrame(step);
}

// Reveal sections with a soft vertical slide as they enter the viewport.
const revealTargets = document.querySelectorAll(
  ".section:not(.hero), .ticket-section"
);

revealTargets.forEach(target => target.classList.add("reveal"));

if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealTargets.forEach(target => revealObserver.observe(target));

  const navLinks = Array.from(
    document.querySelectorAll(".nav-menu a")
  );
  const navObserver = new IntersectionObserver(entries => {
    const visible = entries
      .filter(entry => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

    if (!visible) {
      return;
    }

    navLinks.forEach(link => {
      link.classList.toggle(
        "active",
        link.getAttribute("href") === `#${visible.target.id}`
      );
    });
  }, { rootMargin: "-20% 0px -68% 0px", threshold: [0.05, 0.15, 0.35] });

  document.querySelectorAll("main section[id], footer[id]").forEach(section => {
    navObserver.observe(section);
  });
} else {
  revealTargets.forEach(target => target.classList.add("is-visible"));
}

if (navToggle && navMenu) {
  navToggle.addEventListener("click", () => {
    const isOpen = navMenu.classList.toggle("open");

    navToggle.setAttribute(
      "aria-expanded",
      String(isOpen)
    );
  });

  document.querySelectorAll(".nav-menu a").forEach(link => {
    link.addEventListener("click", () => {
      navMenu.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener("click", event => {
    const target = document.getElementById(link.hash.slice(1));
    if (!target) {
      return;
    }

    event.preventDefault();
    animateScrollTo(target);

    if (window.location.hash !== link.hash) {
      window.history.pushState(null, "", link.hash);
    }
  });
});

/*
|--------------------------------------------------------------------------
| Format mata uang
|--------------------------------------------------------------------------
*/

function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0
  }).format(amount);
}

/*
|--------------------------------------------------------------------------
| Menghindari HTML injection
|--------------------------------------------------------------------------
*/

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/*
|--------------------------------------------------------------------------
| Membuat benefit tiket
|--------------------------------------------------------------------------
*/

function renderBenefits(benefits) {
  if (!Array.isArray(benefits) || benefits.length === 0) {
    return "";
  }

  return `
    <ul class="ticket-benefits">
      ${benefits
        .map(benefit => `<li>${escapeHtml(benefit)}</li>`)
        .join("")}
    </ul>
  `;
}

/*
|--------------------------------------------------------------------------
| Membuat kartu tiket
|--------------------------------------------------------------------------
*/

function renderTicketCard(ticket) {
  const soldOut =
    ticket.status === "SOLD_OUT" ||
    ticket.stock <= 0;
  const unavailable = soldOut || !ticketSalesOpen;

  const statusText = !ticketSalesOpen
    ? "Penjualan ditutup"
    : soldOut
      ? "Habis"
      : "Tersedia";

  const stockText = !ticketSalesOpen
    ? "Pembelian tiket belum dibuka"
    : soldOut
      ? "Tiket telah habis"
      : `${ticket.stock} tiket tersedia`;

  return `
    <article class="ticket-card">
      <div class="ticket-card-content">
        <div class="ticket-description">
          <span
            class="ticket-status ${
              unavailable ? "sold-out" : "available"
            }"
          >
            ${statusText}
          </span>

          <h4>${escapeHtml(ticket.name)}</h4>

          <p>
            ${escapeHtml(
              ticket.description || "Tiket GRIT Boxing."
            )}
          </p>

          ${renderBenefits(ticket.benefits)}

          <small>
            Maksimal pembelian:
            ${Number(ticket.maxPurchase || 1)} tiket
          </small>
        </div>

        <div class="ticket-card-action">
          <strong class="ticket-price">
            ${formatRupiah(ticket.price)}
          </strong>

          <p class="ticket-stock">
            ${stockText}
          </p>

          <button
            type="button"
            class="select-ticket-button"
            data-ticket-id="${escapeHtml(ticket.id)}"
            ${unavailable ? "disabled" : ""}
          >
            ${!ticketSalesOpen ? "Belum Dibuka" : soldOut ? "Habis" : "Pilih Tiket"}
          </button>
        </div>
      </div>
    </article>
  `;
}

function formatEventDate(value, options) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("id-ID", {
    ...options,
    timeZone: "Asia/Jakarta"
  }).format(date);
}

function setTextContent(selector, value) {
  const element = document.querySelector(selector);
  if (element) {
    element.textContent = value;
  }
}

function applyEventDetails(event) {
  const configured = Boolean(event && event.isConfigured);
  const name = configured ? event.name : "GRIT BOXING";
  const date = configured
    ? formatEventDate(event.startAt, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      })
    : "Belum ada acara";
  const time = configured
    ? `${formatEventDate(event.startAt, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      })} WIB`
    : "Jadwal akan diumumkan";
  const location = configured ? event.location : "Lokasi belum diumumkan";
  const description =
    configured && event.description
      ? event.description
      : "Detail acara akan diumumkan.";

  setTextContent("#heroEventName", name);
  setTextContent("#heroEventDate", date);
  setTextContent("#heroEventTime", time);
  setTextContent("#heroEventLocation", location);
  setTextContent(
    "#heroEventAddress",
    configured ? "Lokasi pertandingan" : "Informasi acara akan diperbarui"
  );
  setTextContent("#eventDate", date);
  setTextContent("#eventTime", time);
  setTextContent("#eventLocation", location);
  setTextContent(
    "#eventAddress",
    configured ? "Lokasi pertandingan" : "Informasi lokasi akan diperbarui"
  );
  setTextContent("#eventDescription", description);
  setTextContent(
    "#eventMapLocation",
    configured ? location : "Lokasi acara akan diumumkan."
  );
  setTextContent("#ticketEventName", name);
  setTextContent("#checkoutEventName", name);
  setTextContent(
    "#ticketEventDate",
    configured ? `${date} · ${time}` : "Jadwal akan diumumkan"
  );
  setTextContent(
    "#ticketEventLocation",
    configured ? location : "Lokasi akan diumumkan"
  );
  document.title = configured ? name : "GRIT Boxing ID";

  const mapLink = document.querySelector("#eventMapLink");
  const mapUrl = configured ? event.mapUrl : "";
  if (mapLink) {
    mapLink.hidden = !mapUrl;
    if (mapLink.hidden) {
      mapLink.removeAttribute("href");
    } else {
      mapLink.href = mapUrl;
    }
  }

  ticketSalesOpen = Boolean(event && event.salesOpen);
  const notice = document.querySelector("#ticketSalesNotice");
  if (notice) {
    notice.hidden = ticketSalesOpen;
    notice.textContent = configured
      ? "Penjualan tiket belum dibuka atau sudah ditutup."
      : "Belum ada acara aktif. Penjualan tiket belum dibuka.";
  }
}

async function loadEventSummary() {
  const errorNotice = document.querySelector("#heroLoadError");

  try {
    const response = await fetch(`${API_URL}/api/ticket-categories`);
    if (!response.ok) {
      throw new Error(`Server memberikan status ${response.status}`);
    }

    const result = await response.json();
    if (!result.success || !Array.isArray(result.data)) {
      throw new Error("Format data acara tidak sesuai.");
    }

    applyEventDetails(result.event);

    const availablePrices = result.data
      .flatMap(category => Array.isArray(category.tickets) ? category.tickets : [])
      .filter(ticket =>
        result.event &&
        result.event.salesOpen &&
        ticket.status !== "SOLD_OUT" &&
        ticket.stock > 0
      )
      .map(ticket => Number(ticket.price))
      .filter(Number.isFinite);

    setTextContent(
      "#eventStartingPrice",
      availablePrices.length > 0
        ? `Mulai dari ${formatRupiah(Math.min(...availablePrices))}`
        : "Cek tiket tersedia"
    );

    if (errorNotice) {
      errorNotice.hidden = true;
    }
  } catch (error) {
    console.error("Gagal memuat informasi acara:", error);
    if (errorNotice) {
      errorNotice.hidden = false;
    }
  }
}

function formatReviewDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    return "Tanggal tidak tersedia";
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta"
  }).format(date);
}

function renderReviews(reviews) {
  const reviewList = document.querySelector("#reviewList");
  if (!reviewList) {
    return;
  }

  if (reviews.length === 0) {
    reviewList.innerHTML =
      '<p class="review-state">Belum ada ulasan. Jadilah yang pertama berbagi pengalaman.</p>';
    return;
  }

  const fragment = document.createDocumentFragment();
  reviews.slice(0, 3).forEach(review => {
    const card = document.createElement("article");
    card.className = "review-card";

    const rating = Number(review.rating);
    const stars = document.createElement("p");
    stars.className = "review-card-rating";
    stars.setAttribute("aria-label", `Rating ${rating} dari 5`);
    stars.textContent = `${"★".repeat(rating)}${"☆".repeat(5 - rating)}`;

    const text = document.createElement("blockquote");
    text.textContent = review.text;

    const footer = document.createElement("div");
    footer.className = "review-card-footer";

    const buyer = document.createElement("div");
    buyer.className = "review-card-buyer";
    const name = document.createElement("strong");
    name.textContent = review.customerName;
    const ticket = document.createElement("span");
    ticket.textContent = `${review.ticketName} · ${review.eventName}`;
    buyer.append(name, ticket);

    const date = document.createElement("time");
    date.className = "review-card-date";
    date.dateTime = review.createdAt;
    date.textContent = formatReviewDate(review.createdAt);

    footer.append(buyer, date);
    card.append(stars, text, footer);
    fragment.append(card);
  });

  reviewList.replaceChildren(fragment);
}

async function loadReviews() {
  const reviewList = document.querySelector("#reviewList");
  if (!reviewList) {
    return;
  }

  try {
    const response = await fetch(`${API_URL}/api/reviews`);
    if (!response.ok) {
      throw new Error(`Server memberikan status ${response.status}`);
    }

    const result = await response.json();
    if (!result.success || !Array.isArray(result.data)) {
      throw new Error("Format data ulasan tidak sesuai.");
    }

    renderReviews(result.data);
  } catch (error) {
    console.error("Gagal memuat ulasan tiket:", error);
    reviewList.innerHTML =
      '<p class="review-state">Ulasan gagal dimuat. Muat ulang halaman untuk mencoba kembali.</p>';
  }
}

const reviewForm = document.querySelector("#reviewForm");
const reviewDialog = document.querySelector("#reviewDialog");
const openReviewDialog = document.querySelector("#openReviewDialog");
const closeReviewDialog = document.querySelector("#closeReviewDialog");

if (reviewDialog && openReviewDialog && closeReviewDialog) {
  openReviewDialog.addEventListener("click", () => {
    const status = document.querySelector("#reviewFormStatus");
    status.textContent = "";
    status.classList.remove("is-success");
    reviewDialog.showModal();
    openReviewDialog.setAttribute("aria-expanded", "true");
  });

  closeReviewDialog.addEventListener("click", () => {
    reviewDialog.close();
  });

  reviewDialog.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      reviewDialog.close();
    }
  });

  reviewDialog.addEventListener("click", event => {
    if (event.target === reviewDialog) {
      reviewDialog.close();
    }
  });

  reviewDialog.addEventListener("close", () => {
    openReviewDialog.setAttribute("aria-expanded", "false");
  });
}

if (reviewForm) {
  reviewForm.addEventListener("submit", async event => {
    event.preventDefault();

    const submitButton = document.querySelector("#reviewSubmit");
    const status = document.querySelector("#reviewFormStatus");
    const formData = new FormData(reviewForm);
    const payload = {
      ticketCode: formData.get("ticketCode"),
      email: formData.get("email"),
      rating: Number(formData.get("rating")),
      text: formData.get("text")
    };

    submitButton.disabled = true;
    submitButton.textContent = "Mengirim...";
    status.classList.remove("is-success");
    status.textContent = "";

    try {
      const response = await fetch(`${API_URL}/api/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      let result;
      try {
        result = await response.json();
      } catch (error) {
        throw new Error("Respons server tidak dapat dibaca.");
      }

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Ulasan gagal dikirim.");
      }

      reviewForm.reset();
      status.classList.add("is-success");
      status.textContent = result.message;
      await loadReviews();
    } catch (error) {
      console.error("Gagal mengirim ulasan tiket:", error);
      status.textContent = error.message;
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Kirim ulasan";
    }
  });
}

/*
|--------------------------------------------------------------------------
| Mengambil kategori tiket dari backend
|--------------------------------------------------------------------------
*/

async function loadTicketCategories() {
  const container =
    document.querySelector("#ticketCategories");

  if (!container) {
    if (document.querySelector("#heroEventName")) {
      await loadEventSummary();
    }
    return;
  }

  container.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Memuat tiket...</p>
    </div>
  `;

  try {
    const response = await fetch(
      `${API_URL}/api/ticket-categories`
    );

    if (!response.ok) {
      throw new Error(
        `Server memberikan status ${response.status}`
      );
    }

    const result = await response.json();

    if (
      !result.success ||
      !Array.isArray(result.data)
    ) {
      throw new Error("Format data tiket tidak sesuai.");
    }

    applyEventDetails(result.event);

    if (result.data.length === 0) {
      container.innerHTML = `
        <div class="ticket-error">
          <strong>Belum ada tiket tersedia.</strong>
          <p>
            Silakan periksa kembali informasi penjualan tiket.
          </p>
        </div>
      `;

      return;
    }

    ticketsById.clear();
    const availablePrices = [];
    result.data.forEach(category => {
      (category.tickets || []).forEach(ticket => {
        ticketsById.set(ticket.id, ticket);
        if (
          ticketSalesOpen &&
          ticket.status !== "SOLD_OUT" &&
          ticket.stock > 0
        ) {
          availablePrices.push(Number(ticket.price));
        }
      });
    });
    setTextContent("#eventStartingPrice",
      availablePrices.length > 0
        ? `Mulai dari ${formatRupiah(Math.min(...availablePrices))}`
        : "Cek tiket tersedia");

    container.innerHTML = result.data
      .map(category => {
        const tickets = Array.isArray(category.tickets)
          ? category.tickets
          : [];

        return `
          <section class="ticket-category">
            <div class="ticket-category-heading">
              <div>
                <h3>${escapeHtml(category.name)}</h3>

                <p>
                  ${escapeHtml(
                    category.description || ""
                  )}
                </p>
              </div>

              <span class="ticket-category-count">
                ${tickets.length} jenis tiket
              </span>
            </div>

            <div class="ticket-list">
              ${tickets
                .map(ticket => renderTicketCard(ticket))
                .join("")}
            </div>
          </section>
        `;
      })
      .join("");

    activateTicketButtons();
  } catch (error) {
    console.error("Gagal memuat tiket:", error);

    container.innerHTML = `
      <div class="ticket-error">
        <strong>Data tiket gagal dimuat.</strong>

        <p>
          Periksa koneksi backend dan URL API di
          <code>frontend/config.js</code>.
        </p>

        <button
          type="button"
          class="btn btn-dark retry-button"
          id="retryTickets"
        >
          Coba Lagi
        </button>
      </div>
    `;

    const retryButton =
      document.querySelector("#retryTickets");

    if (retryButton) {
      retryButton.addEventListener(
        "click",
        loadTicketCategories
      );
    }
  }
}

/*
|--------------------------------------------------------------------------
| Tombol pemilihan tiket
|--------------------------------------------------------------------------
*/

function activateTicketButtons() {
  const buttons = document.querySelectorAll(
    ".select-ticket-button:not(:disabled)"
  );

  buttons.forEach(button => {
    button.addEventListener("click", () => {
      const ticketId = button.dataset.ticketId;
      const ticket = ticketsById.get(ticketId);
      const checkoutDialog =
        document.querySelector("#checkoutDialog");

      if (!ticket || !checkoutDialog) {
        return;
      }

      document.querySelector("#checkoutTicketId").value =
        ticket.id;
      document.querySelector("#checkoutTicketName").textContent =
        ticket.name;
      document.querySelector("#checkoutTicketPrice").textContent =
        formatRupiah(ticket.price);
      document.querySelector("#checkoutStatus").textContent = "";
      paymentPageStatus.hidden = true;
      paymentPageStatus.textContent = "";
      checkoutDialog.showModal();
    });
  });
}

function loadSnap(clientKey, isProduction) {
  if (
    window.snap &&
    Array.from(document.scripts).some(
      script => script.dataset.clientKey === clientKey
    )
  ) {
    return Promise.resolve();
  }

  if (snapLoadPromise) {
    return snapLoadPromise;
  }

  snapLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = isProduction
      ? "https://app.midtrans.com/snap/snap.js"
      : "https://app.sandbox.midtrans.com/snap/snap.js";
    script.dataset.clientKey = clientKey;
    script.setAttribute("data-client-key", clientKey);
    script.onload = () => resolve();
    script.onerror = () => {
      snapLoadPromise = null;
      reject(new Error("Komponen pembayaran Midtrans gagal dimuat."));
    };
    document.head.appendChild(script);
  });

  return snapLoadPromise;
}

const checkoutForm =
  document.querySelector("#checkoutForm");
const checkoutDialog =
  document.querySelector("#checkoutDialog");
const checkoutClose =
  document.querySelector("#checkoutClose");
const paymentPageStatus =
  document.querySelector("#paymentPageStatus");

function showPaymentPageStatus(message, status = "") {
  if (!paymentPageStatus) {
    return;
  }
  paymentPageStatus.textContent = message;
  paymentPageStatus.className = "payment-page-status";
  if (status) {
    paymentPageStatus.classList.add(`is-${status}`);
  }
  paymentPageStatus.hidden = false;
  paymentPageStatus.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });
}

if (checkoutDialog && checkoutClose) {
  checkoutClose.addEventListener("click", () => {
    checkoutDialog.close();
  });
}

if (checkoutForm) {
  checkoutForm.addEventListener("submit", async event => {
    event.preventDefault();

    const submitButton =
      document.querySelector("#checkoutSubmit");
    const status =
      document.querySelector("#checkoutStatus");
    const ticketId =
      document.querySelector("#checkoutTicketId").value;
    const name =
      document.querySelector("#checkoutName").value.trim();
    const email =
      document.querySelector("#checkoutEmail").value.trim();
    const phone =
      document.querySelector("#checkoutPhone").value.trim();

    status.textContent = "Menyiapkan pembayaran...";
    submitButton.disabled = true;

    try {
      const response = await fetch(`${API_URL}/api/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId, name, email, phone })
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Transaksi tidak dapat dibuat."
        );
      }

      await loadSnap(result.clientKey, result.isProduction);
      if (!window.snap) {
        throw new Error("Komponen pembayaran Midtrans tidak tersedia.");
      }

      checkoutDialog.close();
      showPaymentPageStatus("Silakan selesaikan pembayaran di Midtrans.");
      window.snap.pay(result.token, {
        onSuccess: () => {
          showPaymentPageStatus(
            "Pembayaran berhasil. Kode tiket akan dikirim ke email setelah dikonfirmasi Midtrans.",
            "success"
          );
        },
        onPending: () => {
          showPaymentPageStatus(
            "Pembayaran menunggu konfirmasi Midtrans."
          );
        },
        onError: () => {
          showPaymentPageStatus(
            "Pembayaran gagal. Silakan coba kembali.",
            "error"
          );
        },
        onClose: () => {
          showPaymentPageStatus(
            "Jendela pembayaran ditutup. Jika pembayaran sudah dilakukan, tunggu konfirmasi email."
          );
        }
      });
    } catch (error) {
      console.error("Checkout gagal:", error);
      if (checkoutDialog.open) {
        status.textContent = error.message;
      } else {
        showPaymentPageStatus(error.message, "error");
      }
    } finally {
      submitButton.disabled = false;
    }
  });
}


const showAllButton =
  document.querySelector("#showAll");

const fightGrid =
  document.querySelector("#fightGrid");

if (showAllButton && fightGrid) {
  showAllButton.addEventListener("click", () => {
    fightGrid.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  });
}

function renderFightCards(fightCards) {
  if (!fightGrid) {
    return;
  }
  if (showAllButton) {
    showAllButton.hidden = fightCards.length === 0;
  }
  fightGrid.innerHTML =
    fightCards.length > 0
      ? fightCards
          .map(
            fight => `
              <article class="fight-card">
                <div class="fighters">
                  <div>
                    <div class="avatar">
                      ${
                        fight.redImageId
                          ? `<img src="${escapeHtml(
                              `${API_URL}/api/site-images/${encodeURIComponent(fight.redImageId)}`
                            )}" alt="${escapeHtml(fight.redName)}">`
                          : ""
                      }
                    </div>
                    <b>${escapeHtml(fight.redName)}</b>
                  </div>
                  <strong>VS</strong>
                  <div>
                    <div class="avatar">
                      ${
                        fight.blueImageId
                          ? `<img src="${escapeHtml(
                              `${API_URL}/api/site-images/${encodeURIComponent(fight.blueImageId)}`
                            )}" alt="${escapeHtml(fight.blueName)}">`
                          : ""
                      }
                    </div>
                    <b>${escapeHtml(fight.blueName)}</b>
                  </div>
                </div>
                <p>${escapeHtml(fight.division)}</p>
              </article>
            `
          )
          .join("")
      : '<p class="site-content-empty">Fight Card akan diumumkan.</p>';
}

function renderSponsorLogos(sponsors) {
  const logoGrid = document.querySelector(".logo-grid");
  if (!logoGrid) {
    return;
  }
  logoGrid.innerHTML =
    sponsors.length > 0
      ? sponsors
          .map(
            sponsor => `
              <div class="sponsor-logo">
                ${
                  sponsor.imageId
                    ? `<img src="${escapeHtml(
                        `${API_URL}/api/site-images/${encodeURIComponent(sponsor.imageId)}`
                      )}" alt="${escapeHtml(sponsor.name)} logo">`
                    : `<span>${escapeHtml(sponsor.name)}</span>`
                }
              </div>
            `
          )
          .join("")
      : '<p class="site-content-empty">Informasi sponsor akan diumumkan.</p>';
}

async function loadSiteContent() {
  try {
    const response = await fetch(`${API_URL}/api/site-content`);
    if (!response.ok) {
      throw new Error(`Server memberikan status ${response.status}`);
    }

    const result = await response.json();
    if (
      !result.success ||
      !result.data ||
      !Array.isArray(result.data.fightCards) ||
      !Array.isArray(result.data.sponsors)
    ) {
      throw new Error("Format konten website tidak sesuai.");
    }

    renderFightCards(result.data.fightCards);
    renderSponsorLogos(result.data.sponsors);
  } catch (error) {
    console.error("Gagal memuat Fight Card dan logo sponsor:", error);
    if (showAllButton) {
      showAllButton.hidden = true;
    }
    if (fightGrid) {
      fightGrid.innerHTML =
        '<p class="site-content-error">Fight Card gagal dimuat. Muat ulang halaman untuk mencoba kembali.</p>';
    }
    const logoGrid = document.querySelector(".logo-grid");
    if (logoGrid) {
      logoGrid.innerHTML =
        '<p class="site-content-error">Logo sponsor gagal dimuat. Muat ulang halaman untuk mencoba kembali.</p>';
    }
  }
}

loadTicketCategories();
loadSiteContent();
loadReviews();