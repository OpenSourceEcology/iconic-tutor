// Practice the reference model's sequence. Guided runs can be retried for credit.
const clues = {
  bottom_plate:'Where will the stud layout be marked?',
  studs:'Which pieces run from the base up to the tops of the outer edges?',
  opening_frame:'What will support both ends of the beam over the window?',
  header:'What carries the load across the gap above the window?',
  top_plates:'What ties the upper ends of the studs together?',
  sheathing:'What covers the outside face of this frame?',
  fasteners:'Which remaining items secure the surface and finish the panel?',
};
export function practice(stages) {
  let placed = 0, help = 0, firstTry = true;
  return {
    get index() { return placed; },
    get complete() { return placed === stages.length; },
    get passed() { return this.complete && firstTry; },
    hint() {
      if (this.complete) return;
      firstTry = false;
      const stage = stages[placed];
      help++;
      return {ghost:help >= 2, text: help === 1 ? clues[stage.id] :
        help === 2 ? 'Look at the translucent blue pieces. Which group fits here?' : stage.title + ' · ' + stage.why};
    },
    choose(id) {
      if (this.complete) return;
      if (stages[placed].id !== id) return {correct:false, ...this.hint()};
      const stage = stages[placed++];
      help = 0;
      return {correct:true, text:stage.title + ' · ' + stage.why};
    },
  };
}
