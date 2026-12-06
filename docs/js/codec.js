// Share-link codec: a profile x (39 values) <-> compact base64url string.
// Each value is stored as an unsigned 16-bit integer k on a grid
// x = lo + k * q with q = step / 10, which is exact for every value the
// assessment can produce. Version byte 1.
(function (global) {
  'use strict';
  function b64url(bytes) {
    var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    var s = atob(str), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function encode(x, axes) {
    var bytes = [1];
    axes.forEach(function (a, i) {
      var q = a.step / 10;
      var k = Math.round((Math.min(Math.max(x[i], a.lo), a.hi) - a.lo) / q);
      k = Math.max(0, Math.min(65535, k));
      bytes.push(k >> 8, k & 255);
    });
    return b64url(bytes);
  }
  function decode(str, axes) {
    try {
      var b = unb64url(str);
      if (b[0] !== 1 || b.length !== 1 + 2 * axes.length) return null;
      return axes.map(function (a, i) {
        var k = (b[1 + 2 * i] << 8) | b[2 + 2 * i];
        var v = a.lo + k * (a.step / 10);
        return Math.round(v * 1e6) / 1e6;
      });
    } catch (e) { return null; }
  }
  function fromLink(text) {
    if (!text) return null;
    var m = String(text).match(/[?&]p=([A-Za-z0-9_-]+)/);
    return m ? m[1] : (/^[A-Za-z0-9_-]{20,}$/.test(text.trim()) ? text.trim() : null);
  }
  global.TTCodec = { encode: encode, decode: decode, fromLink: fromLink };
})(typeof window !== 'undefined' ? window : globalThis);
