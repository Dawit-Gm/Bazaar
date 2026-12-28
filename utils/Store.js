// Destination in : utils/Store.js  (replaces the whole file)
//
// Shopping cart state. What changed:
//  - The cart lives in localStorage ("bazaar-cart"), not in a cookie. Cookies are sent to the
//    server with EVERY request (images, pages, APIs) and are limited to ~4 KB; the old cart
//    stored the whole product document (description, all images...) so 3-4 items could overflow it.
//  - Only the fields the cart needs are saved (see slim()).
//  - Items are matched by slug (the old code compared item.name, so two products with the
//    same name could overwrite each other).
//  - A cart saved in the old "cart" cookie is moved over once, then the cookie is removed.
//  - Prices in the cart are only for display: the server recomputes everything at checkout.
import { createContext, useReducer } from 'react';
import Cookies from 'js-cookie';

export const Store = createContext();

const KEY = 'bazaar-cart';

function slim(item) {
  // keep image an array with ONE entry: cart.js reads item.image[0]
  const first = Array.isArray(item.image) ? item.image[0] : item.image;
  return {
    _id: item._id,
    slug: item.slug,
    name: item.name,
    nameAm: typeof item.nameAm === 'string' ? item.nameAm : '', // optional, for the Amharic site
    price: Number(item.price) || 0,
    image: first ? [first] : [],
    countInStock: Number(item.countInStock) || 0,
    bulky: item.bulky === true, // bulky items can be ordered without stock and need an advance payment
    quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
  };
}

function sanitize(items) {
  if (!Array.isArray(items)) return [];
  return items.filter((i) => i && typeof i.slug === 'string' && i.slug).slice(0, 50).map(slim);
}

function readCart() {
  if (typeof window === 'undefined') return [];
  try {
    const stored = window.localStorage.getItem(KEY);
    if (stored) return sanitize(JSON.parse(stored)?.cartItems);

    // one-time move from the old cookie-based cart
    const legacy = Cookies.get('cart');
    if (legacy) {
      const items = sanitize(JSON.parse(legacy)?.cartItems);
      Cookies.remove('cart');
      writeCart(items);
      return items;
    }
  } catch (e) {
    // corrupted data or storage blocked: start with an empty cart
  }
  return [];
}

function writeCart(cartItems) {
  if (typeof window === 'undefined') return;
  try {
    if (cartItems.length === 0) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, JSON.stringify({ cartItems }));
  } catch (e) {
    // private mode / storage full: the cart still works for this visit
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'CART_ADD_ITEM': {
      const newItem = slim(action.payload);
      const exists = state.cart.cartItems.some((item) => item.slug === newItem.slug);
      const cartItems = exists
        ? state.cart.cartItems.map((item) => (item.slug === newItem.slug ? newItem : item))
        : [...state.cart.cartItems, newItem];
      writeCart(cartItems);
      return { ...state, cart: { ...state.cart, cartItems } };
    }
    case 'CART_REMOVE_ITEM': {
      const cartItems = state.cart.cartItems.filter((item) => item.slug !== action.payload.slug);
      writeCart(cartItems);
      return { ...state, cart: { ...state.cart, cartItems } };
    }
    case 'CART_RESET':
      writeCart([]);
      try {
        Cookies.remove('cart');
      } catch (e) {}
      return { ...state, cart: { cartItems: [] } };
    default:
      return state;
  }
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, () => ({ cart: { cartItems: readCart() } }));
  const value = { state, dispatch };
  return <Store.Provider value={value}>{children}</Store.Provider>;
}