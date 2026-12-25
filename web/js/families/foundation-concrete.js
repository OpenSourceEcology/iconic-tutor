// Slab foundation: the slab and its thickened edge, form layout, insulation, frost protection, drain pit and relief cuts.
// See docs/assembly-format.md. Each slab is one pour, drawn as blocks that share a whole.
import {showLength} from '../part-sheet.js';
import {shopLength} from '../assembly-sheet.js';
import {ASK, LISTED} from '../house-questions.js';
export const KEY = 'foundation-concrete';
const inches = v => showLength(v, 'in');
const INSULATION = 'foundation - insultion - ';
const param = (label, value, min, max, model = INSULATION) => ({label, value, min, max, source: {model}});

const SLAB = '^FOUNDATION / foundation - (house|garage)';
const FORM = 2; // forms stand at the outside of the insulation, this far outside the concrete
const slabHouse = {objects: SLAB, origin: [0, -48, -18]};
const size = (label, value, min, max) => param(label, value, min, max, SLAB);
const slabParameters = {
  length: size('House slab length', 528, 480, 576), width: size('House slab width', 192, 168, 216),
  body: size('Slab thickness', 4, 3.5, 5), edge: size('Edge width', 12, 10, 16), depth: size('Edge depth from the slab top', 18, 16, 24),
  garage: size('Garage slab width', 245.5, 240, 264), front: size('Garage slab in front of the house', 48, 36, 60),
  lap: size('Garage slab start, from the right end of the house', 5.5, 3.5, 7),
};

// Both slabs. The module's corner is the front left of the two slabs together, at the bottom of the edge.
function slabs({length, width, body, edge, depth, garage, front, lap}) {
  const down = depth - body, back = front + width, left = length - lap, right = left + garage;
  const block = (id, role, whole, name, at, dims) => ({id, role, whole, name, stock: 'concrete', at, size: dims});
  const shape = (id, role, name, from, thickness, outline) => ({id, role, whole: 'garage slab', name, stock: 'concrete', along: 'z', from, thickness, outline});
  const members = [
    block('house-body', 'house_body', 'house slab', `House slab, ${inches(body)} thick`, [0, front, down], [length, width, body]),
    block('house-front', 'house_edge', 'house slab', 'House front and back edge', [0, front, 0], [length, edge, down]),
    block('house-back', 'house_edge', 'house slab', 'House front and back edge', [0, back - edge, 0], [length, edge, down]),
    block('house-left', 'house_end', 'house slab', 'House end edge', [0, front + edge, 0], [edge, width - 2 * edge, down]),
    block('house-right', 'house_end', 'house slab', 'House end edge', [length - edge, front + edge, 0], [edge, width - 2 * edge, down]),
    shape('garage-body', 'garage_body', `Garage slab, ${inches(body)} thick`, down, body, [[left, 0], [right, 0], [right, back], [length, back], [length, front], [left, front]]),
    block('garage-front', 'garage_edge', 'garage slab', 'Garage front edge', [left, 0, 0], [garage, edge, down]),
    block('garage-left', 'garage_edge', 'garage slab', 'Garage edge in front of the house', [left, edge, 0], [edge, front - edge, down]),
    block('garage-right', 'garage_edge', 'garage slab', 'Garage right edge', [right - edge, edge, 0], [edge, back - edge, down]),
    block('garage-back', 'garage_edge', 'garage slab', 'Garage back edge', [length, back - edge, 0], [right - edge - length, edge, down]),
  ];
  // Cubic yards of each slab.
  const cubic = v => v / 46656;
  const house = cubic(length * width * body + (length * width - (length - 2 * edge) * (width - 2 * edge)) * down);
  const garageArea = garage * front + (right - length) * width;
  const garageEdge = garage * edge + (front - edge) * edge + (back - edge) * edge + (right - edge - length) * edge;
  const yards = {house, garage: cubic(garageArea * body + garageEdge * down)};
  return {members, down, back, left, right, yards};
}
const BOTH = [['house_body', 'garage_body'], ['house_edge', 'garage_edge'], ['house_end', 'garage_edge'], ['house_edge', 'garage_body'], ['house_end', 'garage_body'], ['house_body', 'garage_edge']];
const THICKNESS = {ask: 'Is the slab body 4″ thick, as in the house model and design guide, or 3-1/2″, as in the foundation slides, and is 3000 PSI concrete right?', why: 'It sets the order and the strength of the floor.'};
const SLAB_JOINT = {between: BOTH, ask: 'Are the garage and house slabs poured together, and do bars or anything else tie them where they meet?', why: 'A cold joint between them can open or settle.'};
const INSULATION_THICK = {ask: 'The materials list has R-8 insulation for the slab edge. Is that 2″ foam, as in the house model and plumbing plan, or 1-1/2″, as in the interface design, and what foam type and strength is it?', why: 'It changes the form size and the plumbing positions, and it is buried against wet soil.'};

