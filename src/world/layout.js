// Floor plan as data. 1 unit = 1 metre. x = east, z = north, y = up.
// Rendering, collision, ghost navigation and the AO bake all read this file.

export const CEIL = 2.7;
export const WALL = 0.12; // wall thickness
export const DOOR_H = 2.08;

export const ROOMS = {
  living: { x0: 0, z0: 0, x1: 6, z1: 4.2, name: 'Living room' },
  kitchen: { x0: 6, z0: 0, x1: 9.4, z1: 4.2, name: 'Kitchen' },
  utility: { x0: 9.4, z0: 0, x1: 12, z1: 4.2, name: 'Utility room' },
  hall: { x0: 0, z0: 4.2, x1: 12, z1: 5.7, name: 'Hallway' },
  bedroom: { x0: 0, z0: 5.7, x1: 4.4, z1: 9.3, name: 'Bedroom' },
  bath: { x0: 4.4, z0: 5.7, x1: 7, z1: 9.3, name: 'Bathroom' },
  darkroom: { x0: 7, z0: 5.7, x1: 10, z1: 9.3, name: 'Darkroom' },
  balcony: { x0: 1.6, z0: -1.5, x1: 5.6, z1: 0, name: 'Balcony', outside: true },
};

// axis 'z': wall runs along x at z = at. axis 'x': wall runs along z at x = at.
// type: arch (no door) | door | window
export const OPENINGS = [
  { id: 'arch', type: 'arch', axis: 'z', at: 4.2, a: 2.4, b: 3.8, top: 2.3, rooms: ['living', 'hall'] },
  { id: 'dKitchen', type: 'door', axis: 'z', at: 4.2, a: 7.4, b: 8.3, top: DOOR_H, rooms: ['kitchen', 'hall'], hinge: 'a', into: 'kitchen', open: true },
  { id: 'gap', type: 'arch', axis: 'x', at: 6, a: 1.35, b: 2.35, top: 2.2, rooms: ['living', 'kitchen'] },
  { id: 'dUtility', type: 'door', axis: 'x', at: 9.4, a: 2.5, b: 3.4, top: DOOR_H, rooms: ['kitchen', 'utility'], hinge: 'b', into: 'utility' },
  { id: 'dBedroom', type: 'door', axis: 'z', at: 5.7, a: 1.0, b: 1.9, top: DOOR_H, rooms: ['hall', 'bedroom'], hinge: 'a', into: 'bedroom' },
  { id: 'dBath', type: 'door', axis: 'z', at: 5.7, a: 5.2, b: 6.1, top: DOOR_H, rooms: ['hall', 'bath'], hinge: 'a', into: 'bath' },
  { id: 'dEnsuite', type: 'door', axis: 'x', at: 4.4, a: 7.35, b: 8.2, top: DOOR_H, rooms: ['bedroom', 'bath'], hinge: 'b', into: 'bath' },
  { id: 'dDark', type: 'door', axis: 'z', at: 5.7, a: 8.0, b: 8.9, top: DOOR_H, rooms: ['hall', 'darkroom'], hinge: 'b', into: 'darkroom', locked: true },
  { id: 'dFront', type: 'door', axis: 'x', at: 12, a: 4.5, b: 5.4, top: DOOR_H, rooms: ['hall', null], hinge: 'b', into: 'hall', locked: true, heavy: true },
  { id: 'dBalcony', type: 'door', axis: 'z', at: 0, a: 2.4, b: 3.3, top: DOOR_H, rooms: ['balcony', 'living'], hinge: 'a', into: 'balcony', locked: true, glass: true },
  { id: 'wLiving', type: 'window', axis: 'z', at: 0, a: 3.7, b: 5.3, base: 0.85, top: 2.15, rooms: ['balcony', 'living'] },
  { id: 'wKitchen', type: 'window', axis: 'z', at: 0, a: 7.0, b: 8.3, base: 1.12, top: 2.12, rooms: [null, 'kitchen'] },
  { id: 'wBed', type: 'window', axis: 'z', at: 9.3, a: 1.7, b: 3.1, base: 0.9, top: 2.15, rooms: ['bedroom', null] },
  { id: 'wBath', type: 'window', axis: 'z', at: 9.3, a: 5.5, b: 6.2, base: 1.6, top: 2.15, rooms: ['bath', null] },
  { id: 'wHall', type: 'window', axis: 'x', at: 0, a: 4.6, b: 5.3, base: 0.95, top: 2.15, rooms: [null, 'hall'] },
];

// Ghost + test-bot navigation graph. Edges through a door name it.
export const NAV = {
  nodes: {
    hallE: [11, 4.95], hallM: [7.85, 4.9], hallC: [5.65, 4.95], hallA: [3.1, 4.95], hallW: [1.45, 4.95],
    livN: [3.1, 3.5], livC: [2.9, 1.9], livE: [5.45, 1.85], livS: [2.85, 0.6], desk: [1.45, 1.75],
    kitW: [6.6, 1.85], kitC: [7.85, 2.1], kitN: [7.85, 3.5], kitE: [8.85, 2.95],
    utW: [10.0, 2.95], utC: [10.9, 2.4], utS: [10.95, 1.35],
    bedS: [1.45, 6.35], bedC: [2.95, 6.9], bedE: [3.4, 7.8], bedN: [2.7, 8.55],
    batS: [5.65, 6.4], batC: [5.65, 7.3], batW: [5.05, 7.8],
    darkS: [8.45, 6.4], darkC: [8.35, 7.5],
    balW: [2.85, -0.75], balE: [4.7, -0.75],
  },
  edges: [
    ['hallE', 'hallM'], ['hallM', 'hallC'], ['hallC', 'hallA'], ['hallA', 'hallW'], ['hallA', 'livN', 'arch'], ['livN', 'livC'],
    ['livC', 'livE'], ['livC', 'livS'], ['livC', 'desk'], ['livE', 'kitW', 'gap'], ['kitW', 'kitC'], ['kitC', 'kitN'], ['kitN', 'hallM', 'dKitchen'],
    ['kitC', 'kitE'], ['kitN', 'kitE'], ['kitE', 'utW', 'dUtility'], ['utW', 'utC'], ['utC', 'utS'], ['hallW', 'bedS', 'dBedroom'], ['bedS', 'bedC'],
    ['bedC', 'bedE'], ['bedC', 'bedN'], ['bedE', 'bedN'], ['bedE', 'batW', 'dEnsuite'], ['batW', 'batC'], ['batC', 'batS'], ['batS', 'hallC', 'dBath'],
    ['hallM', 'darkS', 'dDark'], ['darkS', 'darkC'], ['livS', 'balW', 'dBalcony'], ['balW', 'balE'],
  ],
};

export function roomAt(x, z) {
  for (const id in ROOMS) {
    const r = ROOMS[id];
    if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return id;
  }
  return null;
}
