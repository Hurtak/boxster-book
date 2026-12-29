type Vector = [number, number, number];
export type Theme = 'light' | 'dark';
/** A grey level, or a colour with a level. */
export type Tone = number | [string, number];

/** A light source with straight edges. Rig space: x right, y up, z towards the viewer, metres. */
export interface Panel {
  at: Vector;
  /** Width and height. */
  size: [number, number];
  /** Point it faces. */
  aim: Vector;
  power: number;
  colour?: string;
  /** Width of the soft edge, metres. */
  soft: number;
}

interface Beam {
  /** Direction the light comes from, rig space. */
  from: Vector;
  power: number;
  colour?: string;
}

interface Studio {
  /** Radiance of the room around the car, from below the horizon to overhead. */
  dome: { at: [number, number, number, number]; tones: [Tone, Tone, Tone, Tone] };
  panels: Panel[];
  key: Beam & {
    /** Size of the source as seen from the car: penumbra per metre of distance. */
    softness: number;
  };
  rim?: Beam;
  /** Gain of the room on matt surfaces, and of the beams' own highlights. */
  gain?: [number, number];
  /** What the bodywork sees when it looks at the floor. */
  bounce: Tone;
  /** What casts the shade on the floor: 0 an even sky, 1 one large light overhead. */
  overhead?: number;
  /** The floor and the wall behind it, in the colours to be seen on the page. A drawing has its own scene instead. */
  floor?: {
    near: string;
    far: string;
    wall: string;
    top?: string;
    /** Centre (right, towards viewer), radius where the falloff begins and ends. */
    pool: [number, number, number, number];
    /** Distance of the wall behind the middle of the car. */
    back?: number;
    /** Heights between which the wall reaches its top colour. */
    rise?: [number, number];
    /** Colour of the floor in full shadow, as a fraction of the lit floor. */
    shade: Tone;
    /** Polish: the share it reflects seen from straight above, and how reflections blur and fade with height. */
    gloss?: { head: number; blur: number; fade: number };
    /** Puts the car on its own full-size drawing. */
    plan?: {
      /** Colour of the lines. */
      colour: string;
      /** How much is left of the lines, from 0 to 1, once the car is open and once its parts are apart. */
      open: number;
      apart: number;
    };
    grain?: number;
  };
  /** Brightness of the car's own lamps, which then also light the floor. */
  lamps?: { head: number; day: number; tail: number };
  /** Extra light on the chapter's parts: more of the room, and an edge light from above. */
  parts?: { gain: number; rim: Tone };
}

export interface Finish {
  exposure?: number;
  contrast?: number;
  bloom?: number;
  vignette?: number;
}

/** The model's own colours, made simpler and stronger. */
interface Colours {
  /** Power that lightens dark colours: 1 leaves them as they are, 0.5 makes them much lighter. */
  lift: number;
  /** The same for greys, so that tyres can stay dark. */
  greys: number;
  /** 1 leaves colours as strong as they are, 0 makes them grey. */
  strength: number;
  /** The car's paint, in place of its own. */
  paint: string;
}

/** Flat colours, shade in steps, and a line around everything. */
export interface Drawing {
  colours: Colours;
  /** Colour of the chosen part. */
  chosen: string;
  /** Colour of the windows, and how much they cover. */
  glass: [string, number];
  /** How much the lamp covers hide of what is behind them. */
  covers: number;
  shade: {
    /** Light, from 0 to 1, below which a surface is in shade and in deep shade. */
    steps: [number, number];
    /** What the colour is multiplied by in each of them. */
    mid: string;
    deep: string;
    /** Where there is more light than this, some of this colour is added. */
    bright: { from: number; colour: string; strength: number };
  };
  /** Highlights: how bright a reflection has to be, and their strength on paint, metal and glass. */
  gleam: { from: number; paint: number; metal: number; glass: number };
  line: {
    colour: string;
    /** Radii in CSS pixels: around things, within them, and of the car once it is open. */
    outer: number;
    inner: number;
    open: number;
    /** How sharply a surface has to turn to get a line, 0 to 1. */
    crease: number;
    /** How much the lines swell and thin. */
    pressure: number;
  };
  /** What is behind the car and under it: one colour at the bottom of the picture, another at the top. */
  scene: {
    near: string;
    far: string;
    /** The car's shadow. */
    cast: { colour: string; strength: number };
  };
}

export interface Look {
  /** Whether numbers, leaders and links are laid over a light or a dark picture. */
  tone: Theme;
  studio: Studio;
  /** Draws the picture. Without a drawing, it is developed like a photograph. */
  drawing?: Drawing;
  finish?: Finish;
  /** Colour of the car's body once the figure has opened it: a clear shell, or its outline in a drawing. */
  shell: string;
}
