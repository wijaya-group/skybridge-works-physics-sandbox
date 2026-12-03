// The part catalogue for SKYBRIDGE WORKS.
//
// Every toolbar slot is one entry: its funny English name, its cost in
// coins, its hotkey, a short line for the tooltip, and the physical shape
// it builds. The world module turns an entry into Matter bodies; the
// renderer draws the matching icon and in-world look.

export const PARTS = [
  {
    id: 'beam', name: 'Noodle Beam', cost: 10, key: '1',
    tip: 'Light wooden beam. Welds itself to whatever it touches.',
    w: 120, h: 14, shape: 'beam', material: 'wood',
  },
  {
    id: 'steel', name: 'Steel Beam', cost: 25, key: '2',
    tip: 'Heavy and hard to snap. Holds twice the strain of wood.',
    w: 120, h: 12, shape: 'beam', material: 'steel',
  },
  {
    id: 'wheel', name: 'Wobbly Wheel', cost: 15, key: '3',
    tip: 'Rolls downhill. Bolt it under a beam for a cart.',
    r: 22, shape: 'wheel',
  },
  {
    id: 'rope', name: 'Rope', cost: 12, key: '4',
    tip: 'A rope with a hook. Anchor it high, swing from it.',
    shape: 'rope', links: 5, linkLen: 20,
  },
  {
    id: 'thruster', name: 'Yeet Thruster', cost: 30, key: '5',
    tip: 'Press T to fire every thruster. Up is the idea.',
    w: 46, h: 30, shape: 'thruster',
  },
  {
    id: 'balloon', name: 'Pop Balloon', cost: 20, key: '6',
    tip: 'Lifts whatever it is tied to. Pops if you are rude to it.',
    r: 24, shape: 'balloon',
  },
  {
    id: 'bomb', name: 'Oops Bomb', cost: 15, key: '7',
    tip: 'Click it to detonate. Great for testing. Terrible for bridges.',
    r: 18, shape: 'bomb', fuse: 180,
  },
  {
    id: 'ball', name: 'Bouncy Ball', cost: 8, key: '8',
    tip: 'Very bouncy. Sometimes too bouncy.',
    r: 16, shape: 'ball',
  },
  {
    id: 'block', name: 'Sleepy Block', cost: 12, key: '9',
    tip: 'A heavy block, asleep on the job. Great ballast.',
    w: 44, h: 44, shape: 'block',
  },
  {
    id: 'glue', name: 'Super Glue Joint', cost: 18, key: '0',
    tip: 'Glues the two nearest things together with a springy joint.',
    shape: 'glue', reach: 110,
  },
];

export function partById(id) {
  return PARTS.find((p) => p.id === id) ?? PARTS[0];
}
