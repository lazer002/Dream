// src/store/recentlyViewedSlice.js

import { createSlice } from "@reduxjs/toolkit";

const STORAGE_KEY = "recently_viewed_items";
const MAX_ITEMS = 8;

const getInitialItems = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) return [];

    const parsed = JSON.parse(stored);

    if (!Array.isArray(parsed)) return [];

    // Drop old/invalid entries (e.g. saved by an older version) and
    // duplicates, and keep the list capped.
    const seen = new Set();

    return parsed
      .filter((item) => {
        if (!item || typeof item !== "object") return false;

        const id = item.publicId || item._id;

        if (!id || typeof item.publicId !== "string") return false;

        const key = String(id);

        if (seen.has(key)) return false;

        seen.add(key);
        return true;
      })
      .map((item) => ({
        ...item,
        images: Array.isArray(item.images) ? item.images : [],
        mainImages: Array.isArray(item.mainImages)
          ? item.mainImages
          : [],
      }))
      .slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
};

const saveItems = (items) => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(items)
    );
  } catch (error) {
    console.error(
      "FAILED TO SAVE RECENTLY VIEWED:",
      error
    );
  }
};

const recentlyViewedSlice = createSlice({
  name: "recentlyViewed",

  initialState: {
    items: getInitialItems(),
  },

  reducers: {
    addRecentlyViewed: (state, action) => {
      const item = action.payload;

      // Items without a publicId can't be opened again (routes use publicId).
      if (!item?.publicId) {
        return;
      }

      const id = String(item.publicId);

      const filtered = state.items.filter(
        (existing) =>
          String(
            existing.publicId ||
              existing._id
          ) !== id
      );

      state.items = [
        item,
        ...filtered,
      ].slice(0, MAX_ITEMS);

      saveItems(state.items);
    },

    clearRecentlyViewed: (state) => {
      state.items = [];

      try {
        localStorage.removeItem(
          STORAGE_KEY
        );

        // Remove old version too
        localStorage.removeItem(
          "recently_viewed_products"
        );
      } catch {
        // storage unavailable (private mode etc.)
      }
    },
  },
});

export const {
  addRecentlyViewed,
  clearRecentlyViewed,
} = recentlyViewedSlice.actions;

export default recentlyViewedSlice.reducer;