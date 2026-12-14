// Everything `npm run art` renders. Each entry: output path under public/art/, size in px, and the SVG.
import type { ReactElement } from 'react'
import { AlbumArt, BowlArt, CalendarArt, ChecklistArt, ClapperArt, CloudArt, DiceArt, JarArt, PiggyArt, PopcornArt, ReceiptArt, RenovationArt, SearchArt, TicketArt } from './Illustrations'
import { AVATARS, AvatarSvg } from './PixelAvatar'
import { HeartSvg, PixelStarSvg, SparkleSvg, TapeSvg } from './Decor'
import { AppIconSvg, LogoSvg } from './Logo'

export interface ArtItem {
  file: string
  width: number
  height: number
  /** Nearest-neighbour scaling for pixel art. */
  pixel?: boolean
  svg: ReactElement | string
}

const SUN = '#d6b874'
const PINK = '#c9908f'
const MINT = '#86a897'

// Paper grain tile (feTurbulence noise), the page background texture.
const GRAIN = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .55 0 0 0 0 .45 0 0 0 0 .3 0 0 0 .05 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`

export const ART: ArtItem[] = [
  { file: 'illustrations/popcorn.png', width: 480, height: 360, svg: <PopcornArt /> },
  { file: 'illustrations/ticket.png', width: 480, height: 360, svg: <TicketArt /> },
  { file: 'illustrations/search.png', width: 480, height: 360, svg: <SearchArt /> },
  { file: 'illustrations/dice.png', width: 480, height: 360, svg: <DiceArt /> },
  { file: 'illustrations/cloud.png', width: 480, height: 360, svg: <CloudArt /> },
  { file: 'illustrations/bowl.png', width: 480, height: 360, svg: <BowlArt /> },
  { file: 'illustrations/jar.png', width: 480, height: 360, svg: <JarArt /> },
  { file: 'illustrations/checklist.png', width: 480, height: 360, svg: <ChecklistArt /> },
  { file: 'illustrations/calendar.png', width: 480, height: 360, svg: <CalendarArt /> },
  { file: 'illustrations/renovation.png', width: 480, height: 360, svg: <RenovationArt /> },
  { file: 'illustrations/receipt.png', width: 480, height: 360, svg: <ReceiptArt /> },
  { file: 'illustrations/piggy.png', width: 480, height: 360, svg: <PiggyArt /> },
  { file: 'illustrations/album.png', width: 480, height: 360, svg: <AlbumArt /> },
  { file: 'illustrations/clapper.png', width: 360, height: 300, svg: <ClapperArt /> },
  ...Object.keys(AVATARS).map((k) => ({ file: `avatars/${k}.png`, width: 128, height: 128, svg: <AvatarSvg avatar={k} /> })),
  { file: 'decor/sparkle.png', width: 96, height: 96, svg: <SparkleSvg color={SUN} /> },
  { file: 'decor/sparkle-pink.png', width: 96, height: 96, svg: <SparkleSvg color={PINK} /> },
  { file: 'decor/heart.png', width: 96, height: 96, svg: <HeartSvg color={PINK} /> },
  { file: 'decor/pixel-star.png', width: 80, height: 80, pixel: true, svg: <PixelStarSvg color={MINT} /> },
  { file: 'decor/tape.png', width: 288, height: 78, svg: <TapeSvg color={SUN} opacity={0.5} /> },
  { file: 'decor/tape-mint.png', width: 288, height: 78, svg: <TapeSvg color="#e5ede8" opacity={1} /> },
  { file: 'logo.png', width: 256, height: 256, svg: <LogoSvg /> },
  { file: 'app-icon.png', width: 1024, height: 1024, svg: <AppIconSvg /> },
  { file: 'textures/paper-grain.png', width: 160, height: 160, svg: GRAIN },
]
