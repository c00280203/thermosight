/**
 * Temperature provider contract.
 *
 * Two implementations share the same `at(x, y) -> °C` interface:
 *   - pixel-temperature.js : reads real RGB from a rendered image and inverts
 *     the palette. ESTIMATED — labelled PALETTE-DERIVED in the UI.
 *   - radiometric-temperature.js : decodes a DJI R-JPEG/TIFF radiometric frame
 *     into a true per-pixel °C matrix. REAL — labelled RADIOMETRIC in the UI.
 *
 * Swap the import in main.js once an original flight file is available.
 * No UI or probe code needs to change.
 */

export const SOURCE_LABEL = Object.freeze({
  palette: 'PALETTE-DERIVED',
  radiometric: 'RADIOMETRIC'
});
