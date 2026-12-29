// The looks a 3D figure can be drawn in. The book opens with the first one.
// settings.ts describes each one's light and finish.
export const looks = [
  { id: 'plan', name: 'On its drawing' },
  { id: 'white', name: 'White studio' },
  { id: 'lamps', name: 'Lamps on' },
  { id: 'cel', name: 'Comix' },
] as const satisfies readonly { id: string; name: string }[];

export type LookId = (typeof looks)[number]['id'];
export const isLook = (id: string | null | undefined): id is LookId => looks.some((look) => look.id === id);
