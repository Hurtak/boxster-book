import * as THREE from 'three';
import { drawnAs } from '../../../../interactive/models/boxster/surfaces.ts';

/** What the parts below the cloth are made of. */
export function mechanismFinishes() {
  const plain = (name: string, color: string, metalness: number, roughness: number) =>
    new THREE.MeshStandardMaterial({ name, color, metalness, roughness, side: THREE.DoubleSide });
  return {
    coated: plain('Black coated roof frame', '#454c51', 0.25, 0.46),
    satin: plain('Satin roof frame covers', '#4b4f52', 0.1, 0.5),
    cast: plain('Cast aluminium links', '#a3a9ac', 0.72, 0.38),
    bright: plain('Bright steel', '#c4c8ca', 0.82, 0.27),
    silver: plain('Satin silver latch', '#c9c6bd', 0.3, 0.42),
    lettering: Object.assign(plain('Lettering on the latch', '#e4e4df', 0, 0.6), drawnAs('lettering')),
    zinc: plain('Zinc plated fasteners', '#a99f80', 0.75, 0.36),
    sheet: plain('Zinc plated sheet', '#a8adb0', 0.7, 0.42),
    cable: plain('Steel wires', '#9aa1a5', 0.8, 0.35),
    moulded: plain('Black moulded parts', '#33383b', 0.05, 0.58),
    socket: plain('White ball sockets', '#dedacd', 0, 0.55),
    rubber: plain('Roof bushes', '#15181a', 0, 0.85),
    sheath: plain('Flexible shaft covers', '#23292c', 0.05, 0.62),
    primer: plain('Primed body', '#6b6f64', 0.05, 0.72),
    carpet: plain('Compartment carpet', '#9c7c5e', 0, 1),
    webbing: plain('Elastic straps', '#202428', 0, 0.95),
    dark: plain('Openings in the roof frame', '#08090a', 0, 0.9),
    lining: plain('Headlining', '#6a6b70', 0, 0.97),
    stitch: plain('Headlining seams', '#3f4044', 0, 0.95),
    piping: plain('Headlining piping', '#4b4c51', 0, 0.8),
  };
}
export type MechanismFinishes = ReturnType<typeof mechanismFinishes>;
