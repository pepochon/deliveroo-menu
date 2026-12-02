import { useState, useEffect } from "react";
import { computeSplit, needsOwner, isDrink, SPLIT_MODES } from "../split";

const TAX_RATE = 0.2;
const MIN_PEOPLE = 2;
const MAX_PEOPLE = 10;

function generateOrderNumber() {
  return "DL-" + Math.floor(10000 + Math.random() * 90000);
}

export default function PaymentModal({ cart, onClose, onSuccess }) {
  const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
  const tax = subtotal * TAX_RATE;
  const total = subtotal + tax;

  const [step, setStep] = useState("summary");
  const [orderNumber] = useState(generateOrderNumber);
  const [orderTime] = useState(() => new Date());
  const [form, setForm] = useState({ name: "", number: "", expiry: "", cvv: "" });

  // Partage de la note
  const [isSplit, setIsSplit] = useState(false);
  const [names, setNames] = useState(["", ""]);
  const [splitMode, setSplitMode] = useState("equal");
  const [owners, setOwners] = useState({}); // index de ligne du panier -> id de la personne

  const people = names.map((name, i) => ({
    id: `p${i}`,
    name: name.trim() || `Personne ${i + 1}`,
  }));
  const peopleIds = new Set(people.map((p) => p.id));
  const splitCart = cart.map((item, i) => ({ ...item, ownerId: owners[i] }));
  const unassignedCount = splitCart.filter(
    (item) => needsOwner(item, splitMode) && !peopleIds.has(item.ownerId)
  ).length;
  const shares = computeSplit({ cart: splitCart, people, mode: splitMode, taxRate: TAX_RATE });
  const hasDrinks = cart.some(isDrink);

  function setPeopleCount(count) {
    const n = Math.min(MAX_PEOPLE, Math.max(MIN_PEOPLE, count));
    setNames((prev) => Array.from({ length: n }, (_, i) => prev[i] ?? ""));
  }

  useEffect(() => {
    if (step !== "processing") return;
    const timer = setTimeout(() => setStep("success"), 2000);
    return () => clearTimeout(timer);
  }, [step]);

  function handleOverlayClick() {
    if (step !== "processing") onClose();
  }

  function handleNumberChange(e) {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 16);
    const formatted = digits.replace(/(.{4})/g, "$1 ").trim();
    setForm((f) => ({ ...f, number: formatted }));
  }

  function handleExpiryChange(e) {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
    const formatted = raw.length > 2 ? raw.slice(0, 2) + "/" + raw.slice(2) : raw;
    setForm((f) => ({ ...f, expiry: formatted }));
  }

  const canPay =
    form.name.trim() &&
    form.number.replace(/\s/g, "").length === 16 &&
    form.expiry.length === 5 &&
    form.cvv.length >= 3;

  const formattedTime = orderTime.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>

        {step === "summary" && (
          <div className="modal-step">
            <h2 className="modal-title">Order Summary</h2>
            <ul className="modal-item-list">
              {cart.map((item, i) => (
                <li key={i} className="modal-item-row">
                  <span className="modal-item-emoji">{item.emoji}</span>
                  <span className="modal-item-name">{item.name}</span>
                  <span className="modal-item-qty">x{item.quantity}</span>
                  <span className="modal-item-price">€{(item.price * item.quantity).toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <div className="modal-totals">
              <div className="modal-totals-row">
                <span>Subtotal</span><span>€{subtotal.toFixed(2)}</span>
              </div>
              <div className="modal-totals-row">
                <span>Tax (20%)</span><span>€{tax.toFixed(2)}</span>
              </div>
              <div className="modal-totals-row modal-totals-total">
                <span>Total</span><span>€{total.toFixed(2)}</span>
              </div>
            </div>
            <div className="modal-actions">
              <button className="modal-btn-secondary" onClick={onClose}>Cancel</button>
              <button className="modal-btn-secondary" onClick={() => setStep("split")}>
                Partager la note
              </button>
              <button
                className="modal-btn-primary"
                onClick={() => { setIsSplit(false); setStep("card"); }}
              >
                Proceed to Payment
              </button>
            </div>
          </div>
        )}

        {step === "split" && (
          <div className="modal-step">
            <h2 className="modal-title">Partager la note</h2>

            <div className="split-section">
              <div className="split-section-header">
                <span className="split-section-title">Personnes</span>
                <div className="split-counter">
                  <button
                    className="split-counter-btn"
                    aria-label="Retirer une personne"
                    disabled={names.length <= MIN_PEOPLE}
                    onClick={() => setPeopleCount(names.length - 1)}
                  >
                    −
                  </button>
                  <span className="split-counter-value">{names.length}</span>
                  <button
                    className="split-counter-btn"
                    aria-label="Ajouter une personne"
                    disabled={names.length >= MAX_PEOPLE}
                    onClick={() => setPeopleCount(names.length + 1)}
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="split-people">
                {names.map((name, i) => (
                  <input
                    key={i}
                    className="card-input"
                    type="text"
                    placeholder={`Personne ${i + 1}`}
                    aria-label={`Prénom de la personne ${i + 1}`}
                    value={name}
                    onChange={(e) =>
                      setNames((prev) => prev.map((n, j) => (j === i ? e.target.value : n)))
                    }
                  />
                ))}
              </div>
            </div>

            <div className="split-section">
              <span className="split-section-title">Mode de partage</span>
              <div className="split-modes" role="radiogroup" aria-label="Mode de partage">
                {SPLIT_MODES.map((m) => (
                  <button
                    key={m.id}
                    role="radio"
                    aria-checked={splitMode === m.id}
                    className={`split-mode ${splitMode === m.id ? "active" : ""}`}
                    onClick={() => setSplitMode(m.id)}
                  >
                    <span className="split-mode-label">{m.label}</span>
                    <span className="split-mode-desc">{m.description}</span>
                  </button>
                ))}
              </div>
              {splitMode === "drinks-shared" && !hasDrinks && (
                <p className="split-note">
                  Aucune boisson dans cette commande : chacun paie ses plats.
                </p>
              )}
            </div>

            {splitMode !== "equal" && (
              <div className="split-section">
                <span className="split-section-title">Qui a commandé quoi ?</span>
                <ul className="modal-item-list">
                  {splitCart.map((item, i) => (
                    <li key={i} className="modal-item-row">
                      <span className="modal-item-emoji">{item.emoji}</span>
                      <span className="modal-item-name">{item.name}</span>
                      {needsOwner(item, splitMode) ? (
                        <select
                          className="split-owner"
                          aria-label={`Pour qui : ${item.name}`}
                          value={peopleIds.has(item.ownerId) ? item.ownerId : ""}
                          onChange={(e) => setOwners((o) => ({ ...o, [i]: e.target.value }))}
                        >
                          <option value="" disabled>Pour…</option>
                          {people.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="split-shared">Partagé</span>
                      )}
                      <span className="modal-item-price">€{(item.price * item.quantity).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="split-section">
              <span className="split-section-title">Part de chacun (taxe incluse)</span>
              <ul className="split-shares">
                {shares.map((s) => (
                  <li key={s.personId} className="split-share-row">
                    <span>{s.name}</span>
                    <span>€{s.total.toFixed(2)}</span>
                  </li>
                ))}
                <li className="split-share-row split-share-total">
                  <span>Total</span>
                  <span>€{total.toFixed(2)}</span>
                </li>
              </ul>
              {unassignedCount > 0 && (
                <p className="split-note split-note--warning">
                  {unassignedCount === 1
                    ? "1 plat n'est attribué à personne."
                    : `${unassignedCount} plats ne sont attribués à personne.`}
                </p>
              )}
            </div>

            <div className="modal-actions">
              <button className="modal-btn-secondary" onClick={() => setStep("summary")}>Back</button>
              <button
                className="modal-btn-primary"
                disabled={unassignedCount > 0}
                onClick={() => { setIsSplit(true); setStep("card"); }}
              >
                Continuer vers le paiement
              </button>
            </div>
          </div>
        )}

        {step === "card" && (
          <div className="modal-step">
            <h2 className="modal-title">Payment Details</h2>
            <div className="card-form">
              <label className="card-label">
                Name on card
                <input
                  className="card-input"
                  type="text"
                  placeholder="Jane Smith"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </label>
              <label className="card-label">
                Card number
                <input
                  className="card-input"
                  type="text"
                  inputMode="numeric"
                  placeholder="1234 5678 9012 3456"
                  value={form.number}
                  onChange={handleNumberChange}
                />
              </label>
              <div className="card-row">
                <label className="card-label">
                  Expiry
                  <input
                    className="card-input"
                    type="text"
                    inputMode="numeric"
                    placeholder="MM/YY"
                    value={form.expiry}
                    onChange={handleExpiryChange}
                  />
                </label>
                <label className="card-label">
                  CVV
                  <input
                    className="card-input"
                    type="text"
                    inputMode="numeric"
                    placeholder="123"
                    maxLength={4}
                    value={form.cvv}
                    onChange={(e) => setForm((f) => ({ ...f, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                  />
                </label>
              </div>
            </div>
            <div className="modal-actions">
              <button
                className="modal-btn-secondary"
                onClick={() => setStep(isSplit ? "split" : "summary")}
              >
                Back
              </button>
              <button
                className="modal-btn-primary"
                disabled={!canPay}
                onClick={() => setStep("processing")}
              >
                Pay €{total.toFixed(2)}
              </button>
            </div>
          </div>
        )}

        {step === "processing" && (
          <div className="modal-step modal-step-centered">
            <div className="spinner" />
            <p className="processing-title">Processing your payment…</p>
            <p className="processing-subtitle">Please do not close this window.</p>
          </div>
        )}

        {step === "success" && (
          <div className="modal-step modal-step-centered">
            <div className="success-icon">✓</div>
            <h2 className="success-title">Payment Successful!</h2>
            <p className="success-meta">Order {orderNumber} · {formattedTime}</p>
            <ul className="modal-item-list modal-item-list--receipt">
              {cart.map((item, i) => (
                <li key={i} className="modal-item-row">
                  <span className="modal-item-emoji">{item.emoji}</span>
                  <span className="modal-item-name">{item.name}</span>
                  <span className="modal-item-qty">x{item.quantity}</span>
                  <span className="modal-item-price">€{(item.price * item.quantity).toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <div className="modal-totals">
              <div className="modal-totals-row modal-totals-total">
                <span>Total paid</span><span>€{total.toFixed(2)}</span>
              </div>
            </div>
            {isSplit && (
              <div className="split-receipt">
                <span className="split-section-title">Qui doit combien</span>
                <p className="split-note">
                  {form.name.trim() || "La personne qui a payé"} a réglé la note.
                  Chacun lui rembourse sa part :
                </p>
                <ul className="split-shares">
                  {shares.map((s) => (
                    <li key={s.personId} className="split-share-row">
                      <span>{s.name}</span>
                      <span>€{s.total.toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <button className="modal-btn-primary modal-btn-full" onClick={onSuccess}>
              Start New Order
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
