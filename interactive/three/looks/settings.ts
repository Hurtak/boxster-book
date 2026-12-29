import type { LookId } from './catalogue.ts';
import type { Look, Panel, Theme } from './types.ts';

// Where the car looks for its reflections in the figure's opening view:
// bonnet and rear deck see the space behind and above the car, the windscreen
// sees straight up, the doors and the nose see the floor to the right and left.

/** A broad light behind and above the car, whose edge draws the bonnet. */
const sky = (power: number, extra: Partial<Panel> = {}): Panel => ({
  at: [-0.4, 4.1, -4.2],
  size: [8.5, 2.8],
  aim: [0, 0.5, 0],
  power,
  soft: 0.35,
  ...extra,
});
const side = (x: number, power: number, extra: Partial<Panel> = {}): Panel => ({
  at: [x, 1.7, -0.6],
  size: [6.5, 0.9],
  aim: [0, 0.7, 0],
  power,
  soft: 0.25,
  ...extra,
});

export const settings: Record<LookId, (theme: Theme) => Look> = {
  // The car stands on its own full-size plan. Take the body away and the plan still shows where
  // the parts belong. Busy behind small parts, so it fades back when the car is taken apart.
  plan: (theme) =>
    theme === 'light'
      ? {
          tone: 'light',
          studio: {
            dome: { at: [0, 0.1, 0.45, 0.8], tones: [['#ece8dc', 0.5], 0.8, 0.5, 0.14] },
            panels: [sky(3.4), side(-4.8, 3), side(4.8, 2)],
            key: { from: [-3, 5.4, 2.2], power: 2, softness: 0.22 },
            rim: { from: [4, 3, -5], power: 0.5 },
            gain: [0.9, 0.15],
            bounce: ['#ece8dc', 0.32],
            overhead: 0.3,
            floor: {
              near: '#f3f0e6',
              far: '#ebe7da',
              wall: '#ebe7da',
              pool: [0, 0, 2, 8],
              shade: ['#dfe3ea', 0.66],
              plan: { colour: '#3b5f86', open: 0.68, apart: 0.52 },
              grain: 0.02,
            },
          },
          finish: { contrast: 0.12 },
          shell: '#44617d',
        }
      : {
          tone: 'dark',
          studio: {
            dome: { at: [0, 0.12, 0.5, 0.85], tones: [['#24518e', 0.2], ['#5f8cc8', 0.12], 0.05, 0.02] },
            panels: [sky(4.2, { colour: '#eaf2ff' }), side(-4.8, 4), side(4.8, 3.2)],
            key: { from: [-3, 5.4, 2.2], power: 2.2, softness: 0.18 },
            rim: { from: [4, 3, -5], power: 1.2 },
            parts: { gain: 1.3, rim: ['#cfe2ff', 0.5] },
            bounce: ['#24518e', 0.16],
            overhead: 0.3,
            floor: {
              near: '#1f4c86',
              far: '#123359',
              wall: '#123359',
              pool: [-0.4, 0.2, 1.2, 7],
              shade: 0.42,
              // Light lines on a dark floor stay visible for longer, so they get fainter to step back as much.
              plan: { colour: '#dbe8f6', open: 0.23, apart: 0.12 },
              grain: 0.05,
            },
          },
          finish: { exposure: 1.05, vignette: 0.14 },
          shell: '#bcd6f2',
        },

  // Bright and clean, with two long tubes drawn along the bodywork and a polished white floor.
  white: () => ({
    tone: 'light',
    studio: {
      dome: { at: [0, 0.1, 0.4, 0.8], tones: [0.45, 0.62, 0.34, 0.1] },
      panels: [
        { at: [-1.1, 3.4, -2.6], size: [0.22, 7], aim: [-1.1, 0, -2.6], power: 15, soft: 0.03 },
        { at: [1.3, 3.4, -2.6], size: [0.22, 7], aim: [1.3, 0, -2.6], power: 15, soft: 0.03 },
        sky(1.6, { at: [0, 3.6, -7], size: [11, 3], soft: 0.8 }),
        side(-4.8, 3),
        side(4.8, 2.4),
      ],
      key: { from: [-1.5, 6, 0.6], power: 1.2, softness: 0.7 },
      rim: { from: [4, 3, -5], power: 0.5 },
      gain: [1.05, 0.1],
      bounce: 0.5,
      overhead: 0.5,
      floor: {
        near: '#f4f6f6',
        far: '#eef1f1',
        wall: '#eef1f1',
        top: '#dfe6e8',
        pool: [0, 0, 1.6, 8],
        back: 9,
        rise: [0.1, 3.5],
        shade: 0.7,
        gloss: { head: 0.34, blur: 0.06, fade: 0.9 },
      },
    },
    finish: { contrast: 0.15 },
    shell: '#54707a',
  }),

  // Nearly dark, with the car’s own headlamps, position lights and tail lamps switched on. The
  // darkest one, and everything in it turns blue.
  lamps: () => ({
    tone: 'dark',
    studio: {
      dome: { at: [0, 0.2, 0.6, 1], tones: [['#4a6494', 0.05], ['#5f86c4', 0.14], ['#4a6ba0', 0.08], 0.015] },
      panels: [
        sky(2.6, { colour: '#a9c6f2', soft: 0.5 }),
        {
          at: [4.8, 1.4, -1.6],
          size: [6, 0.4],
          aim: [0, 0.7, 0],
          power: 3.6,
          colour: '#9fc0f0',
          soft: 0.15,
        },
        {
          at: [-4.8, 1.4, 0.4],
          size: [5, 0.3],
          aim: [0, 0.7, 0],
          power: 1.6,
          colour: '#9fc0f0',
          soft: 0.15,
        },
      ],
      key: { from: [1, 5, -4], power: 1.4, colour: '#9dbcf0', softness: 0.6 },
      gain: [1.6, 0.15],
      parts: { gain: 1.8, rim: ['#a9c8ff', 0.8] },
      bounce: ['#5f7fb0', 0.03],
      floor: {
        near: '#1a2230',
        far: '#0a0e16',
        wall: '#090d15',
        top: '#05070d',
        pool: [0, 0, 1, 5.5],
        shade: 0.4,
        gloss: { head: 0.2, blur: 0.08, fade: 0.5 },
      },
      lamps: { head: 90, day: 40, tail: 9 },
    },
    finish: { exposure: 1.3, bloom: 0.2, vignette: 0.25 },
    shell: '#a9c4ee',
  }),

  // A frame of a comic: strong colours and hard-edged blue shade, in front of a pale sky.
  cel: () => ({
    tone: 'light',
    // One hard light, and slim ones that leave clean streaks along the bodywork and across the windscreen.
    studio: {
      dome: { at: [-0.02, 0.06, 0.4, 0.9], tones: [0.12, 1.4, 0.5, 0.3] },
      panels: [
        { at: [-1.1, 3.4, -2.6], size: [0.35, 7], aim: [-1.1, 0, -2.6], power: 6, soft: 0.02 },
        { at: [1.0, 3.4, -2.6], size: [0.16, 7], aim: [1.0, 0, -2.6], power: 6, soft: 0.02 },
        side(-4.8, 6, { size: [6.5, 0.3], soft: 0.02 }),
        side(4.8, 6, { size: [6.5, 0.3], soft: 0.02 }),
      ],
      key: { from: [-3.2, 4.6, 2.6], power: 1, softness: 0.015 },
      bounce: 0.16,
      overhead: 0.35,
    },
    drawing: {
      colours: { lift: 0.5, greys: 0.78, strength: 1.2, paint: '#12875a' },
      chosen: '#2f8fe6',
      glass: ['#bfe6f5', 0.3],
      covers: 0.5,
      shade: {
        steps: [0.5, 0.16],
        mid: '#8f93d6',
        deep: '#55579c',
        bright: { from: 0.86, colour: '#fff2c4', strength: 0.5 },
      },
      gleam: { from: 1.5, paint: 1, metal: 0.8, glass: 1 },
      line: { colour: '#1b1a3a', outer: 1.15, inner: 0.65, open: 0.4, crease: 0.32, pressure: 0.35 },
      scene: {
        near: '#f3f9fc',
        far: '#c3dfee',
        cast: { colour: '#8792c4', strength: 0.75 },
      },
    },
    shell: '#3a4a86',
  }),
};
