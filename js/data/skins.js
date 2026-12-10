/* Birdi · data/skins.js
   Skin tones for your player. Edit this one list to add, remove or rename tones.
   The player stores the chosen hex value, so reordering the list never changes anyone's pick. */
window.B = window.B || {};
B.SKIN_TONES = [
  // Realistic
  { hex: "#FFE0C4", name: "Porcelain", kind: "real" },
  { hex: "#F6D1B1", name: "Light", kind: "real" },
  { hex: "#EEBB94", name: "Light Peach", kind: "real" },
  { hex: "#E0A579", name: "Warm Beige", kind: "real" },
  { hex: "#C98E5F", name: "Tan", kind: "real" },
  { hex: "#A86F45", name: "Golden Brown", kind: "real" },
  { hex: "#8A5530", name: "Brown", kind: "real" },
  { hex: "#643B1F", name: "Deep Brown", kind: "real" },
  { hex: "#3F2412", name: "Rich Ebony", kind: "real" },
  // Rainbow
  { hex: "#FF4D4D", name: "Red", kind: "fun" },
  { hex: "#FF9F1C", name: "Orange", kind: "fun" },
  { hex: "#FFE14D", name: "Yellow", kind: "fun" },
  { hex: "#3DDC84", name: "Green", kind: "fun" },
  { hex: "#3FA7FF", name: "Blue", kind: "fun" },
  { hex: "#A66BFF", name: "Purple", kind: "fun" },
];
// Older saves stored a number (0–4) from the first five-tone list; map those to the nearest new tone.
B.skinHex = (v) => {
  if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) return v;
  const old = ["#F6D1B1", "#E0A579", "#C98E5F", "#8A5530", "#643B1F"];
  return old[Number(v)] || old[1];
};
B.skinName = (v) => (B.SKIN_TONES.find((t) => t.hex.toLowerCase() === B.skinHex(v).toLowerCase()) || { name: "Custom" }).name;
