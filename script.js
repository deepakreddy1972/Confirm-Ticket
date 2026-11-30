
// ==========================================
// CONFIRMTICKET - FRONTEND JAVASCRIPT
// ==========================================

// Supabase connection
const SUPABASE_URL = "https://iwghecxsrhrqachnbmwv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_zPKXB86Kv21ug_9bPDnS6w_kWS_CE7C";

const sbClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

let currentMode = "login";
let currentUser = null;
let eventsCache = [];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const $ = (id) => document.getElementById(id);

const money = (value) =>
  "₹" + Number(value || 0).toFixed(2);

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => toast.classList.remove("show"), 2800);
}

function showModal(id) {
  $(id)?.classList.add("show");
}

function closeModal(id) {
  $(id)?.classList.remove("show");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function formatDate(value) {
  if (!value) return "Date to be announced";

  return new Date(
    value + (String(value).length === 10 ? "T00:00:00" : "")
  ).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

// ==========================================
// MODAL CONTROLS
// ==========================================

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    closeModal(button.dataset.close);
  });
});

document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
  backdrop.addEventListener("click", event => {
    if (event.target === backdrop) {
      backdrop.classList.remove("show");
    }
  });
});

// ==========================================
// LOGIN AND REGISTRATION
// ==========================================

function setAuthMode(mode) {
  currentMode = mode;

  const signup = mode === "signup";

  $("auth-title").textContent = signup
    ? "Create your account"
    : "Login to your account";

  $("auth-submit").textContent = signup
    ? "Create Account"
    : "Login";

  $("name-wrap").classList.toggle("hidden", !signup);
  $("phone-wrap").classList.toggle("hidden", !signup);

  $("login-tab").classList.toggle("active", !signup);
  $("signup-tab").classList.toggle("active", signup);

  $("auth-message").textContent = "";
}

$("login-tab").addEventListener("click", () => {
  setAuthMode("login");
});

$("signup-tab").addEventListener("click", () => {
  setAuthMode("signup");
});

$("open-auth").addEventListener("click", () => {
  setAuthMode("login");
  showModal("auth-modal");
});

// ==========================================
// CUSTOMER PROFILE
// ==========================================

async function ensureCustomerProfile(user, fullName = "", phone = "") {

  const { data: existing, error: findError } = await sbClient
    .from("customers")
    .select("customer_id,full_name,email,phone")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (findError) throw findError;

  if (existing) return existing;

  const { data: created, error: insertError } = await sbClient
    .from("customers")
    .insert({
      auth_user_id: user.id,
      full_name: fullName || user.email.split("@")[0],
      email: user.email,
      phone: phone || null
    })
    .select("customer_id,full_name,email,phone")
    .single();

  if (insertError) throw insertError;

  return created;
}

// ==========================================
// AUTH FORM SUBMISSION
// ==========================================

async function handleAuthSubmit(e) {
  e.preventDefault();

  const email = $("email").value.trim();
  const password = $("password").value;

  $("auth-submit").disabled = true;
  $("auth-message").textContent = "Please wait...";

  try {

    if (currentMode === "signup") {

      const fullName = $("full-name").value.trim();
      const phone = $("phone").value.trim();

      if (!fullName) {
        throw new Error("Please enter your full name.");
      }

      if (!email || !password) {
        throw new Error("Please enter your email and password.");
      }

      const { data, error } = await sbClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName
          }
        }
      });

      if (error) throw error;

      if (!data.session) {
        $("auth-message").textContent =
          "Account created. Please confirm your email before logging in.";

        return;
      }

      currentUser = data.user;

      await ensureCustomerProfile(
        currentUser,
        fullName,
        phone
      );

      closeModal("auth-modal");
      updateAccountArea();
      await loadBookings();

      showToast("Account created successfully!");

    } else {

      const { data, error } = await sbClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      currentUser = data.user;

      await ensureCustomerProfile(currentUser);

      closeModal("auth-modal");
      updateAccountArea();

      await loadBookings();

      showToast("Welcome back!");

    }

  } catch (error) {

    $("auth-message").textContent =
      error.message || "Something went wrong. Please try again.";

  } finally {

    $("auth-submit").disabled = false;

  }
}

