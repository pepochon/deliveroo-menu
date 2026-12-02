// Logique de partage de la note entre plusieurs personnes.
// Tous les calculs se font en centimes pour éviter les erreurs d'arrondi.

export const DRINKS_CATEGORY = "Drinks";

export const SPLIT_MODES = [
  {
    id: "equal",
    label: "Simple",
    description: "Le total est divisé à parts égales.",
  },
  {
    id: "drinks-shared",
    label: "Intermédiaire",
    description: "Chacun paie ses plats, les boissons sont partagées à parts égales.",
  },
  {
    id: "itemized",
    label: "Détaillé",
    description: "Chacun paie exactement ce qu'il a commandé.",
  },
];

const toCents = (euros) => Math.round(euros * 100);

function lineCents(item) {
  return toCents(item.price) * (item.quantity ?? 1);
}

export function isDrink(item) {
  return item.category === DRINKS_CATEGORY;
}

// Une ligne doit être attribuée à une personne, sauf les boissons en mode intermédiaire.
export function needsOwner(item, mode) {
  if (mode === "equal") return false;
  if (mode === "drinks-shared" && isDrink(item)) return false;
  return true;
}

// Répartit `total` centimes selon des poids, sans perdre ni créer de centime.
// Les centimes restants vont aux plus grands restes, puis aux premières personnes.
function distribute(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  const n = weights.length;
  const raw = weights.map((w) => (sum === 0 ? total / n : (total * w) / sum));
  const parts = raw.map(Math.floor);
  let rest = total - parts.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; rest > 0; k = (k + 1) % n, rest--) parts[order[k].i] += 1;
  return parts;
}

// Montants de la commande entière, calculés comme dans PaymentModal.
export function orderTotals(cart, taxRate) {
  const subtotal = cart.reduce((sum, item) => sum + lineCents(item), 0);
  const tax = Math.round(subtotal * taxRate);
  return { subtotal, tax, total: subtotal + tax };
}

/**
 * Calcule la part de chaque personne.
 * @param cart    lignes du panier ; en modes "drinks-shared"/"itemized", chaque ligne porte un `ownerId`
 * @param people  [{ id, name }]
 * @param mode    "equal" | "drinks-shared" | "itemized"
 * @param taxRate ex. 0.2
 * @returns [{ personId, name, subtotal, tax, total }] en euros ; la somme des totaux vaut le total de la commande
 */
export function computeSplit({ cart, people, mode, taxRate }) {
  if (people.length === 0) return [];
  const totals = orderTotals(cart, taxRate);

  if (mode === "equal") {
    // On divise directement le total TTC, pour que les parts soient égales au centime près.
    const ones = people.map(() => 1);
    const totalParts = distribute(totals.total, ones);
    const taxParts = distribute(totals.tax, ones);
    return people.map((person, i) => ({
      personId: person.id,
      name: person.name,
      subtotal: (totalParts[i] - taxParts[i]) / 100,
      tax: taxParts[i] / 100,
      total: totalParts[i] / 100,
    }));
  }

  // Modes Intermédiaire et Détaillé : ses propres lignes + une part égale des lignes partagées.
  const shared = cart
    .filter((item) => !needsOwner(item, mode))
    .reduce((sum, item) => sum + lineCents(item), 0);
  const sharedParts = distribute(shared, people.map(() => 1));
  const subtotals = people.map((person, i) => {
    const own = cart
      .filter((item) => needsOwner(item, mode) && item.ownerId === person.id)
      .reduce((sum, item) => sum + lineCents(item), 0);
    return own + sharedParts[i];
  });

  // Taxe au prorata de ce que chacun doit, pour retomber exactement sur la taxe totale.
  // La part des plats pas encore attribués n'est imputée à personne (aperçu en cours de saisie).
  const unassigned = totals.subtotal - subtotals.reduce((a, b) => a + b, 0);
  const taxes = distribute(totals.tax, [...subtotals, unassigned]).slice(0, people.length);

  return people.map((person, i) => ({
    personId: person.id,
    name: person.name,
    subtotal: subtotals[i] / 100,
    tax: taxes[i] / 100,
    total: (subtotals[i] + taxes[i]) / 100,
  }));
}
