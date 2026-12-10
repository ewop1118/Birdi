/* Birdi · utils/dom.js — tiny DOM helpers shared by every page. */
window.B = window.B || {};
B.$ = (s, el = document) => el.querySelector(s);
B.$$ = (s, el = document) => [...el.querySelectorAll(s)];
B.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