$("auth-form").addEventListener("submit", handleAuthSubmit);

// ==========================================
// ACCOUNT AREA AND LOGOUT
// ==========================================

function updateAccountArea() {

  const area = $("account-area");

  if (!currentUser) {

    area.innerHTML = `
      <button class="btn btn-outline" id="open-auth">
        Login / Register
      </button>
    `;

    $("open-auth").addEventListener("click", () => {
      setAuthMode("login");
      showModal("auth-modal");
    });

  } else {

    const label = currentUser.email.split("@")[0];

    area.innerHTML = `
      <span class="muted" style="margin-right:10px">
        Hi, ${escapeHtml(label)}
      </span>
      <button class="btn btn-outline" id="logout">
        Logout
      </button>
    `;

    $("logout").addEventListener("click", async () => {

      const { error } = await sbClient.auth.signOut();

      if (error) {
        showToast(error.message);
        return;
      }

      currentUser = null;

      updateAccountArea();

      $("bookings-list").innerHTML = "";

      $("bookings-message").textContent =
        "Login to see your booking history.";

      showToast("Logged out successfully.");

    });

  }
}

// ==========================================
// LOAD UPCOMING EVENTS
// ==========================================

async function loadEvents() {

  $("events-message").textContent = "Loading events...";
  $("events-grid").innerHTML = "";

  const { data, error } = await sbClient
    .from("events")
    .select("event_id,event_name,venue,event_date,available_seats,ticket_price")
    .order("event_date", { ascending: true });

  if (error) {

    $("events-message").textContent =
      "Could not load events: " + error.message;

    return;
  }

  eventsCache = data || [];

  $("events-message").textContent = eventsCache.length
    ? `${eventsCache.length} events available`
    : "No events are available right now.";

  $("events-grid").innerHTML = eventsCache.map(ev => `

    <article class="event-card">

      <p class="eyebrow">FEATURED EXPERIENCE</p>

      <h3>${escapeHtml(ev.event_name)}</h3>

      <div class="event-meta">
        📍 ${escapeHtml(ev.venue || "Venue to be announced")}
        <br>
        📅 ${formatDate(ev.event_date)}
      </div>

      <div class="event-bottom">

        <div>
          <div class="price">
            ${money(ev.ticket_price)}
            <span class="seats">/ ticket</span>
          </div>

          <div class="seats">
            ${Number(ev.available_seats)} seats available
          </div>
        </div>

        <button
          class="btn btn-primary book-btn"
          data-id="${ev.event_id}"
          ${Number(ev.available_seats) <= 0 ? "disabled" : ""}
        >
          Book now
        </button>

      </div>

    </article>

  `).join("");

  document.querySelectorAll(".book-btn").forEach(button => {

    button.addEventListener("click", () => {
      openBooking(button.dataset.id);
    });

  });

}

// ==========================================
// TICKET BOOKING
// ==========================================

function openBooking(id) {

  if (!currentUser) {

    setAuthMode("login");
    showModal("auth-modal");

    $("auth-message").textContent =
      "Please login or create an account before booking.";

    return;
  }

  const ev = eventsCache.find(
    x => String(x.event_id) === String(id)
  );

  if (!ev) return;

  $("booking-event-id").value = ev.event_id;

  $("booking-event-name").textContent =
    ev.event_name;

  $("booking-event-detail").textContent =
    `${ev.venue || "Venue TBA"} · ${formatDate(ev.event_date)} · ${ev.available_seats} seats left`;

  $("ticket-count").max = Math.min(
    10,
    Number(ev.available_seats)
  );

  $("ticket-count").value = 1;

  $("booking-total").textContent =
    money(ev.ticket_price);

  $("booking-message").textContent = "";

  showModal("booking-modal");

}

// ==========================================
// UPDATE TICKET TOTAL
// ==========================================

function updateTotal() {

  const ev = eventsCache.find(
    x => String(x.event_id) === $("booking-event-id").value
  );

  if (ev) {

    $("booking-total").textContent = money(
      Number(ev.ticket_price) *
      Number($("ticket-count").value || 0)
    );

  }

}

