// Window boxes under the four first floor windows. The house model draws all four alike, so the sheet shows one.
export const KEY = 'landscape-and-hardscape';

const MODEL = 'window box';

export const MODULES = {
  'ICHL-085': {
    name: 'Window Boxes', sheet: 'build', house: {objects: MODEL, origin: [54, -10.75, 25.5], only: s => s.at[0] < 91},
    parameters: {width: {label: 'Box width', value: 36, min: 33, max: 40, source: {model: MODEL}}},
    build({width}) {
      const members = [], wood = 0.75, depth = 9.5, height = 9.25, inside = width - 2 * wood;
      const box = (id, role, name, stock, at, size) => members.push({id, role, name, stock, at, size});
      // 1x10 boards seen from above, with a mitred front corner.
      const mitred = (id, role, name, outline) => members.push({id, role, name, stock: '1x10 treated', along: 'z', from: 0, thickness: height, drawnPlain: 'q-608f70ff', outline});
      box('bottom', 'bottom', 'Bottom', '2x8 treated', [2 * wood, wood, 0], [inside - 2 * wood, 7.25, 1.5]);
      box('back', 'back', 'Back', '2x10 treated', [2 * wood, 8, 0], [inside - 2 * wood, 1.5, height]);
      box('inner-left', 'inner_side', 'Inner side', '1x10 treated', [wood, wood, 0], [wood, depth - wood, height]);
      box('inner-right', 'inner_side', 'Inner side', '1x10 treated', [inside, wood, 0], [wood, depth - wood, height]);
      mitred('outer-left', 'outer_side', 'Outer side, mitred', [[0, 0], [wood, wood], [wood, depth], [0, depth]]);
      mitred('outer-right', 'outer_side', 'Outer side, mitred', [[width, 0], [width, depth], [width - wood, depth], [width - wood, wood]]);
      mitred('front', 'front', 'Front, mitred', [[0, 0], [width, 0], [width - wood, wood], [wood, wood]]);
      const nails = 'SS 15 ga finish nails';
      return {
        members,
        materials: [{text: 'Australian Timber Oil, Jarrah Brown.', quote: 'q-d97d8e55'}],
        views: [
          {view: 'top', title: 'PLAN, FROM ABOVE. HOUSE WALL AT THE TOP', dims: [{axis: 'x', at: [0, width], side: 'below'}, {axis: 'y', at: [0, depth], side: 'left'}]},
          {view: 'front', title: 'FRONT', page: 2, dims: [{axis: 'x', at: [0, width], side: 'below'}, {axis: 'z', at: [0, height], side: 'left'}]},
          {view: 'side', title: 'SIDE', page: 2, dims: [{axis: 'y', at: [0, depth], side: 'below'}]},
        ],
        joints: [
          {between: ['bottom', 'back'], fastener: 'deck screws', quote: 'q-e135bc69'},
          {between: ['inner_side', 'bottom'], fastener: 'deck screws', quote: 'q-bc0151c5'},
          {between: ['inner_side', 'back'], fastener: 'deck screws', quote: 'q-bc0151c5'},
          {between: ['front', 'bottom'], fastener: `2″ ${nails}`, quote: 'q-1cad6d4f', also: 'q-f710daa2'},
          {between: ['front', 'inner_side'], fastener: `2″ ${nails}`, quote: 'q-1cad6d4f', also: 'q-f710daa2'},
          {between: ['outer_side', 'inner_side'], fastener: `1.5″ ${nails}`, quote: 'q-1cad6d4f', also: 'q-f710daa2'},
        ],
        steps: [
          {text: 'Cut 4 bottoms from 2x8, 33″ long.', quote: 'q-2b31c098'},
          {text: 'Cut 4 backs from 2x10, 33″ long.', quote: 'q-e88d449e'},
          {text: 'Cut 8 inner sides from 1x10, 8.75″, straight cut.', quote: 'q-7e062d2e'},
          {text: 'Cut 8 outer sides from 1x10, 9.5″ with miters, flipping from one side to the other.', quote: 'q-caaea5aa'},
          {text: 'Cut 4 fronts from 1x10, 36″ with miters.', quote: 'q-95809eb4'},
          {text: 'Attach the 2x boards lightly together with deck screws.', quote: 'q-e135bc69'},
          {text: 'Attach the 8.75″ sides with deck screws.', quote: 'q-bc0151c5'},
          {text: 'Nail off the structure.', quote: 'q-9eaf5bed'},
          {text: 'Attach the front and outer sides with SS 15 ga finish nails: 2″ for the front, 1.5″ for the sides.', quote: 'q-1cad6d4f'},
          {text: 'Stain after building.', quote: 'q-a6fabd27'},
          {text: 'Drill three ½″ holes in the bottom.', quote: 'q-071a6b7d'},
          {text: 'Dry fit the window trim, and locate the window box right above the bottom trim board.', quote: 'q-978aceb1'},
          {text: 'For light weight, add styrofoam at the bottom.', quote: 'q-7fb04318'},
          {text: 'Line with plastic to save the planter, and fabric to reduce silt flow. Fill with lightweight, coarse soil.', quote: 'q-36728e6d'},
        ],
        notes: [
          'The sheet and cut list are for one box. Build 4, one under each first floor window on the front of the house.',
          'Left end of each box, measured from the left end of the house: 54″, 102″, 390″ and 438″.',
          'Plan for a full box to weigh 200 lb.',
        ],
        questions: [
          {between: [['bottom', 'back'], ['inner_side', 'bottom'], ['inner_side', 'back'], ['front', 'bottom'], ['front', 'inner_side'], ['outer_side', 'inner_side'], ['front', 'outer_side']], ask: 'On the window boxes, how many deck screws and framing nails join the 2x8 bottom, 2x10 back and 1x10 inner sides, how far apart are the stainless finish nails in the front and outer sides, and are the mitred corners nailed?', why: 'The box carries wet soil over people’s feet.'},
          {ask: 'What hangs each first floor window box on the wall: 4 deck screws and 4 framing nails, as the SEH 4 Build Doc says, or 4 5″ structural screws driven upward from the front drainage into the studs, as the Build 6 notes say?', why: 'A full box is planned at 200 lb.', options: ['4 deck screws and 4 framing nails', '4 5″ structural screws into studs']},
        ],
      };
    },
  },
};
