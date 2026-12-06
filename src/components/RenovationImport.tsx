import { useMemo, useRef, useState } from 'react'
import { FileUp } from 'lucide-react'
import { buildPlan, FIELDS, guessKind, guessMapping, personColumns, toTable, type CsvTable, type Mapping, type TableKind } from '../lib/renovationImport'
import { useRenovation } from '../state/Renovation'
import { useSession } from '../state/Session'
import { Dialog } from './Dialog'

const KINDS: { key: TableKind; label: string }[] = [
  { key: 'rooms', label: 'Rooms' },
  { key: 'items', label: 'Items' },
  { key: 'products', label: 'Products (options)' },
]

/**
 * Import from Airtable (or any spreadsheet): the Rooms, Items and Products tables as CSV files.
 * Nothing is sent anywhere until "Import"; the files are read on this device.
 */
export function ImportDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const reno = useRenovation()
  const { me, partner } = useSession()
  const fileInput = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<{ table: CsvTable; kind: TableKind | '' }[]>([])
  const [mapping, setMapping] = useState<Mapping | null>(null)
  const [people, setPeople] = useState<Record<string, string>>({})
  const [progress, setProgress] = useState<string | null>(null)
  const [result, setResult] = useState<string | null>(null)
  const [readError, setReadError] = useState<string | null>(null)

  const tables = useMemo(() => {
    const t: Partial<Record<TableKind, CsvTable>> = {}
    for (const f of files) if (f.kind) t[f.kind] = f.table
    return t
  }, [files])
  const persons = personColumns(tables.items)
  const personNames = [...new Set(persons.map((p) => p.person))]
  const plan = useMemo(() => (mapping && files.length ? buildPlan({ tables, mapping, people, existingRooms: reno.data.rooms }) : null), [tables, mapping, people, reno.data.rooms, files.length])
  const kindsTaken = files.map((f) => f.kind).filter(Boolean)
  const duplicateKind = kindsTaken.length !== new Set(kindsTaken).size

  const read = async (list: FileList | null) => {
    if (!list?.length) return
    setReadError(null)
    setResult(null)
    try {
      const loaded = await Promise.all([...list].map(async (f) => toTable(f.name, await f.text())))
      const next = loaded.map((table) => ({ table, kind: guessKind(table) ?? ('' as const) }))
      setFiles(next)
      const t: Partial<Record<TableKind, CsvTable>> = {}
      for (const f of next) if (f.kind) t[f.kind] = f.table
      setMapping(guessMapping(t))
      // Match "[Name]" columns to the two of you by display name; anything else waits for you to choose.
      const guess: Record<string, string> = {}
      for (const name of new Set(personColumns(t.items).map((p) => p.person))) {
        const hit = [me, partner].find((m) => m && m.displayName.trim().toLowerCase() === name.toLowerCase())
        guess[name] = hit?.userId ?? ''
      }
      setPeople(guess)
    } catch {
      setReadError('Those files couldn’t be read. Pick the CSV files Airtable downloaded.')
    }
  }

  const setKind = (i: number, kind: TableKind | '') => {
    const next = files.map((f, j) => (j === i ? { ...f, kind } : f))
    setFiles(next)
    const t: Partial<Record<TableKind, CsvTable>> = {}
    for (const f of next) if (f.kind) t[f.kind] = f.table
    setMapping(guessMapping(t))
  }

  const run = async () => {
    if (!plan) return
    setProgress('Starting…')
    const r = await reno.importBatch(plan.batch, plan.images, (done, total) => setProgress(total ? `Copying photos: ${done} of ${total}` : 'Saving…'))
    setProgress(null)
    if (r) {
      const b = plan.batch
      setResult(
        `Imported ${b.rooms.length} ${b.rooms.length === 1 ? 'room' : 'rooms'}, ${b.items.length} items and ${b.products.length} options.` +
          (r.photosSkipped ? ` ${r.photosSkipped} ${r.photosSkipped === 1 ? 'photo' : 'photos'} couldn’t be copied (Airtable’s photo links expire a few hours after the export); add them by hand or export again.` : ''),
      )
      setFiles([])
      setMapping(null)
    }
  }

  const busy = progress !== null
  const memberOptions = [me, partner].filter((m) => m !== null)

  return (
    <Dialog open={open} onClose={() => !busy && onClose()} title="Import from Airtable" className="dialog-place">
      <div className="place-form reno-import">
        {result ? (
          <p className="reno-import-done">{result}</p>
        ) : (
          <>
            <p className="muted">
              In Airtable, open each table (Rooms, Items, Products), choose <strong>Download CSV</strong> from the view’s menu, then pick all three files here. Use a view that shows every field. Import soon after downloading: Airtable’s photo links stop working after a few hours.
            </p>
            <div>
              <button className="btn" onClick={() => fileInput.current?.click()} disabled={busy}>
                <FileUp size={18} aria-hidden /> {files.length ? 'Pick other files' : 'Pick the CSV files'}
              </button>
              <input ref={fileInput} type="file" accept=".csv,text/csv" multiple hidden onChange={(e) => void read(e.target.files)} aria-label="CSV files" />
              {readError && <p className="form-error">{readError}</p>}
            </div>

            {files.length > 0 && mapping && (
              <>
                <section aria-label="Files">
                  <h3>Files</h3>
                  {files.map((f, i) => (
                    <label key={f.table.file} className="field inline reno-import-file">
                      <span>
                        {f.table.file} <span className="muted small">({f.table.rows.length} rows)</span>
                      </span>
                      <select value={f.kind} onChange={(e) => setKind(i, e.target.value as TableKind | '')} disabled={busy}>
                        <option value="">Don’t import</option>
                        {KINDS.map((k) => (
                          <option key={k.key} value={k.key}>
                            {k.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  {duplicateKind && <p className="form-error">Two files are set to the same table; only the last one is used.</p>}
                </section>

                {personNames.length > 0 && (
                  <section aria-label="People">
                    <h3>Whose notes are whose?</h3>
                    <p className="muted small">Columns like “Non-negotiable [Name]” become that person’s must-haves; “Wishlist [Name]” their nice-to-haves.</p>
                    {personNames.map((name) => (
                      <label key={name} className="field inline">
                        <span>[{name}]</span>
                        <select value={people[name] ?? ''} onChange={(e) => setPeople({ ...people, [name]: e.target.value })} disabled={busy}>
                          <option value="">Don’t import</option>
                          {memberOptions.map((m) => (
                            <option key={m.userId} value={m.userId}>
                              {m.displayName}
                              {m.userId === me?.userId ? ' (you)' : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </section>
                )}

                <details className="reno-import-columns">
                  <summary>Check which column is which</summary>
                  {KINDS.filter((k) => tables[k.key]).map((k) => (
                    <fieldset key={k.key}>
                      <legend>{k.label}</legend>
                      {FIELDS[k.key].map((f) => (
                        <label key={f.key} className="field inline">
                          <span>{f.label}</span>
                          <select
                            value={mapping[k.key][f.key] ?? -1}
                            onChange={(e) => setMapping({ ...mapping, [k.key]: { ...mapping[k.key], [f.key]: Number(e.target.value) } })}
                            disabled={busy}
                          >
                            <option value={-1}>— not imported —</option>
                            {tables[k.key]!.headers.map((h, i) => (
                              <option key={i} value={i}>
                                {h || `Column ${i + 1}`}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </fieldset>
                  ))}
                </details>

                {plan && (
                  <section aria-label="Preview" className="reno-import-preview">
                    <h3>What will be added</h3>
                    <ul>
                      <li>
                        {plan.batch.rooms.length} new {plan.batch.rooms.length === 1 ? 'room' : 'rooms'}
                        {plan.reusedRooms.length ? `, and items added to ${plan.reusedRooms.length} you already have (${plan.reusedRooms.join(', ')})` : ''}
                      </li>
                      <li>{plan.batch.items.length} items</li>
                      <li>
                        {plan.batch.products.length} options, {plan.images.size} with a photo
                      </li>
                      <li>{plan.batch.wants.length} sets of must-haves and nice-to-haves</li>
                    </ul>
                    {plan.warnings.length > 0 && (
                      <>
                        <h4>Check these</h4>
                        <ul className="reno-import-warnings">
                          {plan.warnings.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    <p className="muted small">Importing adds to what’s here; it doesn’t change or remove anything you already have.</p>
                  </section>
                )}
              </>
            )}
          </>
        )}
        <div className="row-end">
          {progress && <span className="muted small spacer-right" role="status">{progress}</span>}
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            {result ? 'Done' : 'Cancel'}
          </button>
          {!result && (
            <button className="btn primary" onClick={() => void run()} disabled={busy || !plan || (!plan.batch.rooms.length && !plan.batch.items.length) || !reno.online}>
              {busy ? 'Importing…' : 'Import'}
            </button>
          )}
        </div>
      </div>
    </Dialog>
  )
}
