// Entry module of every page (src/web/templates/partials/scripts.html): the menu and the number
// of prints in the cart. The page's own module (exhibition.js, cart.js …) is loaded after it.

import { startCartLink } from "./cart-store.js";
import { setupNavigation } from "./nav.js";

setupNavigation();
startCartLink();
