// Doors and glazing: bought units set into framed openings. See docs/assembly-format.md.
export const KEY = 'doors-and-glazing';

const inches = v => { const n = Math.round(v * 16), whole = Math.floor(n / 16); let top = n % 16, bottom = 16; while (top && !(top % 2)) { top /= 2; bottom /= 2; } return top ? `${whole ? `${whole}-` : ''}${top}/${bottom}` : `${whole}`; };
// unit names the door these parts come fixed together as; without it, how they join is an open question.
const piece = (id, name, stock, at, size, unit) => ({id, role: 'unit', roleName: 'door frame and trim', name, stock, at, size, bought: true, ...(unit ? {unit} : {})});
const step = (text, quote) => ({text, quote});

// Front view of a unit in its opening: opening width above, shim gaps below, heights on the left.
function frontView({left, width, gap, height, openingHeight, casingWidth, title, floor = 0}) {
  const x = [left - gap, left, left + width, left + width + gap];
  return {view: 'front', title, openings: [{from: [x[0], floor], to: [x[3], openingHeight ?? height]}], dims: [
    {axis: 'x', at: [x[0], x[3]], side: 'above'}, {axis: 'x', at: x, side: 'below', group: false}, ...(casingWidth ? [{axis: 'x', at: [0, casingWidth], side: 'below'}] : []),
    {axis: 'z', at: openingHeight ? [floor, 0, height, openingHeight] : [floor, 0, height], side: 'left', group: false},
    ...(openingHeight ? [{axis: 'z', at: [0, openingHeight], side: 'right'}] : []),
  ]};
}

