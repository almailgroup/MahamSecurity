/**
 * The mock does not run real authenticator maths: it accepts the fixed test code 123456 only.
 * (The real backend checks a Google Authenticator code with a ±2 step window.)
 */
export const MOCK_AUTHENTICATOR_CODE = "123456";

export function checkAuthenticatorCode(code) {
  return String(code) === MOCK_AUTHENTICATOR_CODE;
}

/** A fake setup: a QR code image (data URL) and a key, like PUT /user/auth/generate-google-2fa. */
export function fakeSetup() {
  // A small static SVG that looks like a QR code. Not scannable on purpose: it is test data.
  const cells = [];
  let seed = 7;
  for (let y = 0; y < 21; y += 1) {
    for (let x = 0; x < 21; x += 1) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      const ring = finder && (x % 14 === 0 || x % 14 === 6 || y % 14 === 0 || y % 14 === 6 || ((x % 14) >= 2 && (x % 14) <= 4 && (y % 14) >= 2 && (y % 14) <= 4));
      if (finder ? ring : seed % 3 === 0) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 25 25" width="200" height="200"><rect x="-2" y="-2" width="25" height="25" fill="#fff"/><g fill="#000">${cells.join("")}</g></svg>`;
  return {
    data_url: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
    secret: "FAKEMOCKTOTPKEY2FA7Q",
  };
}
