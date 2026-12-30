// Compare with the look before the Blender parts: ?oldlook, or the switch on the test page.
let k = null; try { k = sessionStorage.getItem('oldlook'); } catch { /* no storage here */ }
export const oldLook = new URLSearchParams(location.search).has('oldlook') || k === '1';