$("ticket-count").addEventListener("input", updateTotal);

// ==========================================
// CONFIRM BOOKING
// ==========================================

async function submitBooking(e) {

  e.preventDefault();

  if (!currentUser) {

    $("booking-message").textContent =
      "Please login first.";

    return;
  }

  const eventId = Number($("booking-event-id").value);
  const tickets = Number($("ticket-count").value);

  if (
    !Number.isInteger(tickets) ||
    tickets < 1 ||
    tickets > 10
  ) {

    $("booking-message").textContent =
      "Choose between 1 and 10 tickets.";

    return;
  }

  const selectedEvent = eventsCache.find(
    x => Number(x.event_id) === eventId
  );

  if (!selectedEvent || tickets > Number(selectedEvent.available_seats)) {
    $("booking-message").textContent =
      "Not enough seats available.";

    return;
  }

  $("confirm-booking").disabled = true;

  $("booking-message").textContent =
    "Confirming your booking...";

  try {

    const { data, error } = await sbClient.rpc(
      "create_confirmticket_booking",
      {
        p_event_id: eventId,
        p_tickets: tickets
      }
    );

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    closeModal("booking-modal");

    showToast(
      `Booking confirmed! Booking ID: ${result.booking_id}`
    );

    await loadEvents();
    await loadBookings();

  } catch (error) {

    $("booking-message").textContent =
      error.message || "Booking failed. Please try again.";

  } finally {

    $("confirm-booking").disabled = false;

  }

}

$("booking-form").addEventListener("submit", submitBooking);

// ==========================================
// CUSTOMER BOOKING HISTORY
// ==========================================

async function loadBookings() {

  if (!currentUser) return;

  $("bookings-message").textContent =
    "Loading your bookings...";

  $("bookings-list").innerHTML = "";

  try {

    const profile = await ensureCustomerProfile(currentUser);

    const { data, error } = await sbClient
      .from("bookings")
      .select(`
        booking_id,
        tickets,
        booking_date,
        status,
        total_amount,
        events(event_name,venue,event_date)
      `)
      .eq("customer_id", profile.customer_id)
      .order("booking_date", { ascending: false });

    if (error) throw error;

    if (!data || !data.length) {

      $("bookings-message").textContent =
        "You haven't made any bookings yet. Explore events above!";

      return;
    }

    $("bookings-message").textContent =
      `${data.length} booking(s) found`;

    $("bookings-list").innerHTML = data.map(b => `

      <article class="booking-row">

        <div>

          <h3>
            ${escapeHtml(b.events?.event_name || "Event")}
          </h3>

          <p>
            Booking #${b.booking_id}
            · ${b.tickets} ticket(s)
            · ${formatDate(b.events?.event_date)}
            <br>
            Booked on ${new Date(b.booking_date).toLocaleString("en-IN")}
          </p>

        </div>

        <div style="text-align:right">

          <span class="status">
            ${escapeHtml(b.status)}
          </span>

          <p class="price" style="margin-top:9px">
            ${money(b.total_amount)}
          </p>

        </div>

      </article>

    `).join("");

  } catch (error) {

    $("bookings-message").textContent =
      "Could not load bookings: " + error.message;

  }

}

// ==========================================
// REFRESH BUTTONS
// ==========================================

$("refresh-events").addEventListener("click", loadEvents);

$("refresh-bookings").addEventListener("click", loadBookings);

// ==========================================
// INITIALIZE WEBSITE
// ==========================================

(async function init() {

  try {

    const {
      data: { session },
      error
    } = await sbClient.auth.getSession();

    if (error) throw error;

    currentUser = session?.user || null;

    updateAccountArea();

    if (currentUser) {

      try {

        await ensureCustomerProfile(currentUser);
        await loadBookings();

      } catch (e) {

        $("bookings-message").textContent =
          "Profile setup needs attention: " + e.message;

      }

    }

    await loadEvents();

  } catch (error) {

    console.error("ConfirmTicket initialization error:", error);

    $("events-message").textContent =
      "Website initialization failed: " + error.message;

  }

})();
