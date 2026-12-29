// Derive measurements from each resolved model, including any edits on the bench.
import {extent, resolvePart, validatePart} from './part-model.js';
import {compareParts} from './part-drawing.js';

const lessons = {
  'side-stud': {
    fields:['length','bolt_hole'],
    clues:['Double the distance from the bottom to the middle bolt.', 'Diameter is twice the radius. Ignore the larger pin hole.'],
    inspect: (part, [,,height]) => [
      ['Middle bolt center above the base', part.cuts.find(c => c.id === 'bolt_mid').at.z],
      ['Lower bolt hole radius', part.cuts.find(c => c.id === 'bolt_low').diameter/2],
      ['Top edge above the upper bolt', height-part.cuts.find(c => c.id === 'bolt_high').at.z],
    ],
    question:'If the stud grows by 4 inches, why does the middle bolt move up 2 inches?',
    choices:['All the holes keep a constant distance from the top.', 'Its center follows half the stud length.', 'The bolt diameter doubles.'],
    answer:1, feedback:'The middle bolt is at half length. The upper bolt stays 24 inches from the top.',
  },
  'motor-plate': {
    fields:['width','height','thickness'],
    clues:['Double the center opening’s horizontal offset.', 'Double the center opening’s vertical offset.', 'Use the dimension through the plate.'],
    inspect: (part,[,,thickness]) => {
      const {x,y} = part.cuts.find(c => c.id === 'boss').at;
      return [['Opening center from left', x], ['Opening center from bottom', y], ['Depth through the plate',thickness]];
    },
    question:'Why does the motor bolt pattern move when the plate widens?',
    choices:['Each motor hole is fixed to the left edge.', 'The holes grow as the plate grows.', 'The holes keep fixed offsets from the moving center.'],
    answer:2, feedback:'Each motor hole is 15.5 mm from the center in each direction. The frame holes reference the edges.',
  },
  'angled-brace': {
    fields:['length','angle'],
    clues:['The two halves make the long side.', 'Both ends use the same cut angle.'],
    inspect: (part,[width]) => [['Long edge midpoint from one end',width/2],['Left end angle',part.cuts[0].angle,'°']],
    question:'Why do both end cuts change when you edit one angle?',
    choices:['Both cuts reference the same angle parameter.', 'Changing the angle changes the stock thickness.', 'The right end is fixed at 45°.'],
    answer:0, feedback:'The two cuts share a single parameter. The ends mirror one another.',
  },
};

export function inspectModel(part, starter) {
  const lesson = lessons[starter], original = resolvePart(part);
  if (!lesson || !lesson.fields.every(key => part.parameters[key])) return;
  const measurements = lesson.inspect(original,extent(original));
  return {...lesson, measurements,
    assess(values, explanation, attempts) {
      const built = structuredClone(part);
      for (const [index,key] of lesson.fields.entries()) {
        if (!Number.isFinite(values[index])) return {text:'Enter a number for ' + built.parameters[key].label + '.'};
        built.parameters[key].value = values[index];
      }
      const issues = validatePart(built);
      if (issues.length) return {text:issues[0].message};
      const {match,differences} = compareParts(original,resolvePart(built));
      if (!match) {
        const first = differences[0];
        const index = lesson.fields.findIndex((key,i) => values[i] !== part.parameters[key].value);
        const feedback = attempts < 1 ? 'Check the reference measurements.' :
          attempts === 1 ? lesson.clues[index] : lesson.clues[index] + ' The target ' + first.what + ' is ' + first.expected + (first.what === 'angle' ? '°' : ' ' + part.units) + '.';
        return {built,text:first.name + ' · ' + first.what + ' is too ' + (first.difference > 0 ? 'large. ' : 'small. ') + feedback};
      }
      if (explanation !== lesson.answer) return {built,text:'The shapes match. Reconsider how the dimensions depend on each other. ' + (attempts > 0 ? lesson.feedback : '')};
      return {built,passed:true,text:'The model and your explanation match. ' + lesson.feedback};
    },
  };
}
