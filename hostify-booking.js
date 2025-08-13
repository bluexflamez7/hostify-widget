// hostify-booking.js
(() => {
  const HOSTIFY_API_KEY = "GWYPdTIdsaSDaAtGU0T6PzpCidALyLAO";
  const PAYPAL_CLIENT_ID = "Afy24-B1-RdBvMDKcbFF2xDtASYkLD5nFKG4U6fCsxnCzeUNvsJY4VRTgSBbcGvjmuz-bhcfAgkABFdG";

  // Load Flatpickr CSS dynamically if not loaded
  if (!document.querySelector('link[href*="flatpickr.min.css"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://cdn.jsdelivr.net/npm/flatpickr/dist/flatpickr.min.css";
    document.head.appendChild(link);
  }

  // Load Poppins font dynamically if not loaded
  if (!document.querySelector('link[href*="Poppins"]')) {
    const fontLink = document.createElement("link");
    fontLink.rel = "stylesheet";
    fontLink.href = "https://fonts.googleapis.com/css2?family=Poppins&display=swap";
    document.head.appendChild(fontLink);
  }

  // Load Flatpickr script dynamically
  function loadFlatpickr(callback) {
    if (window.flatpickr) {
      callback();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/flatpickr";
    script.onload = callback;
    document.body.appendChild(script);
  }

  // Main widget initialization
  function initWidget() {
    const container = document.getElementById("hostify-booking");
    if (!container) return console.error("Hostify Booking container not found");

    const propertyId = container.getAttribute("data-property-id");
    if (!propertyId) return console.error("data-property-id attribute missing");

    // Basic styles
    const style = document.createElement("style");
    style.textContent = `
      #hostify-booking * {
        font-family: 'Poppins', sans-serif !important;
        box-sizing: border-box;
      }
      #hostify-booking {
        max-width: 400px;
        border: 1px solid #ddd;
        padding: 20px;
        border-radius: 8px;
        background: #fff;
        color: #333;
      }
      #hostify-booking label {
        display: block;
        margin: 12px 0 4px;
        font-weight: 600;
      }
      #hostify-booking input[type="text"],
      #hostify-booking input[type="email"],
      #hostify-booking input[type="tel"] {
        width: 100%;
        padding: 8px 10px;
        border: 1px solid #ccc;
        border-radius: 4px;
        font-size: 14px;
      }
      #hostify-booking button {
        margin-top: 16px;
        background: #00bfa6;
        border: none;
        color: white;
        padding: 12px;
        font-size: 16px;
        border-radius: 6px;
        cursor: pointer;
        width: 100%;
        font-weight: 700;
        transition: background 0.3s ease;
      }
      #hostify-booking button:disabled {
        background: #a1ded9;
        cursor: not-allowed;
      }
      #hostify-booking #price-display {
        margin-top: 12px;
        font-weight: 600;
        font-size: 16px;
        color: #007a6b;
      }
      #hostify-booking .fp-calendar {
        font-family: 'Poppins', sans-serif !important;
      }
      #hostify-booking .flatpickr-wrapper {
        width: 100%;
      }
    `;
    document.head.appendChild(style);

    // Create form HTML
    container.innerHTML = `
      <label for="checkin">Check-in</label>
      <input type="text" id="checkin" placeholder="Select check-in date" readonly>
      
      <label for="checkout">Check-out</label>
      <input type="text" id="checkout" placeholder="Select check-out date" readonly>

      <div id="price-display">Select dates to see price</div>

      <label for="guest-name">Name</label>
      <input type="text" id="guest-name" placeholder="Full name">

      <label for="guest-email">Email</label>
      <input type="email" id="guest-email" placeholder="Email address">

      <label for="guest-phone">Phone</label>
      <input type="tel" id="guest-phone" placeholder="Phone number">

      <button id="book-now" disabled>Pay Now</button>
    `;

    // Fetch availability & pricing from Hostify
    fetch(`https://api.hostify.com/v1/properties/${propertyId}/availability`, {
      headers: {
        Authorization: `Bearer ${HOSTIFY_API_KEY}`
      }
    })
      .then(res => {
        if (!res.ok) throw new Error("Failed to load availability");
        return res.json();
      })
      .then(data => {
        const unavailableDates = data.data
          .filter(d => !d.available)
          .map(d => d.date);
        const pricingData = data.data;

        // Initialize Flatpickr for check-in and check-out
        const checkinInput = container.querySelector("#checkin");
        const checkoutInput = container.querySelector("#checkout");
        let checkinDate = null;
        let checkoutDate = null;

        flatpickr(checkinInput, {
          dateFormat: "Y-m-d",
          minDate: "today",
          disable: unavailableDates,
          onChange: function(selectedDates) {
            checkinDate = selectedDates[0];
            if (checkinDate) {
              checkoutPicker.set("minDate", checkinDate.fp_incr(1));
              if (checkoutDate && checkoutDate <= checkinDate) {
                checkoutInput.value = "";
                checkoutDate = null;
                updatePrice();
                toggleBookButton();
              }
            }
          }
        });

        const checkoutPicker = flatpickr(checkoutInput, {
          dateFormat: "Y-m-d",
          minDate: "today",
          disable: unavailableDates,
          onChange: function(selectedDates) {
            checkoutDate = selectedDates[0];
            updatePrice();
            toggleBookButton();
          }
        });

        // Calculate price based on selected dates
        function updatePrice() {
          if (!checkinDate || !checkoutDate) {
            container.querySelector("#price-display").textContent = "Select dates to see price";
            return;
          }
          if (checkoutDate <= checkinDate) {
            container.querySelector("#price-display").textContent = "Check-out must be after check-in";
            return;
          }

          let total = 0;
          let currentDate = new Date(checkinDate);
          while (currentDate < checkoutDate) {
            const dateStr = currentDate.toISOString().split("T")[0];
            const dayInfo = pricingData.find(d => d.date === dateStr);
            if (!dayInfo || !dayInfo.available) {
              container.querySelector("#price-display").textContent = "Selected dates include unavailable days";
              return;
            }
            total += parseFloat(dayInfo.price || 0);
            currentDate.setDate(currentDate.getDate() + 1);
          }

          container.querySelector("#price-display").textContent = `Total: $${total.toFixed(2)}`;
          return total;
        }

        // Enable book button only if all info filled and price valid
        function toggleBookButton() {
          const name = container.querySelector("#guest-name").value.trim();
          const email = container.querySelector("#guest-email").value.trim();
          const phone = container.querySelector("#guest-phone").value.trim();
          const priceText = container.querySelector("#price-display").textContent;
          const priceValid = priceText.startsWith("Total:");

          const canBook = checkinDate && checkoutDate && name && email && phone && priceValid;
          container.querySelector("#book-now").disabled = !canBook;
        }

        // Add input listeners for guest info
        ["guest-name", "guest-email", "guest-phone"].forEach(id => {
          container.querySelector("#" + id).addEventListener("input", toggleBookButton);
        });

        // Book Now button click handler
        container.querySelector("#book-now").addEventListener("click", () => {
          const totalPrice = updatePrice();
          if (!totalPrice) {
            alert("Please select valid dates.");
            return;
          }

          // Disable button to prevent double click
          const btn = container.querySelector("#book-now");
          btn.disabled = true;
          btn.textContent = "Processing...";

          // Create PayPal order
          createPayPalOrder(totalPrice).then(orderId => {
            // Start PayPal checkout flow
            window.paypal.Buttons({
              createOrder: (data, actions) => orderId,
              onApprove: (data, actions) => {
                return actions.order.capture().then(details => {
                  // Payment successful, create booking in Hostify
                  createHostifyBooking(details, checkinDate, checkoutDate, totalPrice, container)
                    .then(() => {
                      alert("Booking confirmed! Thank you.");
                      btn.textContent = "Paid!";
                    })
                    .catch(err => {
                      alert("Booking failed: " + err.message);
                      btn.textContent = "Pay Now";
                      btn.disabled = false;
                    });
                });
              },
              onCancel: () => {
                alert("Payment cancelled.");
                btn.textContent = "Pay Now";
                btn.disabled = false;
              },
              onError: err => {
                alert("Payment error: " + err);
                btn.textContent = "Pay Now";
                btn.disabled = false;
              }
            }).render("#hostify-booking");
          }).catch(err => {
            alert("Failed to create PayPal order: " + err.message);
            btn.textContent = "Pay Now";
            btn.disabled = false;
          });
        });

        // Create PayPal order by calling PayPal API (simplified for demo)
        async function createPayPalOrder(amount) {
          // Normally you need a server to create an order securely,
          // but for this demo, we'll use PayPal's client-side SDK with intent 'capture'

          // Load PayPal script
          await new Promise(resolve => {
            if (window.paypal) return resolve();
            const s = document.createElement("script");
            s.src = `https://www.paypal.com/sdk/js?client-id=${PAYPAL_CLIENT_ID}&currency=USD`;
            s.onload = resolve;
            document.body.appendChild(s);
          });

          // Return a dummy order ID (PayPal Buttons will create the order client-side)
          return null;
        }

        // Create booking in Hostify after successful payment
        async function createHostifyBooking(paymentDetails, checkinDate, checkoutDate, totalPrice, container) {
          // Prepare booking data
          const name = container.querySelector("#guest-name").value.trim();
          const email = container.querySelector("#guest-email").value.trim();
          const phone = container.querySelector("#guest-phone").value.trim();

          const bookingData = {
            property_id: propertyId,
            guest_name: name,
            guest_email: email,
            guest_phone: phone,
            check_in: checkinDate.toISOString().split("T")[0],
            check_out: checkoutDate.toISOString().split("T")[0],
            total_price: totalPrice,
            payment_status: "paid",
            payment_details: paymentDetails
          };

          const response = await fetch("https://api.hostify.com/v1/bookings", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${HOSTIFY_API_KEY}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify(bookingData)
          });

          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || "Hostify booking creation failed");
          }

          return await response.json();
        }

      })
      .catch(err => {
        container.innerHTML = `<p style="color:red;">Error loading availability: ${err.message}</p>`;
        console.error(err);
      });
  }

  loadFlatpickr(initWidget);
})();
