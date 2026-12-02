import { describe, it, expect } from "vitest";
import { computeSplit, orderTotals, needsOwner } from "./split";

const TAX = 0.2;
const people = [
  { id: "p1", name: "Alice" },
  { id: "p2", name: "Bob" },
  { id: "p3", name: "Chloé" },
];

const sumTotals = (parts) => Math.round(parts.reduce((s, p) => s + p.total * 100, 0));

describe("computeSplit — mode Simple", () => {
  it("divise à parts égales et les centimes tombent juste", () => {
    // 10,00 € HT -> 12,00 € TTC ; 1 200 centimes / 3 = 400
    const cart = [{ price: 10, quantity: 1, category: "Mains" }];
    const parts = computeSplit({ cart, people, mode: "equal", taxRate: TAX });
    expect(parts.map((p) => p.total)).toEqual([4, 4, 4]);
  });

  it("répartit les centimes restants quand le total n'est pas divisible", () => {
    // 6,50 € HT -> 7,80 € TTC = 780 centimes, ne se divise pas par 7
    const many = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
    const cart = [{ price: 6.5, quantity: 1, category: "Starters" }];
    const parts = computeSplit({ cart, people: many, mode: "equal", taxRate: TAX });
    const cents = parts.map((p) => Math.round(p.total * 100));
    expect(Math.max(...cents) - Math.min(...cents)).toBeLessThanOrEqual(1);
    expect(sumTotals(parts)).toBe(orderTotals(cart, TAX).total);
  });
});

describe("computeSplit — mode Détaillé", () => {
  const cart = [
    { price: 14, quantity: 1, category: "Mains", ownerId: "p1" },
    { price: 18.5, quantity: 1, category: "Mains", ownerId: "p2" },
    { price: 7, quantity: 1, category: "Desserts", ownerId: "p2" },
  ];

  it("chacun paie ses plats plus 20 % de taxe", () => {
    const parts = computeSplit({ cart, people, mode: "itemized", taxRate: TAX });
    expect(parts[0]).toMatchObject({ subtotal: 14, tax: 2.8, total: 16.8 });
    expect(parts[1]).toMatchObject({ subtotal: 25.5, tax: 5.1, total: 30.6 });
  });

  it("une personne qui n'a rien commandé paie 0 €", () => {
    const parts = computeSplit({ cart, people, mode: "itemized", taxRate: TAX });
    expect(parts[2].total).toBe(0);
  });

  it("tant qu'aucun plat n'est attribué, personne ne doit rien", () => {
    const unassigned = cart.map((item) => ({ ...item, ownerId: undefined }));
    const parts = computeSplit({ cart: unassigned, people, mode: "itemized", taxRate: TAX });
    expect(parts.map((p) => p.total)).toEqual([0, 0, 0]);
  });

  it("la somme des parts vaut le total de la commande", () => {
    const parts = computeSplit({ cart, people, mode: "itemized", taxRate: TAX });
    expect(sumTotals(parts)).toBe(orderTotals(cart, TAX).total);
  });
});

describe("computeSplit — mode Intermédiaire", () => {
  const cart = [
    { price: 14, quantity: 1, category: "Mains", ownerId: "p1" },
    { price: 16, quantity: 1, category: "Mains", ownerId: "p2" },
    { price: 24, quantity: 1, category: "Drinks" }, // bouteille partagée
    { price: 3, quantity: 2, category: "Drinks" }, // 2 cafés
  ];

  it("partage les boissons à parts égales et garde les plats individuels", () => {
    const parts = computeSplit({ cart, people, mode: "drinks-shared", taxRate: TAX });
    // boissons : 30 € / 3 = 10 € chacun
    expect(parts.map((p) => p.subtotal)).toEqual([24, 26, 10]);
    expect(sumTotals(parts)).toBe(orderTotals(cart, TAX).total);
  });

  it("sans boisson, donne le même résultat que le mode Détaillé", () => {
    const food = cart.filter((i) => i.category !== "Drinks");
    const a = computeSplit({ cart: food, people, mode: "drinks-shared", taxRate: TAX });
    const b = computeSplit({ cart: food, people, mode: "itemized", taxRate: TAX });
    expect(a).toEqual(b);
  });

  it("les boissons n'ont pas besoin d'être attribuées", () => {
    expect(needsOwner({ category: "Drinks" }, "drinks-shared")).toBe(false);
    expect(needsOwner({ category: "Drinks" }, "itemized")).toBe(true);
    expect(needsOwner({ category: "Mains" }, "equal")).toBe(false);
  });
});
