import qrcode from "qrcode-generator";

/*
 * The site's QR code, drawn on the server. The old portal drew the QR key in the browser
 * (react-qr-code), so the key travelled in the page's data. Here only the picture goes to the
 * browser: one SVG path, no text, no scripts.
 */

export type QrPicture = { size: number; path: string };

/** The dark squares of a QR code for `text` as one SVG path, with a 4-module quiet zone. */
export function qrPicture(text: string): QrPicture | null {
  if (!text) return null;
  try {
    const code = qrcode(0, "M");
    code.addData(text, "Byte");
    code.make();
    const count = code.getModuleCount();
    const margin = 4;
    const parts: string[] = [];
    for (let row = 0; row < count; row += 1) {
      let col = 0;
      while (col < count) {
        if (!code.isDark(row, col)) {
          col += 1;
          continue;
        }
        const start = col;
        while (col < count && code.isDark(row, col)) col += 1;
        parts.push(`M${start + margin} ${row + margin}h${col - start}v1h-${col - start}z`);
      }
    }
    return { size: count + margin * 2, path: parts.join("") };
  } catch {
    return null;
  }
}