const exterior = {
  name: 'Exterior Doors', sheet: 'install',
  house: {objects: 'ext door 72 - front', origin: [226.875, -1.5, 0]},
  parameters: {
    opening_width: {label: 'Rough opening width', value: 72.25, min: 38.25, max: 72.25, source: {model: '1st - wall - double door'}},
    opening_height: {label: 'Rough opening height', value: 80, min: 80, max: 82, source: {model: '1st - wall - double door'}},
    side_gap: {label: 'Shim gap, each side', value: 0.375, min: 0.25, max: 0.5, source: {model: 'ext door 72 - front'}},
    head_gap: {label: 'Shim gap at the head', value: 0.5, min: 0.25, max: 0.5, source: {model: 'ext door 72 - front'}},
    jamb_depth: {label: 'Jamb depth', value: 4.5, min: 4, max: 5.5, source: {model: 'ext door 72 - front'}},
    head_over: {label: 'Head jamb runs over the side jambs (1 = yes)', value: 0, min: 0, max: 1, source: {model: '.*ext door'}},
    trim_thick: {label: 'Trim thickness', value: 1, min: 0.75, max: 1.25, source: {model: '.*ext door'}},
    trim_width: {label: 'Trim width', value: 2, min: 1.75, max: 2.25, source: {model: '.*ext door'}},
    trim_left: {label: 'Left trim past the jamb', value: 1.375, min: 1.25, max: 1.5, source: {model: '.*ext door'}},
    trim_right: {label: 'Right trim past the jamb', value: 1.475, min: 1.25, max: 1.5, source: {model: '.*ext door'}},
  },
  build(p) {
    const jamb = 0.75, width = p.opening_width - 2 * p.side_gap, height = p.opening_height - p.head_gap, double = width >= 60;
    const t = p.trim_thick, left = p.trim_left, over = p.head_over >= 0.5, side = over ? height - jamb : height;
    const total = left + width + p.trim_right, under = height - jamb;
    const members = [
      piece('jamb-left', 'Side jamb', 'door unit', [left, t, 0], [jamb, p.jamb_depth, side]),
      piece('jamb-right', 'Side jamb', 'door unit', [left + width - jamb, t, 0], [jamb, p.jamb_depth, side]),
      piece('jamb-head', 'Head jamb', 'door unit', [over ? left : left + jamb, t, under], [over ? width : width - 2 * jamb, p.jamb_depth, jamb]),
      piece('trim-left', 'Side trim', 'door trim', [0, 0, 0], [p.trim_width, t, under]),
      piece('trim-right', 'Side trim', 'door trim', [total - p.trim_width, 0, 0], [p.trim_width, t, under]),
      piece('trim-head', 'Head trim', 'door trim', [0, 0, under], [total, t, 2]),
    ];
    const views = [
      frontView({left, width, gap: p.side_gap, height, openingHeight: p.opening_height, casingWidth: p.trim_width, title: 'FRONT. DASHED LINE IS THE ROUGH OPENING'}),
      {view: 'side', title: 'SIDE. TRIM AND JAMB DEPTH', dims: [{axis: 'y', at: [0, t, t + p.jamb_depth], side: 'below', group: false}, {axis: 'z', at: [0, under + 2], side: 'right'}]},
    ];
    const notes = [
      `Unit ${inches(width)} x ${inches(height)} in. in a ${inches(p.opening_width)} x ${inches(p.opening_height)} in. rough opening.`,
      `Shim gaps: ${inches(p.side_gap)} in. each side, ${inches(p.head_gap)} in. at the head.`,
      ...(double ? ['The door comes with its frame and trim fixed on.'] : []),
    ];
    const steps = double ? [
      step('Prepare the opening. Make the bottom ledge level so the door sits level.', 'q-b2c1bf04'),
      step('Put Vycor on the sill for the width of the door and 6 in. up each side.', 'q-5a9c0876'),
      step('Add the flashing corners and tape them with butyl tape.', 'q-5fe7e12c'),
      step('Lay the Future Flash pan 3/4 in. behind the door sill.', 'q-60bf3b94'),
      step('Run 2 beads of caulk under the pan.', 'q-6e77d0a2'),
      step('Run 2 beads above the pan and let water drain.', 'q-f7472730'),
      step('Flash up both sides to the top of the door.', 'q-9efe64dc'),
      step('Take off the top lock.', 'q-8e79bc7a'),
      step('Set one jamb plumb with a level and fix it to the framing.', 'q-6629cb55'),
      step('Use a string to bring the frame into one plane, then fix the other side.', 'q-0dc73988'),
      step('With the door open, put one screw in the top right hinge. Shim behind it.', 'q-5b27a762'),
      step('Close the door and shim the other 5 hinges.', 'q-c10915d6'),
      step('Add shims until all gaps are equal. Check plumb and level.', 'q-df04c21b'),
      step('Open the door, fasten it to the frame and add the second screw at the top. Do not pull on the frame.', 'q-ce176c85'),
      step('Close both doors and check the space between them.', 'q-e378881d'),
      step('Fasten the inactive door. Always use 2 screws on the top hinge: the doors are heavy.', 'q-ab2bee53'),
      step('Fasten the middle of the head jamb.', 'q-3f58649d'),
      step('Fold up the flashing pan and seal it to the back of the door. Tape can hold it.', 'q-23fbee93'),
      step('Put flashing corners on the top.', 'q-ed20cb34'),
      step('Insulate all cracks.', 'q-24ccbf28'),
    ] : [
      step('Check that the opening is square and the sill is level.', 'q-5b17b094'),
      step('Cut off the sill plate.', 'q-126053b6'),
      step('Flash the bottom: up the sides, folded down, 6 in. to each side.', 'q-1a5c2cee'),
      step('Make a U-shaped sill pan and fold it over the wall.', 'q-bd860e13'),
      step('Flash the sides, just over them.', 'q-e201424f'),
      step('Put flashing corners on the top.', 'q-cf746139'),
      step('Caulk and install the door.', 'q-5eab5e0a'),
      step('Fit the bottom kick board under the sill.', 'q-46221d74'),
      step('Fit the drip cap and caulk around the door.', 'q-bdbd0982'),
    ];
    const questions = [
      {ask: 'What screws fasten the door frame to the framing, how many, and where?', why: 'They carry the door.'},
      {ask: 'Does this door open in or out, and which side is it hinged on?', why: 'The door is ordered by its swing.'},
      ...(double ? [
        {ask: 'What holds up the front door sill, and is it fitted before the door goes in?', why: 'The door is heavy.'},
        {ask: 'Which hinge is shimmed first: top left on the fixed door, or top right?', why: 'It sets how the frame is squared.'},
        {ask: 'What goes up the sides of the French door, Future Flash or Vycor?', why: 'It keeps water out of the wall.'},
      ] : [
        {between: ['unit', 'unit'], ask: 'Does the 36 in. door come with its frame and trim fixed on?', why: 'It decides what is nailed on site.'},
        {ask: 'Where is the 36 in. door shimmed?', why: 'It keeps the door from binding.'},
        {ask: 'For the 36 in. deck door flashing, what is the 5-1/4 in. (4-1/2 + 3/4) measured from?', why: 'A short sill pan leaks.'},
        {ask: 'Is the door from the house to the garage flashed like the deck door, or not at all?', why: 'It opens into the garage.'},
      ]),
    ];
    return {members: double ? members.map(m => ({...m, unit: 'door'})) : members, views, joints: [], steps, questions, notes};
  },
};

