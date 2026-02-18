import type { ComponentType } from 'react';
import { lazy } from 'react';

/** Generator ID – must match keys in GENERATOR_PAGES */
export type GeneratorId = keyof typeof GENERATOR_PAGES;

/** Display metadata for each generator (used on Home page) – kept here to avoid loading heavy charatData on initial load */
export const GENERATOR_META: Record<GeneratorId, { name: string; description: string }> = {
  chibi: {
    name: 'Chibi Avatar',
    description: 'Cute, compact chibi characters with mix-and-match parts and full color control.',
  },
  bigbang: {
    name: 'Big Bang Avatar',
    description: 'Avatars inspired by the Big Bang Theory aesthetic.',
  },
  mono: {
    name: 'Mono Avatar',
    description: 'Clean, minimalist avatars from the Mono series.',
  },
  genesis: {
    name: 'Genesis Avatar',
    description: 'Classic Genesis-style avatars with layered customization.',
  },
  genesis2: {
    name: 'Genesis v2 Avatar',
    description: 'Refined Genesis v2 with expanded parts and styling options.',
  },
  dressup: {
    name: 'Dressup Avatar',
    description: 'Dressup series avatars with outfit and accessory options.',
  },
  dressup2: {
    name: 'Dressup v2 Avatar',
    description: 'Dressup v2 with more outfits and customization choices.',
  },
  profile: {
    name: 'Profile Avatar',
    description: 'Compact avatars designed for profile pictures and social icons.',
  },
  front: {
    name: 'Front Avatar',
    description: 'Full-front avatars for headers, banners, and landing pages.',
  },
  front2: {
    name: 'Front v2 Avatar',
    description: 'Updated front-facing avatars with more parts and poses.',
  },
  origin: {
    name: 'Origin Avatar',
    description: 'The original Charat style – timeless parts and classic looks.',
  },
  blanc: {
    name: 'Blanc Avatar',
    description: 'Blanc series: soft, light-toned characters with elegant options.',
  },
  rouge: {
    name: 'Rouge Avatar',
    description: 'Rouge series: warm, vibrant characters with bold styling.',
  },
  jakigan: {
    name: 'Jakigan Avatar',
    description: 'Jakigan series: expressive characters with distinctive features.',
  },
  ushiro: {
    name: 'Ushiro Avatar',
    description: 'Ushiro series: back-view and side-angle character designs.',
  },
  bowl: {
    name: 'Bowl Avatar',
    description: 'Bowl series avatars with mix-and-match parts and full color control.',
  },
  dash: {
    name: 'Dash Avatar',
    description: 'Dash series avatars with mix-and-match parts and full color control.',
  },
  kawaii: {
    name: 'Kawaii Avatar',
    description: 'Cute kawaii-style avatars with mix-and-match parts and full color control.',
  },
  kawaii2: {
    name: 'Kawaii v2 Avatar',
    description: 'Kawaii v2 series avatars with expanded parts and customization options.',
  },
  nyanko: {
    name: 'Nyanko Avatar',
    description: 'Cute cat-style Nyanko avatars with mix-and-match parts and full color control.',
  },
};

/**
 * Lazy-loaded page components for code splitting.
 * Each avatar generator is loaded only when its route is visited.
 */
export const GENERATOR_PAGES: Record<string, ComponentType> = {
  chibi: lazy(() => import('./ChibiCreator').then((m) => ({ default: m.ChibiCreator }))),
  bigbang: lazy(() => import('./BigBangCreator').then((m) => ({ default: m.BigBangCreator }))),
  mono: lazy(() => import('./MonoCreator').then((m) => ({ default: m.MonoCreator }))),
  genesis: lazy(() => import('./GenesisCreator').then((m) => ({ default: m.GenesisCreator }))),
  genesis2: lazy(() => import('./Genesis2Creator').then((m) => ({ default: m.Genesis2Creator }))),
  dressup: lazy(() => import('./DressupCreator').then((m) => ({ default: m.DressupCreator }))),
  dressup2: lazy(() => import('./Dressup2Creator').then((m) => ({ default: m.Dressup2Creator }))),
  profile: lazy(() => import('./ProfileCreator').then((m) => ({ default: m.ProfileCreator }))),
  front: lazy(() => import('./FrontCreator').then((m) => ({ default: m.FrontCreator }))),
  front2: lazy(() => import('./Front2Creator').then((m) => ({ default: m.Front2Creator }))),
  origin: lazy(() => import('./OriginCreator').then((m) => ({ default: m.OriginCreator }))),
  blanc: lazy(() => import('./BlancCreator').then((m) => ({ default: m.BlancCreator }))),
  rouge: lazy(() => import('./RougeCreator').then((m) => ({ default: m.RougeCreator }))),
  jakigan: lazy(() => import('./JakiganCreator').then((m) => ({ default: m.JakiganCreator }))),
  ushiro: lazy(() => import('./UshiroCreator').then((m) => ({ default: m.UshiroCreator }))),
  bowl: lazy(() => import('./BowlCreator').then((m) => ({ default: m.BowlCreator }))),
  dash: lazy(() => import('./DashCreator').then((m) => ({ default: m.DashCreator }))),
  kawaii: lazy(() => import('./KawaiiCreator').then((m) => ({ default: m.KawaiiCreator }))),
  kawaii2: lazy(() => import('./Kawaii2Creator').then((m) => ({ default: m.Kawaii2Creator }))),
  nyanko: lazy(() => import('./NyankoCreator').then((m) => ({ default: m.NyankoCreator }))),
};

/** Fallback shown while a generator page is loading */
export const PageLoader = () => (
  <div className="flex min-h-[50vh] items-center justify-center">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-current border-t-transparent" />
  </div>
);

/** Generator IDs available for Home list and routing */
export const getAvailableGeneratorIds = (): string[] => Object.keys(GENERATOR_PAGES);
