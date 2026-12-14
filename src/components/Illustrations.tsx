// Illustrations are PNGs in public/art/illustrations/ (480×360, 4:3). Replace a file to change one.
// The original vector drawings are in src/art-source/ (`npm run art` regenerates missing PNGs).
import { artUrl } from '../lib/art'

function Art({ file, label, className = '' }: { file: string; label: string; className?: string }) {
  return <img className={`illustration ${className}`} src={artUrl(`illustrations/${file}.png`)} alt={label} draggable={false} />
}

/** Empty watchlist: an empty popcorn bucket. */
export const PopcornArt = () => <Art file="popcorn" label="An empty popcorn bucket" />
/** Empty watched history: a ticket stub. */
export const TicketArt = () => <Art file="ticket" label="A ticket stub" />
/** Search: a magnifying glass over a film strip. */
export const SearchArt = () => <Art file="search" label="A magnifying glass" />
/** Random picker: two dice. */
export const DiceArt = () => <Art file="dice" label="Two dice" />
/** Offline / error: a cloud with an unplugged cable. */
export const CloudArt = ({ label = 'A sleepy cloud' }: { label?: string }) => <Art file="cloud" label={label} />
/** Watch header: clapperboard (decorative). */
export const ClapperArt = () => <Art file="clapper" label="" className="clapper-art" />
/** Food places: a steaming noodle bowl. */
export const BowlArt = ({ label = 'A noodle bowl' }: { label?: string }) => <Art file="bowl" label={label} />
/** Date ideas: a jar of folded notes. */
export const CalendarArt = ({ label = 'A calendar page' }: { label?: string }) => <Art file="calendar" label={label} />

export const ChecklistArt = ({ label = 'A clipboard checklist' }: { label?: string }) => <Art file="checklist" label={label} />

export const ReceiptArt = ({ label = 'A receipt and a coin' }: { label?: string }) => <Art file="receipt" label={label} />

export const PiggyArt = ({ label = 'A piggy bank with a coin' }: { label?: string }) => <Art file="piggy" label={label} />

export const RenovationArt = ({ label = 'A paint roller by a little house' }: { label?: string }) => <Art file="renovation" label={label} />

export const AlbumArt = ({ label = 'Two instant photos and a heart' }: { label?: string }) => <Art file="album" label={label} />

export const JarArt = ({ label = 'A jar of date ideas' }: { label?: string }) => <Art file="jar" label={label} />

/** Loading: three bouncing kernels (CSS animation, not an image). */
export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="kernel" />
      <span className="kernel" />
      <span className="kernel" />
      <span className="sr-only">{label}…</span>
    </div>
  )
}
