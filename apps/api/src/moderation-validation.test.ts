import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPropertySchema } from "./validation/moderation.js";

describe("createPropertySchema", () => {
  it("accepts a local image path listing", () => {
    const parsed = createPropertySchema.parse({
      title: "Canal loft studio",
      description: "A bright one-bed loft near the canal with fibre broadband and a quiet courtyard.",
      addressLine1: "10 Wharf Road",
      city: "London",
      postcode: "N1 7GS",
      neighbourhood: "Islington",
      pricingUnit: "EVENT",
      pricePence: 75000,
      categorySlug: "flats",
      images: [
        {
          url: "/images/properties/hackney-canal.jpg",
          alt: "Canal loft living space",
        },
      ],
      submitForApproval: true,
    });

    assert.equal(parsed.pricingUnit, "EVENT");
    assert.equal(parsed.images[0]?.url.startsWith("/images/"), true);
    assert.equal(parsed.bedrooms, 1);
  });

  it("rejects unsupported image paths", () => {
    assert.throws(() =>
      createPropertySchema.parse({
        title: "Bad photo home",
        description: "This listing intentionally uses an unsupported image path for validation.",
        addressLine1: "1 Test Street",
        city: "London",
        postcode: "E1 1AA",
        neighbourhood: "Whitechapel",
        pricingUnit: "MONTHLY",
        pricePence: 100000,
        images: [{ url: "ftp://example.com/a.jpg", alt: "Bad" }],
      }),
    );
  });
});
