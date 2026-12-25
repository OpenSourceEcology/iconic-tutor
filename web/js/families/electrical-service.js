// Electrical power center. Nothing about it is sized for this house's module, so both modules are held.
export const KEY = 'electrical-service';
export const MODULES = {};
export const HELD = {
  'ICHL-090': {name: 'Power Center Module', questions: [
    {ask: 'Is there a Power Center Module for this house, meaning one board or frame built with the electrical equipment on it before it goes on the wall? OSE’s wiki says the power center was modularized in SH7. If there is one, where is the drawing, with its size, each box’s position and the blocking behind it?', why: 'Without a drawing no piece of it can be cut or placed.', options: ['No, each box is mounted on its own blocking in this house', 'Yes (say where the drawing is)']},
  ]},
  'ICHL-094': {name: 'Power Center', questions: [
    {ask: 'Is there one current drawing of this house’s power center (meter base, main breaker panel, transfer switch, inverter, AC and DC disconnects and subpanel), and where is it? We need each box’s model and position, the blocking behind it, every wire size and breaker, and the ground rods and bonds.', why: 'A wrong wire, breaker or ground here can cause a fire or a deadly shock.'},
  ]},
};
