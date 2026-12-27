import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeInventoryDiff,
  convertQuantity,
  normalizeIngredientName,
} from "../lib/inventoryDiff.ts";

describe("normalizeIngredientName", () => {
  it("lowercases, trims, collapses whitespace, and strips simple punctuation", () => {
    assert.equal(normalizeIngredientName("  Cherry,   Tomatoes! "), "cherry tomato");
    assert.equal(normalizeIngredientName("Baby Spinach"), "baby spinach");
  });

  it("handles singular and plural forms consistently", () => {
    assert.equal(normalizeIngredientName("Tomatoes"), normalizeIngredientName("tomato"));
    assert.equal(normalizeIngredientName("onions"), normalizeIngredientName("Onion"));
    assert.equal(normalizeIngredientName("cloves"), normalizeIngredientName("clove"));
    assert.equal(normalizeIngredientName("strawberries"), normalizeIngredientName("strawberry"));
  });
});

describe("convertQuantity", () => {
  it("converts metric mass units (g <-> kg)", () => {
    assert.equal(convertQuantity(1, "kg", "g"), 1000);
    assert.equal(convertQuantity(500, "g", "kg"), 0.5);
  });

  it("converts metric volume and kitchen spoon units (ml <-> l, tsp <-> tbsp)", () => {
    assert.equal(convertQuantity(1.5, "l", "ml"), 1500);
    assert.equal(convertQuantity(2, "tbsp", "tsp"), 6);
    assert.equal(convertQuantity(3, "tsp", "tbsp"), 1);
  });

  it("returns null for incompatible measurement families", () => {
    assert.equal(convertQuantity(200, "g", "ml"), null);
    assert.equal(convertQuantity(2, "pcs", "g"), null);
  });
});

describe("computeInventoryDiff", () => {
  it("matches singular/plural names and marks sufficient stock as satisfied", () => {
    const result = computeInventoryDiff(
      [
        { name: "Tomatoes", quantity: 3, unit: "pcs" },
        { name: "Garlic", quantity: 2, unit: "clove" },
      ],
      [
        { name: "tomato", quantity: 4, unit: "pcs" },
        { name: "garlic", quantity: 5, unit: "cloves" },
      ]
    );

    assert.equal(result.missing.length, 0);
    assert.equal(result.warnings.length, 0);
    assert.deepEqual(result.satisfied, ["Tomatoes", "Garlic"]);
  });

  it("computes quantity deficits after metric conversion", () => {
    const result = computeInventoryDiff(
      [
        { name: "Flour", quantity: 1.5, unit: "kg" },
        { name: "Olive Oil", quantity: 4, unit: "tbsp" },
      ],
      [
        { name: "flour", quantity: 500, unit: "g" },
        { name: "olive oil", quantity: 3, unit: "tsp" },
      ]
    );

    assert.equal(result.warnings.length, 0);
    assert.equal(result.missing.length, 2);

    const flour = result.missing.find((m) => m.normalizedName === "flour");
    assert.ok(flour);
    assert.equal(flour.reason, "deficit");
    assert.equal(flour.quantity, 1);
    assert.equal(flour.unit, "kg");

    const oil = result.missing.find((m) => m.normalizedName === "olive oil");
    assert.ok(oil);
    assert.equal(oil.reason, "deficit");
    assert.equal(oil.quantity, 3);
    assert.equal(oil.unit, "tbsp");
  });

  it("flags incompatible units cleanly with a warning instead of throwing", () => {
    const result = computeInventoryDiff(
      [{ name: "Chicken Breast", quantity: 400, unit: "g" }],
      [{ name: "chicken breast", quantity: 2, unit: "pcs" }]
    );

    assert.equal(result.missing.length, 1);
    assert.equal(result.missing[0].reason, "incompatible_unit");
    assert.equal(result.missing[0].quantity, 400);
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0].message, /Unit mismatch/i);
  });

  it("identifies completely missing items", () => {
    const result = computeInventoryDiff(
      [{ name: "Cannellini Beans", quantity: 400, unit: "g" }],
      [{ name: "Baby Spinach", quantity: 150, unit: "g" }]
    );

    assert.equal(result.missing.length, 1);
    assert.equal(result.missing[0].reason, "missing");
    assert.equal(result.missing[0].quantity, 400);
  });
});