export const MODULES = {
  'ICHL-004': {
    name: 'Foundation', materials: [LISTED.concrete, LISTED.edgeFoam], sheet: 'layout', house: slabHouse, parameters: slabParameters,
    build(p) {
      const {length, width, body, edge, depth} = p, {members, down, back, left, right, yards} = slabs(p), {front} = p;
      return {
        members,
        views: [
          {view: 'top', title: 'CONCRETE PLAN. FRONT AT THE BOTTOM, GARAGE AT THE RIGHT', dims: [
            {axis: 'x', at: [0, left, right], side: 'below', group: false}, {axis: 'x', at: [0, length], side: 'above'},
            {axis: 'y', at: [front, back], side: 'left'}, {axis: 'y', at: [0, front, back], side: 'right', group: false}]},
          {view: 'top', page: 2, roles: ['house_edge', 'house_end', 'garage_edge'], title: 'THICKENED EDGE, SLAB BODY LEFT OFF. THIS IS THE TRENCH PLAN', dims: [
            {axis: 'x', at: [0, edge, length - edge, length], side: 'above', group: false},
            {axis: 'x', at: [left, left + edge, right - edge, right], side: 'below', group: false},
            {axis: 'y', at: [front, front + edge, back - edge, back], side: 'left', group: false},
            {axis: 'y', at: [0, edge, back - edge, back], side: 'right', group: false}]},
          {view: 'side', page: 2, roles: ['house_body', 'house_edge'], title: 'SECTION THROUGH THE HOUSE SLAB, FRONT TO BACK. FRONT AT THE LEFT', dims: [
            {axis: 'y', at: [front, front + edge, back - edge, back], side: 'below', group: false},
            {axis: 'z', at: [0, down, depth], side: 'left', group: false}, {axis: 'z', at: [0, depth], side: 'right'}]},
        ],
        joints: [],
        steps: [
          {text: 'Keep the slab within 3/8″ of level over the whole foundation, measured from the mid point.', quote: 'q-5124d86c'},
          {text: 'Polish the floor. The shine comes from smoothness, not sealer.', quote: 'q-6d89a266'},
        ],
        notes: [
          `The slab is ${inches(body)} thick. Its edge is ${inches(edge)} wide and ${inches(depth)} deep from the slab top.`,
          'The house and garage floors are level with each other. The garage edge has no thickening along the house.',
          `The house slab is ${shopLength(length)} by ${shopLength(width)}. The garage slab starts ${inches(p.lap)} inside the right end of the house and reaches ${shopLength(front)} in front of it.`,
          `Concrete in the shape drawn: house ${yards.house.toFixed(1)} cubic yards, garage ${yards.garage.toFixed(1)}, total ${(yards.house + yards.garage).toFixed(1)}. Add an allowance for waste when ordering.`,
        ],
        questions: [
          THICKNESS,
          SLAB_JOINT,
        ],
      };
    },
  },

  'ICHL-005': {
    name: 'Slab Foundation Forms', materials: [LISTED.forms], sheet: 'layout', house: slabHouse, parameters: slabParameters,
    build(p) {
      const {length, front} = p, {members, back, left, right} = slabs(p);
      // Form lines, outside the concrete by the insulation thickness.
      const west = -FORM, east = right + FORM, step = left - FORM, rear = back + FORM, house = front - FORM, garage = -FORM;
      const across = (x, y) => shopLength(Math.hypot(x, y));
      return {
        members,
        views: [{view: 'top', title: 'FORM LAYOUT. FIGURES ARE TO THE INSIDE OF THE FORMS. THE CONCRETE IS SHADED', dims: [
          {axis: 'x', at: [west, step, east], side: 'below', group: false}, {axis: 'x', at: [west, east], side: 'above'},
          {axis: 'y', at: [house, rear], side: 'left'}, {axis: 'y', at: [garage, house, rear], side: 'right', group: false}]}],
        joints: [],
        steps: [
          {text: 'Set string lines on rebar stakes 12″ outside the foundation. Start at the back of the house.', quote: 'q-2ad9214f'},
          {text: 'Set each corner stake at the outside of the insulation.', quote: 'q-8fd7ff6b'},
          {text: 'Check the garage and main house diagonals.', quote: 'q-1e3911cc'},
          {text: 'Level the string lines 1/4″ above the forms.', quote: 'q-c09ba6a5'},
          {text: 'Build the forms with the insulation in them.', quote: 'q-81a1ec2e'},
          {text: 'Leave the forms out at the front of the garage so machines can get in.', quote: 'q-3fad023a'},
          {text: 'Build the forms first, then dig the edge trench.', quote: 'q-7b14b032'},
        ],
        notes: [
          `The inside of the forms is ${inches(FORM)} outside the concrete shown, to hold the insulation.`,
          `Diagonal of the house part, ${shopLength(step - west)} by ${shopLength(rear - house)}: ${across(step - west, rear - house)}.`,
          `Diagonal of the garage part, ${shopLength(east - step)} by ${shopLength(rear - garage)}: ${across(east - step, rear - garage)}.`,
          `Long diagonal of the whole rectangle, ${shopLength(east - west)} by ${shopLength(rear - garage)}: ${across(east - west, rear - garage)}.`,
          `The garage form line starts ${shopLength(length - left + FORM)} inside the right end of the house slab and runs ${shopLength(house - garage)} in front of the house form line.`,
        ],
        questions: [
          {ask: 'The slab forms are 2x8 boards on the materials list and in the build plan, but the slab edge is 18″ deep. How is the rest of the depth formed, and how far apart are the 2x4 supports?', why: 'A form that gives way during the pour ruins the slab.'},
          SLAB_JOINT,
          INSULATION_THICK,
          {ask: 'How far above the finished ground is the top of the slab?', why: 'It sets the height of the strings and forms and keeps water out of the house.'},
          {ask: 'Under the slab, is it 4″ of compacted gravel and a 6 mil polyethylene vapor barrier, as in the design guide, and does the barrier go down into the edge trench?', why: 'Neither can be added after the pour.'},
          {ask: 'Is the slab rebar 1/2″ steel on an 18″ grid with two continuous bars near the bottom of the edge, on chairs, with 24″ corner legs and 2′ laps?', why: 'It cannot be checked or changed after the pour.'},
          {ask: 'The foundation slides call for a 12″ by 12″ thickening under interior walls, and the house model has none. Does this house get any, and where?', why: 'They are dug and reinforced before the pour.'},
        ],
      };
    },
  },

  'ICHL-297': {
    name: 'Foundation Insulation', materials: [LISTED.edgeFoam, LISTED.skirtFoam], sheet: 'layout', house: {objects: INSULATION, origin: [178.125, -2, -18]},
    parameters: {
      beside: param('Board beside the door, length', 48, 24, 48), door: param('Board under the door, length', 76, 40, 96),
      thick: param('Insulation thickness', 2, 1.5, 2), tall: param('Height beside the door, at the concrete face', 17, 14, 18),
      bevel: param('Top bevel, drop to the outer face', 2, 1, 3), under: param('Height under the door', 12, 10, 12),
    },
    build({beside, door, thick, tall, bevel, under}) {
      const stock = `${inches(thick)} insulation`;
      const side = (id, from) => ({id, role: 'beside', roleName: 'board beside the door', name: 'Insulation beside door, beveled top', stock, along: 'x', from, thickness: beside,
        outline: [[0, 0], [0, tall - bevel], [thick, tall], [thick, 0]]});
      const total = 2 * beside + door;
      return {
        members: [
          side('left', 0),
          {id: 'under', role: 'under', roleName: 'board under the door', name: 'Insulation under door', stock, at: [beside, 0, 0], size: [door, thick, under]},
          side('right', beside + door),
        ],
        views: [
          {view: 'front', title: 'FRONT DOUBLE DOOR, SEEN FROM OUTSIDE', dims: [
            {axis: 'x', at: [0, beside, beside + door, total], side: 'below', group: false}, {axis: 'x', at: [0, total], side: 'below'},
            {axis: 'z', at: [0, under], side: 'left'}, {axis: 'z', at: [0, tall], side: 'right'}]},
          {view: 'side', roles: ['beside'], title: 'END OF A BOARD BESIDE THE DOOR. OUTSIDE FACE AT THE LEFT', zoom: 3, dims: [
            {axis: 'y', at: [0, thick], side: 'below'}, {axis: 'z', at: [0, tall - bevel, tall], side: 'left', group: false}]},
        ],
        joints: [],
        steps: [
          {text: 'Cut the foundation insulation strips.', quote: 'q-a0e9c4a4'},
          {text: 'Build the forms with the insulation in them.', quote: 'q-81a1ec2e'},
        ],
        notes: [
          `The left end of the left board is 178-1/8″ from the left end of the house. The outer face of the boards is ${inches(thick)} in front of the front edge of the house slab.`,
          'The bottom of all three boards is 18″ below the top of the slab.',
          `The door sill support boards sit above the middle board, ${inches(18 - under - 5.5)} higher than its top.`,
          'These three boards cover the front double door only.',
        ],
        questions: [
          {between: ['beside', 'under'], ask: 'What holds the foundation insulation boards in place while the concrete is poured, and are the joints between boards taped or sealed?', why: 'A board that moves or floats cannot be fixed after the pour.'},
          {ask: 'The build plan stakes the outside of the insulation round house and garage, but the house model draws it only at the front double door. Does it go round the whole slab edge, including the garage?', why: 'It is cast in with the pour and sets how much board to buy.'},
          INSULATION_THICK,
          {ask: 'At the slab edge beside the front door, the model bevels the insulation top from 1″ below the slab top at the concrete to 3″ below at the outer face, with the bottom 18″ below the slab top. Is that the top edge to cut all round?', why: 'The top edge cannot be reshaped easily once it is cast in.'},
        ],
      };
    },
  },
};

