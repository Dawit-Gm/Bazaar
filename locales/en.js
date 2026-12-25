// Destination in: locales/en.js  (new file)
//
// English strings. Every key here must also exist in locales/am.js (run: npm run check:i18n).
// Use {name} for values that are filled in, e.g. t('cart.open', { count: 3 }).
module.exports = {
  lang: {
    // Never translated: the same words in both languages so anyone can always find the switch
    label: 'Language · ቋንቋ',
    en: 'English',
    am: 'አማርኛ',
  },
  announce: {
    cod: 'Cash on delivery',
    deliveryLong: 'Delivery price confirmed before you pay',
    deliveryShort: 'Pay when it arrives',
  },
  nav: {
    home: 'Bazaar, home',
    shop: 'Shop',
    about: 'About',
    contact: 'Contact',
    main: 'Main',
    mobile: 'Mobile',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
  },
  search: {
    label: 'Search products',
    placeholder: 'Search products',
    submit: 'Search',
  },
  account: {
    menu: 'Account menu',
    login: 'Log in',
    loginOrRegister: 'Log in or register',
    profile: 'Profile',
    orders: 'My orders',
    admin: 'Admin dashboard',
    logout: 'Log out',
  },
  cart: {
    open: 'Open cart, {count} items',
    title: 'Your cart',
    empty: 'Your cart is empty',
    emptyHint: 'Browse the collection and add what you like.',
    shop: 'Shop the collection',
    close: 'Close cart',
    subtotal: 'Subtotal',
    note: 'Delivery is arranged separately. We tell you the delivery price after we check your items, and you pay cash on delivery. Nothing is charged now.',
    review: 'Review cart and send request',
    continue: 'Continue shopping',
    decrease: 'Decrease quantity',
    increase: 'Increase quantity',
    remove: 'Remove {name}',
    outOfStock: 'Sorry. Product is out of stock',
    updateFailed: 'Could not update the cart. Please try again.',
  },
  logo: {
    tagline: 'Ethiopian crafts',
  },
  footer: {
    tagline: 'Authentic Ethiopian handcrafts and household essentials, delivered in Addis Ababa.',
    shop: 'Shop',
    allProducts: 'All products',
    myOrders: 'My orders',
    myAccount: 'My account',
    about: 'About Bazaar',
    how: 'How ordering works',
    step1: 'Send an order request',
    step2: 'We check the goods and tell you the delivery price',
    step3: 'Pay cash on delivery',
    visit: 'Visit or call',
    copyright: 'Copyright © 2026 Bazaar. Addis Ababa, Ethiopia.',
  },
};