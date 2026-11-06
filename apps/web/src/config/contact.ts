/**
 * Single source for the address every call to action emails.
 *
 * TODO(fred): set the contact email address, e.g. "name@domain".
 * DEPLOY BLOCKER #1: while this is empty every mailto link opens a message with no
 * recipient. Never invent an address.
 */
export const contactEmail = "";

/**
 * TODO(fred): set the public origin, e.g. "https://example.com".
 * DEPLOY BLOCKER #2: canonical URLs, sitemap.xml and robots.txt are built from this.
 * The localhost fallback is for development only and must not ship.
 */
export const siteUrl = "http://localhost:3000";
