import mongoose from "mongoose";

/* =========================================================
   BUNDLE PRODUCT
========================================================= */

const bundleProductSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      trim: true,
    },

    sku: {
      type: String,
      default: null,
      trim: true,
    },

    title: {
      type: String,
      default: null,
      trim: true,
    },

    image: {
      type: String,
      default: null,
      trim: true,
    },

    size: {
      type: String,
      default: null,
      trim: true,
    },

    quantity: {
      type: Number,
      min: 1,
      default: 1,
    },
  },
  {
    _id: false,
  }
);

/* =========================================================
   BUNDLE
========================================================= */

const bundleSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      default: null,
      trim: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    mainImage: {
      type: String,
      default: null,
      trim: true,
    },
  },
  {
    _id: false,
  }
);

/* =========================================================
   CART ITEM
========================================================= */

const cartItemSchema = new mongoose.Schema(
  {
    /* =======================================================
       OWNER
    ======================================================= */

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    guestId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },

    /* =======================================================
       TYPE
    ======================================================= */

    type: {
      type: String,
      enum: ["product", "bundle"],
      required: true,
      index: true,
    },

    /* =======================================================
       NORMAL PRODUCT
    ======================================================= */

    publicId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },

    sku: {
      type: String,
      default: null,
      trim: true,
    },

    title: {
      type: String,
      default: null,
      trim: true,
    },

    mainImage: {
      type: String,
      default: null,
      trim: true,
    },

    size: {
      type: String,
      default: null,
      trim: true,
    },

    /* =======================================================
       BUNDLE

       IMPORTANT:
       default: undefined prevents Mongoose from
       creating bundle: {} for normal products.
    ======================================================= */

    isCustomBundle: {
      type: Boolean,
      default: false,
    },

    bundle: {
      type: bundleSchema,
      default: undefined,
    },

    bundleProducts: {
      type: [bundleProductSchema],
      default: undefined,
    },

    /* =======================================================
       QUANTITY
    ======================================================= */

    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

/* =========================================================
   VALIDATION
========================================================= */

cartItemSchema.pre("validate", function () {
  const hasUser = Boolean(this.user);
  const hasGuest = Boolean(
    this.guestId &&
      String(this.guestId).trim()
  );

  if (!hasUser && !hasGuest) {
    throw new Error("Cart item requires user or guestId");
  }

  if (hasUser && hasGuest) {
    throw new Error("Cart item cannot have both user and guestId");
  }

  /* =======================================================
     NORMAL PRODUCT
  ======================================================= */

  if (this.type === "product") {
    if (!this.publicId) {
      throw new Error("Product publicId is required");
    }

    if (!this.size) {
      throw new Error("Product size is required");
    }

    /*
     * Remove every bundle field.
     */
    this.isCustomBundle = false;

    this.bundle = undefined;

    this.bundleProducts = undefined;

    return;
  }

  /* =======================================================
     BUNDLE
  ======================================================= */

  if (this.type === "bundle") {
    if (!this.bundle) {
      throw new Error("Bundle data is required");
    }

    if (!this.bundle.title) {
      throw new Error("Bundle title is required");
    }

    if (
      this.bundle.price === undefined ||
      this.bundle.price === null
    ) {
      throw new Error("Bundle price is required");
    }

    if (
      !Array.isArray(
        this.bundleProducts
      ) ||
      this.bundleProducts.length === 0
    ) {
      throw new Error("Bundle products are required");
    }

    /*
     * Custom bundle:
     * bundle.publicId = null
     */
    if (this.isCustomBundle) {
      this.bundle.publicId = null;
    }

    /*
     * Prebuilt bundle:
     * bundle.publicId required.
     */
    if (
      !this.isCustomBundle &&
      !this.bundle.publicId
    ) {
      throw new Error("Prebuilt bundle publicId is required");
    }

    /*
     * Remove normal product fields.
     */
    this.publicId = undefined;
    this.sku = undefined;
    this.title = undefined;
    this.mainImage = undefined;
    this.size = undefined;

    return;
  }

  throw new Error("Invalid cart item type");
});

/* =========================================================
   UNIQUE INDEXES: one line per product+size, one line per prebuilt bundle

   MongoDB only allows $exists:true, $type, $eq and ranges inside a partial
   index filter ("$ne: null" is refused, which used to stop every one of these
   indexes from being built). $type does the "is set" check.
   Custom bundles are not unique: the same two products can be bundled twice.
========================================================= */

const isObjectId = { $type: "objectId" };
const isString = { $type: "string" };

cartItemSchema.index(
  { user: 1, publicId: 1, size: 1 },
  {
    unique: true,
    partialFilterExpression: {
      user: isObjectId,
      type: "product",
      publicId: isString,
    },
  }
);

cartItemSchema.index(
  { guestId: 1, publicId: 1, size: 1 },
  {
    unique: true,
    partialFilterExpression: {
      guestId: isString,
      type: "product",
      publicId: isString,
    },
  }
);

cartItemSchema.index(
  { user: 1, "bundle.publicId": 1 },
  {
    unique: true,
    partialFilterExpression: {
      user: isObjectId,
      type: "bundle",
      isCustomBundle: false,
      "bundle.publicId": isString,
    },
  }
);

cartItemSchema.index(
  { guestId: 1, "bundle.publicId": 1 },
  {
    unique: true,
    partialFilterExpression: {
      guestId: isString,
      type: "bundle",
      isCustomBundle: false,
      "bundle.publicId": isString,
    },
  }
);

/* =========================================================
   GUEST CART EXPIRY
   A guest id costs nothing to make, so abandoned guest carts would pile up
   forever. MongoDB deletes a guest line 30 days after its last change (adding,
   changing quantity). Logged-in users' carts are never touched.
========================================================= */

export const GUEST_CART_TTL_SECONDS = 30 * 24 * 60 * 60;

cartItemSchema.index(
  { updatedAt: 1 },
  {
    expireAfterSeconds: GUEST_CART_TTL_SECONDS,
    partialFilterExpression: { guestId: isString },
  }
);

/* =========================================================
   QUERY INDEXES
========================================================= */

cartItemSchema.index({
  user: 1,
  updatedAt: -1,
});

cartItemSchema.index({
  guestId: 1,
  updatedAt: -1,
});



cartItemSchema.index({
  "bundle.publicId": 1,
});

/* =========================================================
   CART SIZE LIMIT
   A guest id can be invented by anyone, so a cart must not grow without limit.
========================================================= */

export const MAX_CART_LINES = 50;

cartItemSchema.pre("save", async function () {
  if (!this.isNew) return;

  const owner = this.user ? { user: this.user } : { guestId: this.guestId };
  const lines = await this.constructor.countDocuments(owner);

  if (lines >= MAX_CART_LINES) {
    throw new Error(`Your bag can hold at most ${MAX_CART_LINES} items`);
  }

});

/* =========================================================
   EXPORT
========================================================= */

export const CartItem =
  mongoose.models.CartItem ||
  mongoose.model(
    "Cart",
    cartItemSchema
  );