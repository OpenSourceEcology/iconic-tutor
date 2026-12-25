// Solar panels and the runners that carry them on the roof. The house model draws the 14 runners and their straps, not the panels.
export const KEY = 'pv-system';

const MODEL = '2x6 - runner';
const p = (label, value, min, max) => ({label, value, min, max, source: {model: MODEL}});

export const MODULES = {
  'ICHL-075': {
    name: 'PV Runners', sheet: 'build', house: {objects: MODEL, origin: [0, -0.043, 248.813]},
    parameters: {
      length: p('Runner length', 192, 180, 192),
      rise: p('Roof rise over one runner', 5.528, 4, 7),
      first: p('Left end of house to the first runner', 37, 36, 38),
      pair: p('Left face to left face, two runners of a pair', 35, 34, 36),
      between: p('Left face to left face, one pair to the next', 34, 33, 34.5),
      middle: p('Left face to left face, 7th runner to 8th', 35.25, 35, 36),
    },
    build({length, rise, first, pair, between, middle}) {
      // A 2x6 laid flat on the roof slope. (y, z) corners: front bottom, front top, back top, back bottom.
      const t = 1.5, s = rise / Math.hypot(192, rise), c = Math.sqrt(1 - s * s);
      const outline = [[t * s, 0], [0, t * c], [length * c, t * c + length * s], [length * c + t * s, length * s]];
      const members = [];
      for (let i = 0, x = first; i < 14; x += i === 6 ? middle : i % 2 ? between : pair, i++) {
        members.push({id: `runner-${i + 1}`, role: 'runner', name: 'PV runner', stock: '2x6 treated', along: 'x', from: x, thickness: 5.5, outline});
      }
      const xs = members.map(m => m.from);
      return {
        members,
        materials: [
          {text: '14 treated 2x6 x 16′ for the runners.', quote: 'q-e8618432'},
          {text: 'Strapping: 4′ for each runner, triple zinc for treated lumber.', quote: 'q-defb6b04'},
        ],
        views: [
          {view: 'top', title: 'ROOF PLAN. FRONT OF HOUSE AT THE BOTTOM. MEASURE FROM THE LEFT END OF THE HOUSE', dims: [{axis: 'x', at: [0, ...xs], side: 'below', group: false}]},
          {view: 'side', title: 'ONE RUNNER FROM THE SIDE, ON THE ROOF SLOPE', page: 2, dims: []},
        ],
        joints: [],
        steps: [
          {text: 'Stain the PV runners.', quote: 'q-ff3a106a'},
          {text: 'Mark each runner location on the roof.', quote: 'q-87f6c8fb'},
          {text: 'Put 2.5″ butyl tape underneath.', quote: 'q-824efa31'},
          {text: 'Put roof mastic underneath.', quote: 'q-16f5240a'},
          {text: 'Mount the runners with the 12″ straps.', quote: 'q-6bfda2d6'},
          {text: 'Use 2 straps per end, next to each other.', quote: 'q-c3ce5748'},
          {text: 'The straps end above the termination bar.', quote: 'q-2ef18c82'},
        ],
        notes: [
          'The sheet shows the 14 runners. Each also gets 4 straps, 2 at the front and 2 at the back, 56 in all. The straps are not drawn.',
          'The runners lie flat and run the full depth of the roof. Both ends line up with the outside of the wall framing, front and back.',
        ],
        questions: [
          {ask: 'On the roof PV runners, which 12″ strap is bought, which nail goes in it and how many per strap? OSE’s notes give 10 10d nails per strap, 8d nails, and 6 nails on double straps; the materials list has 2-1/2″ joist hanger nails for the runners.', why: 'The straps are what hold the solar panels on the roof in wind.'},
          {ask: 'Under the roof PV runners, where do the butyl tape and the roof mastic go: under the whole runner, or only under each strap where the nails go through the roof membrane?', why: 'Every nail through the membrane can leak.', options: ['Under the whole runner', 'Only under each strap']},
        ],
      };
    },
  },
};

export const HELD = {
  'ICHL-074': {name: 'PV Array Modules', questions: [
    {ask: 'Is there a drawing of the solar panels on this roof, and where is it? We need the panel model and size, how many (the build notes give 27 in 3 strings, the materials list 7 columns by 4 rows), where each panel and its front and back mounts go, and the distance to the roof edges.', why: 'No panel or mount can be placed without it.'},
    {ask: 'What holds each solar panel and its mounts on the roof runners: universal hurricane ties with screws, or the groove design with screws into the frame that OSE’s as-built note says replaced the ties? Which screws, and how many per panel?', why: 'A loose panel can come off the roof in wind.', options: ['Hurricane ties and screws', 'Groove design with screws into the frame']},
  ]},
};