const interior = {
  name: 'Interior Doors', sheet: 'install',
  house: {objects: 'int door 32 - split-jamb - left room', origin: [138.5, 95.125, 122.875]},
  parameters: {
    opening_width: {label: 'Rough opening width', value: 34, min: 30, max: 38, source: {model: 'int wall - left bedroom'}},
    side_gap: {label: 'Shim gap, each side', value: 0.375, min: 0.25, max: 0.5, source: {model: 'split-jamb'}},
    height: {label: 'Door unit height', value: 82.5, min: 80, max: 84, source: {model: 'split-jamb'}},
    jamb_depth: {label: 'Jamb depth', value: 4.25, min: 4, max: 4.75, source: {model: 'split-jamb'}},
    trim_past: {label: 'Trim past the jamb', value: 1.75, min: 1.5, max: 2, source: {model: 'split-jamb'}},
  },
  build(p) {
    const jamb = 0.5, trim = 2.25, t = 0.5, width = p.opening_width - 2 * p.side_gap, past = p.trim_past;
    const total = width + 2 * past, under = p.height - jamb, back = t + p.jamb_depth;
    const members = [
      piece('jamb-left', 'Side jamb', 'door unit', [past, t, 0], [jamb, p.jamb_depth, under]),
      piece('jamb-right', 'Side jamb', 'door unit', [past + width - jamb, t, 0], [jamb, p.jamb_depth, under]),
      piece('jamb-head', 'Head jamb', 'door unit', [past, t, under], [width, p.jamb_depth, jamb]),
      ...[['front', 0], ['back', back]].flatMap(([face, y]) => [
        piece(`trim-left-${face}`, 'Side trim', 'door trim', [0, y, 0], [trim, t, under]),
        piece(`trim-right-${face}`, 'Side trim', 'door trim', [total - trim, y, 0], [trim, t, under]),
        piece(`trim-head-${face}`, 'Head trim', 'door trim', [0, y, under], [total, t, trim]),
      ]),
    ];
    return {
      members,
      views: [
        frontView({left: past, width, gap: p.side_gap, height: p.height, casingWidth: trim, title: 'FRONT. DASHED LINES ARE THE SIDES OF THE ROUGH OPENING'}),
        {view: 'side', title: 'SIDE. TRIM, JAMB, TRIM', dims: [{axis: 'y', at: [0, t, back, back + t], side: 'below', group: false}, {axis: 'z', at: [0, under + trim], side: 'right'}]},
      ],
      joints: [],
      steps: [step('Install the doors before painting and mask the hinges. Fit the knobs later.', 'q-3166ce96')],
      questions: [
        {between: ['unit', 'unit'], ask: 'Do the 32 in. split-jamb doors come with jambs and trim fixed on?', why: 'It decides what is assembled on site.'},
        {ask: 'Which side is each interior door hinged on, and which room does it open into?', why: 'The doors are ordered by their swing.'},
        {ask: 'What rough opening height do we frame for the interior doors? The unit is 82-1/2 in. tall.', why: 'The framed height on the drawings leaves no room above the door.'},
        {ask: 'Where do the shims go, and what nails or screws hold the jamb to the framing?', why: 'They hold the door plumb.'},
      ],
      notes: [
        `Unit ${inches(width)} x ${inches(p.height)} in. in a ${inches(p.opening_width)} in. wide rough opening.`,
        `Shim gap: ${inches(p.side_gap)} in. each side.`,
      ],
    };
  },
};