export const HELD = {
  'ICHL-006': {name: 'Slab Foundation Frost Protected Footer', questions: [
    {ask: 'For the R-4 insulation skirt round the foundation: how thick and how wide is it (a build note says 12″), how deep below ground, and at what slope?', why: 'It keeps frost from lifting the shallow footer.'},
    {ask: 'Does the unheated garage slab get the same frost protection as the house, and what winter climate is the 18″ slab edge designed for?', why: 'A shallow footer that is not heated or insulated enough can heave.'},
    {ask: 'What protects the buried horizontal insulation from rodents and from digging?', why: 'It cannot be inspected once backfilled.'},
  ]},
  'ICHL-136': {name: 'Shower Drain Pit', questions: [
    {ask: 'Does the slab need a shower drain pit (boxed-out hole) for the first floor tub-shower, and is it the water and drain box in the plumbing plan, about 54-1/2″ from the foundation edge?', why: 'The hole must be set before the pour.'},
    {ask: 'What are the length, width and depth of the shower drain pit, what forms it, and is it filled after the drain is connected?', why: 'A wrong hole means breaking out concrete.'},
  ]},
  'ICHL-249': {name: 'Concrete Control / Relief Cuts', questions: [
    {ask: 'Where are the relief cuts sawn in the house and garage slabs: how many in each, and at what positions? One list says 4, another 2 plus 2 for the garage.', why: 'Badly placed cuts let the slab crack elsewhere.'},
    {ask: 'How deep are the slab relief cuts, how soon after the pour are they sawn, and how is the reinforcement kept clear of the blade?', why: 'Late cuts do not stop cracks and deep ones cut the bars.'},
    {ask: 'Are relief cuts still made when the slab is left as the polished finished floor?', why: 'They show in the finished floor.'},
  ]},
};