const bifold = {
  name: 'Bi-Fold Folding Doors', sheet: 'install',
  house: {objects: 'int door .*bifold', origin: [120.625, 141.75, 0.25]},
  parameters: {
    opening_width: {label: 'Finished opening width', value: 30, min: 24, max: 36, source: {model: 'laundry - front - jamb'}},
    side_gap: {label: 'Gap, each side', value: 0.25, min: 0.125, max: 0.375, source: {model: 'int door .*bifold'}},
    height: {label: 'Door height', value: 80, min: 78, max: 81, source: {model: 'int door .*bifold'}},
    thick: {label: 'Door thickness', value: 1.375, min: 1.125, max: 1.75, source: {model: 'int door .*bifold'}},
  },
  build(p) {
    const width = p.opening_width - 2 * p.side_gap;
    return {
      members: [{id: 'door', role: 'door', name: 'Bi-fold door', stock: 'door unit', bought: true, at: [0, 0, 0], size: [width, p.thick, p.height]}],
      views: [
        frontView({left: 0, width, gap: p.side_gap, height: p.height, floor: -0.25, title: 'FRONT. DASHED LINES ARE THE SIDES OF THE OPENING'}),
        {view: 'side', title: 'SIDE', dims: [{axis: 'y', at: [0, p.thick], side: 'below'}]},
      ],
      joints: [],
      steps: [
        step('Unwrap and clean the door. Open the hardware bag.', 'q-12a5adcb'),
        step('Put the pivot side on the right in the laundry, for carrying a basket in.', 'q-9b45c3f9'),
        step('Insert the 3 pivots.', 'q-5603dacc'),
        step('Fasten the track to the header with screws 1 in. or longer.', 'q-f1b278a2'),
        step('Attach the jamb bracket to the wall and floor.', 'q-f4aff66f'),
        step('Put the door in the top track, then set the bottom pivot in the jamb bracket.', 'q-c2b6daed'),
        step('Set the height by turning the threaded part.', 'q-672ae3c7'),
        step('Set it side to side by moving the pivot in the jamb bracket.', 'q-199cf711'),
        step('Mount the knob in the center of the guide door, about 36 in. off the floor.', 'q-192fa618'),
      ],
      questions: [
        {ask: 'Is the laundry bi-fold opening 30 in. or 36 in. wide?', why: 'The door is bought to the opening.'},
        {ask: 'What is the finished opening height, and what board at the head carries the track?', why: 'The track must reach solid wood.'},
      ],
      notes: [`Door ${inches(width)} x ${inches(p.height)} in. in a ${inches(p.opening_width)} in. wide finished opening.`, `Gap: ${inches(p.side_gap)} in. each side.`],
    };
  },
};

export const MODULES = {'ICHL-081': exterior, 'ICHL-177': interior, 'ICHL-179': bifold};

const same = (name, other) => ({name, questions: [{ask: `Is this the same job as ${other}, or a second one? If second, what is different?`, why: 'Two modules have the same name.'}]});

export const HELD = {
  'ICHL-171': same('Interior Doors', 'ICHL-177'),
  'ICHL-178': same('Exterior Doors', 'ICHL-081'),
  'ICHL-176': {name: 'Garage Door', questions: [
    {ask: 'What width and height garage door do we buy for the 193-1/2 x 84-3/4 in. framed opening?', why: 'The door and tracks are bought to size.'},
    {ask: 'What frames the door for the hardware: 2x6, or 1x8 trim cut to 6-3/4 in.?', why: 'The tracks need a flat face to mount on.'},
    {ask: 'Are the springs tensioned with the door up or down?', why: 'A wrong setting can injure.'},
  ]},
  'ICHL-207': {name: 'Garage Door Upper Rail', questions: [
    {ask: 'How long are the horizontal tracks, and how high above the floor do they hang?', why: 'They set where the hangers go.'},
    {ask: 'What holds the track hangers to the ceiling framing?', why: 'The door weighs about 200 lb.'},
  ]},
  'ICHL-208': {name: 'Garage Door Opener', questions: [
    {ask: 'Is the opener the Genie 1 hp belt model 7055-TPV on every house?', why: 'Its rail length and brackets set the layout.'},
    {ask: 'How long is the opener rail, and how high above the floor is the header bracket?', why: 'They place the powerhead and its outlet.'},
  ]},
  'ICHL-195': {name: 'Door Knobs', questions: [
    {ask: 'What bore size, backset and knob height do the swing doors use?', why: 'The holes cannot be moved once drilled.'},
    {ask: 'Which lock goes on each outside door?', why: 'It is bought with the door.'},
  ]},
  'ICHL-238': {name: 'Glazing', questions: [
    {ask: 'Where on the house is glazing installed, and in what material: marine vinyl, acrylic or polycarbonate?', why: 'Nothing can be cut without it.'},
    {ask: 'What size is each pane, and what holds and seals it?', why: 'It keeps weather out.'},
  ]},
};
