// Docs (Google Docs shared with chosen members) + newcomer training (30-day roadmap, training documents).
// Tables: docs, training_steps, training_done  (SQL: docs-training.sql)
import { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabase'
import { useC } from './App.jsx'

// ---------- helpers ----------
const todayPK = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' })
export const dayOf = (m) => (m?.joined_at ? Math.floor((new Date(todayPK()) - new Date(String(m.joined_at).slice(0, 10))) / 864e5) + 1 : null)
export const isNewcomer = (m) => { const d = dayOf(m); return d != null && d <= 30 }
const sid = (x) => String(x)

const gid = (u, re) => (u || '').match(re)?.[1]
export function kindOf(u) {
  if (/docs\.google\.com\/document\/d\//.test(u)) return { kind: 'doc', label: 'Google Docs', icon: '📄' }
  if (/docs\.google\.com\/spreadsheets\/d\//.test(u)) return { kind: 'sheet', label: 'Google Sheets', icon: '📗' }
  if (/docs\.google\.com\/presentation\/d\//.test(u)) return { kind: 'slides', label: 'Google Slides', icon: '📙' }
  if (/drive\.google\.com\/file\/d\//.test(u)) return { kind: 'file', label: 'Google Drive', icon: '📁' }
  return null
}
function embedUrl(u, edit) {
  const k = kindOf(u)?.kind
  if (k === 'doc') return `https://docs.google.com/document/d/${gid(u, /document\/d\/([^/?#]+)/)}/${edit ? 'edit' : 'preview'}`
  if (k === 'sheet') { const id = gid(u, /spreadsheets\/d\/([^/?#]+)/); return edit ? `https://docs.google.com/spreadsheets/d/${id}/edit?rm=minimal` : `https://docs.google.com/spreadsheets/d/${id}/htmlview?widget=true&headers=false` }
  if (k === 'slides') return `https://docs.google.com/presentation/d/${gid(u, /presentation\/d\/([^/?#]+)/)}/${edit ? 'edit' : 'embed'}`
  if (k === 'file') return `https://drive.google.com/file/d/${gid(u, /file\/d\/([^/?#]+)/)}/preview`
  return null
}

// What this user can see. Admin: everything. Others: docs shared with them; training docs also for team leads,
// managers, and every newcomer when "all newcomers" is on.
export function visibleDocs(all, user, me, section) {
  const list = (all || []).filter((d) => (d.section || 'docs') === section)
  if (user.isAdmin || (section === 'training' && user.isManager)) return list
  return list.filter((d) => (d.people || []).map(sid).includes(sid(user.id)) || (section === 'training' && (user.isTeamLead || (d.all_new && isNewcomer(me)))))
}

// Loads docs + this member's own row (joining date). Used by the dashboards to decide which tabs to show.
export function useExtras(user) {
  const [st, setSt] = useState({ docs: [], me: null, ready: false })
  const load = useCallback(async () => {
    const [{ data: docs, error }, { data: me }] = await Promise.all([
      supabase.from('docs').select('*').order('created_at'),
      supabase.from('members').select('id, joined_at').eq('id', user.id).maybeSingle(),
    ])
    setSt({ docs: error ? [] : docs || [], me: me || null, ready: true })
  }, [user.id])
  useEffect(() => { load() }, [load])
  return { ...st, reload: load,
    docsTab: visibleDocs(st.docs, user, st.me, 'docs').length > 0,
    trainingTab: !user.isAdmin && isNewcomer(st.me) }
}

// ---------- small UI bits ----------
const card = (C) => ({ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12 })
const btn = (C, kind) => ({ background: kind === 'pr' ? C.primary : 'transparent', color: kind === 'pr' ? '#fff' : kind === 'no' ? C.danger : C.text, border: kind === 'pr' ? 'none' : `1px solid ${C.border}`, padding: '7px 14px', borderRadius: 8, fontSize: 13, cursor: 'pointer', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 })
const inp = (C) => ({ width: '100%', padding: '9px 12px', borderRadius: 8, border: `1px solid ${C.border}`, background: C.bg, color: C.text, fontSize: 13, boxSizing: 'border-box' })
const lab = (C) => ({ display: 'block', color: C.textMuted, fontSize: 12, fontWeight: 600, margin: '12px 0 4px' })

function Modal({ title, onClose, children }) {
  const C = useC()
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ ...card(C), width: 560, maxWidth: '100%', maxHeight: '92vh', overflowY: 'auto', padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h3 style={{ color: C.text, margin: 0, fontSize: 17 }}>{title}</h3><button onClick={onClose} style={{ ...btn(C), border: 'none', fontSize: 18 }}>×</button></div>
        {children}
      </div>
    </div>
  )
}

function MemberPicker({ members, value, onChange }) {
  const C = useC()
  const [q, setQ] = useState('')
  const list = members.filter((m) => (m.name || '').toLowerCase().includes(q.toLowerCase()))
  const v = value.map(sid)
  const toggle = (id) => onChange(v.includes(sid(id)) ? v.filter((x) => x !== sid(id)) : [...v, sid(id)])
  return (
    <div style={{ ...card(C), maxHeight: 240, overflowY: 'auto' }}>
      <div style={{ display: 'flex', gap: 6, padding: 8, position: 'sticky', top: 0, background: C.surface, borderBottom: `1px solid ${C.border}` }}>
        <input placeholder="Search name…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...inp(C), padding: '6px 10px' }} />
        <button onClick={() => onChange([])} style={btn(C)}>Clear</button>
      </div>
      {list.map((m) => <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', color: C.text, fontSize: 13, cursor: 'pointer' }}>
        <input type="checkbox" checked={v.includes(sid(m.id))} onChange={() => toggle(m.id)} />{m.name}<span style={{ color: C.textLight, fontSize: 11 }}>{m.role}</span></label>)}
    </div>
  )
}

// ============ DOCS PAGE (also used for training documents) ============
export function DocsPage({ user, section = 'docs', compact = false }) {
  const C = useC()
  const [all, setAll] = useState([]), [me, setMe] = useState(null), [members, setMembers] = useState([])
  const [open, setOpen] = useState(null), [form, setForm] = useState(null), [err, setErr] = useState('')
  const boss = user.isAdmin || (section === 'training' && user.isManager)
  const load = useCallback(async () => {
    const [d, m, mine] = await Promise.all([
      supabase.from('docs').select('*').order('created_at'),
      boss ? supabase.from('members').select('id, name, role, joined_at').eq('is_admin', false).order('name') : Promise.resolve({ data: [] }),
      supabase.from('members').select('id, joined_at').eq('id', user.id).maybeSingle(),
    ])
    if (d.error) setErr(/does not exist|schema cache/i.test(d.error.message) ? 'The docs table is not in the database yet (run docs-training.sql once).' : d.error.message)
    setAll(d.data || []); setMembers(m.data || []); setMe(mine.data || null)
  }, [boss, user.id])
  useEffect(() => { load() }, [load])
  const list = visibleDocs(all, user, me, section)
  const cur = list.find((x) => x.id === open) || list[0] || null
  const edit = cur && (boss || cur.can_edit)
  const src = cur && embedUrl(cur.url, edit)
  const k = cur && kindOf(cur.url)
  const T = section === 'training'
    ? { title: '🎓 Training documents', add: '+ Add training doc', hint: 'Documents newcomers read (rules, how-tos, daily notes). Tick "Newcomers can edit" when they should update it themselves.', other: 'Your training documents.' }
    : { title: '📄 Docs', add: '+ Add doc', hint: 'Add a Google Doc and pick exactly who can see it. Nobody else sees it.', other: 'Docs the admin shared with you.' }
  const remove = async (d) => { if (!confirm(`Remove "${d.title}" from TeamHub? (The Google document itself is not deleted.)`)) return; await supabase.from('docs').delete().eq('id', d.id); setOpen(null); load() }
  const who = (d) => boss ? [T && section === 'training' && d.all_new && 'all newcomers', (d.people || []).length && `${(d.people || []).length} people`].filter(Boolean).join(' + ') || 'only you' : d.can_edit ? '✏️ you can edit' : '👁 view only'

  if (compact && !list.length) return null
  return (
    <div style={{ marginTop: compact ? 24 : 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
        <div><h2 style={{ color: C.text, fontSize: compact ? 17 : 20, fontWeight: 700, margin: 0 }}>{T.title}</h2><p style={{ color: C.textMuted, fontSize: 13, margin: '4px 0 0' }}>{boss ? T.hint : T.other}</p></div>
        {boss && <button style={btn(C, 'pr')} onClick={() => setForm({ title: '', url: '', people: [], note: '', section, all_new: section === 'training', can_edit: false })}>{T.add}</button>}
      </div>
      {err && <div style={{ background: C.warningLight, color: C.warning, border: `1px solid ${C.warning}`, borderRadius: 10, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>{err}</div>}
      {boss && section === 'docs' && <div style={{ background: C.warningLight, color: C.warning, borderRadius: 10, padding: '8px 12px', fontSize: 12, marginBottom: 12 }}>Important: in Google, share a private doc (like passwords) only with the people's Gmail — not "Anyone with the link". Then the link alone opens nothing.</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px,260px) minmax(0,1fr)', gap: 12, alignItems: 'start' }}>
        <div style={card(C)}>
          {list.map((d) => <button key={d.id} onClick={() => setOpen(d.id)} style={{ display: 'flex', gap: 10, width: '100%', textAlign: 'left', padding: '12px 14px', border: 'none', borderBottom: `1px solid ${C.border}`, background: cur?.id === d.id ? C.primaryLight : 'transparent', cursor: 'pointer', borderRadius: 0 }}>
            <span style={{ fontSize: 18 }}>{kindOf(d.url)?.icon || '🔗'}</span>
            <span style={{ minWidth: 0 }}><b style={{ display: 'block', color: cur?.id === d.id ? C.primary : C.text, fontSize: 13 }}>{d.title}</b><span style={{ color: C.textLight, fontSize: 11 }}>{who(d)}</span></span></button>)}
          {!list.length && <p style={{ color: C.textMuted, fontSize: 13, padding: 16, margin: 0 }}>Nothing here yet.{boss ? ` Click "${T.add.slice(2)}".` : ''}</p>}
        </div>
        {cur ? <div style={card(C)}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '12px 16px', borderBottom: `1px solid ${C.border}`, flexWrap: 'wrap' }}>
            <b style={{ color: C.text, fontSize: 15 }}>{k?.icon || '🔗'} {cur.title}</b>
            <span style={{ display: 'flex', gap: 6 }}>
              <a href={cur.url} target="_blank" rel="noreferrer" style={btn(C)}>↗ Open in {k?.label || 'new tab'}</a>
              {boss && <><button style={btn(C)} onClick={() => setForm(cur)}>✏️ Edit</button><button style={btn(C, 'no')} onClick={() => remove(cur)}>✕</button></>}
            </span>
          </div>
          {!boss && <p style={{ color: C.textMuted, fontSize: 12, margin: 0, padding: '8px 16px 0' }}>{cur.can_edit ? `✏️ You can update this document — type right here, it saves by itself. If it asks you to sign in, use "Open in ${k?.label || 'new tab'}".` : '👁 View only.'}</p>}
          {cur.note && <p style={{ color: C.textMuted, fontSize: 13, margin: 0, padding: '8px 16px 0' }}>{cur.note}</p>}
          <div style={{ marginTop: 10, borderTop: `1px solid ${C.border}` }}>
            {src ? <iframe title={cur.title} src={src} style={{ width: '100%', height: '70vh', border: 0, display: 'block' }} allow="clipboard-read; clipboard-write" />
              : <p style={{ color: C.textMuted, padding: 30, textAlign: 'center' }}>This link is not a Google document — use "Open".</p>}
          </div>
        </div> : <div style={{ ...card(C), padding: 30, color: C.textMuted, textAlign: 'center' }}>Pick a document.</div>}
      </div>
      {form && <DocForm d={form} members={members} onClose={(saved) => { setForm(null); if (saved) { setOpen(saved); load() } }} />}
    </div>
  )
}

function DocForm({ d, members, onClose }) {
  const C = useC()
  const [f, setF] = useState({ ...d, people: (d.people || []).map(sid) })
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const training = f.section === 'training'
  const ok = Boolean(kindOf(f.url))
  const save = async () => {
    setBusy(true); setErr('')
    const row = { title: f.title.trim(), url: f.url.trim(), people: f.people, note: f.note || '', section: f.section || 'docs', all_new: Boolean(f.all_new), can_edit: Boolean(f.can_edit) }
    const r = d.id ? await supabase.from('docs').update(row).eq('id', d.id).select('id').single() : await supabase.from('docs').insert(row).select('id').single()
    setBusy(false)
    if (r.error) { setErr('Not saved: ' + r.error.message); return }
    onClose(r.data.id)
  }
  return (
    <Modal title={d.id ? 'Edit document' : training ? 'Add training document' : 'Add Google Doc'} onClose={() => onClose()}>
      <label style={lab(C)}>Name</label><input autoFocus style={inp(C)} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={training ? 'e.g. Week 1 — how we upload' : 'e.g. Account passwords'} />
      <label style={lab(C)}>Google link (Docs, Sheets, Slides or a Drive file)</label>
      <input style={{ ...inp(C), borderColor: f.url && !ok ? C.warning : C.border }} value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://docs.google.com/document/d/…" />
      {f.url && !ok && <p style={{ color: C.warning, fontSize: 12, margin: '4px 0 0' }}>This doesn't look like a Google Docs / Sheets / Slides link.</p>}
      {training && <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: C.text, fontSize: 13, marginTop: 12, cursor: 'pointer' }}><input type="checkbox" checked={Boolean(f.all_new)} onChange={(e) => setF({ ...f, all_new: e.target.checked })} />Every newcomer sees it <span style={{ color: C.textLight, fontSize: 12 }}>(first 30 days, by joining date)</span></label>}
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: C.text, fontSize: 13, marginTop: 8, cursor: 'pointer' }}><input type="checkbox" checked={Boolean(f.can_edit)} onChange={(e) => setF({ ...f, can_edit: e.target.checked })} />{training ? 'Newcomers can edit (update it themselves)' : 'They can edit it'}</label>
      {f.can_edit && <p style={{ color: C.textMuted, fontSize: 12, margin: '4px 0 0 24px' }}>Also in Google: Share → give them edit access.</p>}
      <label style={lab(C)}>{training ? 'Also these people' : 'Who can see it'} ({f.people.length} selected — admin always can)</label>
      <MemberPicker members={members} value={f.people} onChange={(people) => setF({ ...f, people })} />
      <label style={lab(C)}>Note (optional)</label><input style={inp(C)} value={f.note || ''} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder={training ? 'e.g. Read on day 1' : 'e.g. Ameer updates this'} />
      {err && <p style={{ color: C.danger, fontSize: 13 }}>{err}</p>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}><button style={btn(C)} onClick={() => onClose()}>Cancel</button><button style={btn(C, 'pr')} disabled={busy || !f.title.trim() || !f.url.trim()} onClick={save}>{busy ? 'Saving…' : d.id ? 'Save' : 'Add'}</button></div>
    </Modal>
  )
}

// ============ TRAINING ROADMAP ============
export const KIND = { watch: ['Watch', '▶', '#e5484d'], read: ['Read', '📖', '#3b82f6'], practice: ['Practice', '🛠', '#f97316'], meet: ['Meet', '👥', '#0ab4a8'], review: ['Review', '✔', '#7b68ee'] }
export const WEEKS = [[1, 5, 'Days 1–5', 'Basics & course'], [6, 10, 'Days 6–10', 'Accounts & uploads'], [11, 15, 'Days 11–15', 'Editing & decision'], [16, 30, 'Days 16–30', 'Run your accounts']]
export const DECISION_DAY = 15
const sortSteps = (s) => [...s].sort((a, b) => a.day_number - b.day_number || (a.sort_order || 0) - (b.sort_order || 0))

function useSteps(memberId) {
  const [st, setSt] = useState({ steps: [], done: [], err: '' })
  const load = useCallback(async () => {
    const [s, d] = await Promise.all([
      supabase.from('training_steps').select('*'),
      memberId ? supabase.from('training_done').select('*').eq('member_id', sid(memberId)) : supabase.from('training_done').select('*'),
    ])
    setSt({ steps: sortSteps(s.data || []), done: d.data || [], err: s.error ? (/does not exist|schema cache/i.test(s.error.message) ? 'The training tables are not in the database yet (run docs-training.sql once).' : s.error.message) : '' })
  }, [memberId])
  useEffect(() => { load() }, [load])
  return { ...st, reload: load }
}

// The newcomer's own path (also opened by admin from the board to verify steps)
export function TrainingPath({ user, member, onBack }) {
  const C = useC()
  const [row, setRow] = useState(null)
  useEffect(() => { if (!member) supabase.from('members').select('id, name, joined_at').eq('id', user.id).maybeSingle().then(({ data }) => setRow(data)) }, [member, user.id])
  const m = member || { ...user, ...(row || {}) }
  const day = Math.max(1, dayOf(m) || 1)
  const { steps, done, err, reload } = useSteps(m.id)
  const len = Math.max(DECISION_DAY, ...steps.map((s) => s.day_number))
  const cw = WEEKS.findIndex(([a, b]) => day >= a && day <= b)
  const [wk, setWk] = useState(cw < 0 ? 3 : cw)
  useEffect(() => { setWk(cw < 0 ? 3 : cw) }, [cw])
  const isDone = (s) => done.find((x) => sid(x.step_id) === sid(s.id))
  const self = sid(user.id) === sid(m.id)
  const toggle = async (s) => {
    const d = isDone(s)
    if (d) await supabase.from('training_done').delete().eq('id', d.id)
    else await supabase.from('training_done').insert({ member_id: sid(m.id), step_id: sid(s.id), verified_by: self ? null : user.name })
    reload()
  }
  const doneN = steps.filter(isDone).length, pct = Math.round((doneN / Math.max(1, steps.length)) * 100)
  const due = steps.filter((s) => s.day_number <= day && !isDone(s)).length
  const [a, b] = WEEKS[wk]
  const list = steps.filter((s) => s.day_number >= a && s.day_number <= b)
  return (
    <div>
      {onBack && <button style={{ ...btn(C), marginBottom: 12 }} onClick={onBack}>← Back</button>}
      {err && <div style={{ background: C.warningLight, color: C.warning, borderRadius: 10, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>{err}</div>}
      <div style={{ ...card(C), overflow: 'hidden' }}>
        <div style={{ background: `linear-gradient(135deg, ${C.primary}, ${C.purple})`, color: '#fff', padding: '18px 20px', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div><div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', opacity: .85 }}>{self ? 'MY TRAINING' : `TRAINING · ${m.name || ''}`}</div>
            <div style={{ fontSize: 20, fontWeight: 700, margin: '4px 0' }}>{day <= len ? `Day ${day} of ${len}` : `Roadmap finished · day ${day}`}</div>
            <div style={{ fontSize: 13, opacity: .9 }}>{day <= DECISION_DAY ? `Trial — decision on day ${DECISION_DAY}` : 'Training — you join your team on day 31'} · {due ? `${due} step${due > 1 ? 's' : ''} to clear` : 'up to date'}</div></div>
          <div style={{ textAlign: 'right' }}><div style={{ fontSize: 26, fontWeight: 800 }}>{pct}%</div><div style={{ fontSize: 12, opacity: .85 }}>{doneN}/{steps.length} steps</div></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', borderBottom: `1px solid ${C.border}` }}>
          {WEEKS.map(([s, e, l, sub], i) => { const wm = steps.filter((x) => x.day_number >= s && x.day_number <= e), wd = wm.filter(isDone).length
            return <button key={l} onClick={() => setWk(i)} style={{ padding: '10px 12px', border: 'none', borderBottom: `3px solid ${wk === i ? C.primary : 'transparent'}`, background: 'transparent', cursor: 'pointer', textAlign: 'left' }}>
              <b style={{ display: 'block', color: wk === i ? C.primary : C.text, fontSize: 13 }}>{l}{i === cw ? ' •' : ''}</b><span style={{ color: C.textMuted, fontSize: 11 }}>{sub} · {wd}/{wm.length}</span></button> })}
        </div>
        <div style={{ padding: '6px 16px 14px' }}>
          {list.map((s) => { const K = KIND[s.kind] || KIND.read, d = isDone(s), locked = s.day_number > day && !d, today = s.day_number === day
            return (
              <div key={s.id} style={{ display: 'flex', gap: 12, padding: '12px 0', borderBottom: `1px solid ${C.border}`, opacity: locked ? .55 : 1 }}>
                <span style={{ width: 28, height: 28, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: '#fff', background: d ? C.success : locked ? C.border : K[2] }}>{d ? '✓' : locked ? '🔒' : K[1]}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                    <div><div style={{ color: K[2], fontSize: 11, fontWeight: 700, letterSpacing: '.04em' }}>DAY {s.day_number} · {K[0].toUpperCase()}{s.minutes ? ` · ${s.minutes} MIN` : ''}{today ? ' · TODAY' : ''}</div>
                      <b style={{ color: C.text, fontSize: 14 }}>{s.title}</b></div>
                    {!locked && <button style={btn(C, d ? undefined : 'pr')} onClick={() => toggle(s)}>{d ? 'Undo' : self ? 'Mark done' : 'Verify done'}</button>}
                    {locked && <span style={{ color: C.textLight, fontSize: 11, whiteSpace: 'nowrap' }}>unlocks day {s.day_number}</span>}
                  </div>
                  {locked && <p style={{ color: C.textLight, fontSize: 12, margin: '6px 0 0' }}>🔒 Opens on day {s.day_number}.</p>}
                  {!locked && s.content && <p style={{ color: C.textMuted, fontSize: 13, margin: '6px 0 0', lineHeight: 1.5 }}>{s.content}</p>}
                  {!locked && !!(s.links || []).length && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{s.links.map((l, i) => <a key={i} href={l.url} target="_blank" rel="noreferrer" style={{ ...btn(C), fontSize: 12, padding: '5px 10px', color: /youtube/.test(l.url) ? '#e5484d' : C.primary }}>▶ {l.label}</a>)}</div>}
                  {d && <p style={{ color: C.textLight, fontSize: 11, margin: '6px 0 0' }}>Done {new Date(d.done_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}{d.verified_by ? ` · verified by ${d.verified_by}` : ''}</p>}
                </div>
              </div>) })}
          {!list.length && <p style={{ color: C.textMuted, fontSize: 13, padding: '12px 0' }}>No steps this week.</p>}
        </div>
      </div>
      {self && <p style={{ color: C.textMuted, fontSize: 12, margin: '12px 2px 0' }}>📊 Add your accounts on your team page in the menu (My Teams → your team → Add account).</p>}
      {self && <DocsPage user={user} section="training" compact />}
    </div>
  )
}

// Admin / manager: edit the 30-day track
export function TrainingEditor() {
  const C = useC()
  const { steps, err, reload } = useSteps(null)
  const [edit, setEdit] = useState(null)
  const totalMin = steps.reduce((s, x) => s + (x.minutes || 0), 0)
  const swap = async (s, dir) => { const same = steps.filter((x) => x.day_number === s.day_number), i = same.findIndex((x) => x.id === s.id), o = same[i + dir]; if (!o) return
    await Promise.all([supabase.from('training_steps').update({ sort_order: o.sort_order }).eq('id', s.id), supabase.from('training_steps').update({ sort_order: s.sort_order }).eq('id', o.id)]); reload() }
  const blank = (day) => ({ day_number: day, kind: 'watch', minutes: 30, title: '', content: '', links: [] })
  return (
    <div>
      {err && <div style={{ background: C.warningLight, color: C.warning, borderRadius: 10, padding: '10px 14px', fontSize: 13, marginBottom: 12 }}>{err}</div>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <p style={{ color: C.textMuted, fontSize: 13, margin: 0 }}>{steps.length} steps · {Math.round(totalMin / 60)}h of learning. Every newcomer follows this track; changes apply to everyone at once.</p>
        <button style={btn(C, 'pr')} onClick={() => setEdit(blank(1))}>+ Add step</button>
      </div>
      {WEEKS.map(([a, b, l, sub]) => { const wm = steps.filter((s) => s.day_number >= a && s.day_number <= b)
        return (
          <div key={l} style={{ ...card(C), marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: `1px solid ${C.border}` }}>
              <b style={{ color: C.text, fontSize: 14 }}>{l} <span style={{ color: C.textMuted, fontWeight: 400 }}>· days {a}–{b} · {sub}</span></b><button style={btn(C)} onClick={() => setEdit(blank(a))}>+ Add</button></div>
            {wm.map((s) => { const K = KIND[s.kind] || KIND.read
              return (
                <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 16px', borderBottom: `1px solid ${C.border}` }}>
                  <span style={{ background: C.bg, color: C.textMuted, fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 6, minWidth: 44, textAlign: 'center' }}>Day {s.day_number}</span>
                  <span style={{ width: 24, height: 24, borderRadius: '50%', background: K[2], color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11 }}>{K[1]}</span>
                  <div style={{ flex: 1, minWidth: 0 }}><b style={{ color: C.text, fontSize: 13 }}>{s.title}</b> <span style={{ color: C.textLight, fontSize: 11 }}>{K[0]}{s.minutes ? ` · ${s.minutes} min` : ''}{(s.links || []).length ? ` · ${s.links.length} link${s.links.length > 1 ? 's' : ''}` : ''}</span></div>
                  <button style={{ ...btn(C), padding: '4px 8px' }} title="Move up" onClick={() => swap(s, -1)}>↑</button>
                  <button style={{ ...btn(C), padding: '4px 8px' }} title="Move down" onClick={() => swap(s, 1)}>↓</button>
                  <button style={{ ...btn(C), padding: '4px 10px' }} onClick={() => setEdit(s)}>✏️ Edit</button>
                </div>) })}
            {!wm.length && <p style={{ color: C.textMuted, fontSize: 13, padding: '12px 16px', margin: 0 }}>No steps yet.</p>}
          </div>) })}
      {edit && <StepForm s={edit} count={steps.length} onClose={(changed) => { setEdit(null); if (changed) reload() }} />}
    </div>
  )
}

function StepForm({ s, count, onClose }) {
  const C = useC()
  const [f, setF] = useState({ ...s })
  const [links, setLinks] = useState((s.links || []).length ? s.links : [{ label: '', url: '' }])
  const [err, setErr] = useState('')
  const set = (k, v) => setF({ ...f, [k]: v })
  const save = async () => {
    const clean = links.filter((l) => l.url.trim()).map((l) => ({ label: l.label.trim() || 'Watch video', url: /^https?:\/\//.test(l.url.trim()) ? l.url.trim() : 'https://' + l.url.trim() }))
    const row = { day_number: Math.max(1, Math.min(30, Number(f.day_number) || 1)), kind: f.kind, minutes: Number(f.minutes) || 0, title: f.title.trim(), content: f.content || '', links: clean }
    const r = s.id ? await supabase.from('training_steps').update(row).eq('id', s.id) : await supabase.from('training_steps').insert({ ...row, sort_order: count + 1 })
    if (r.error) { setErr('Not saved: ' + r.error.message); return }
    onClose(true)
  }
  const del = async () => { if (!confirm(`Delete step "${s.title}"?`)) return; await supabase.from('training_done').delete().eq('step_id', sid(s.id)); await supabase.from('training_steps').delete().eq('id', s.id); onClose(true) }
  return (
    <Modal title={s.id ? 'Edit step' : 'New training step'} onClose={() => onClose()}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
        <div><label style={lab(C)}>Day (1–30)</label><input type="number" min="1" max="30" style={inp(C)} value={f.day_number} onChange={(e) => set('day_number', e.target.value)} /></div>
        <div><label style={lab(C)}>Type</label><select style={inp(C)} value={f.kind} onChange={(e) => set('kind', e.target.value)}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></div>
        <div><label style={lab(C)}>Minutes</label><input type="number" style={inp(C)} value={f.minutes} onChange={(e) => set('minutes', e.target.value)} /></div>
      </div>
      <label style={lab(C)}>Title</label><input autoFocus style={inp(C)} value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Editing basics in CapCut" />
      <label style={lab(C)}>Instructions</label><textarea style={{ ...inp(C), minHeight: 90, fontFamily: 'inherit' }} value={f.content || ''} onChange={(e) => set('content', e.target.value)} placeholder="What should he do, and what counts as done?" />
      <label style={lab(C)}>YouTube / learning links</label>
      {links.map((l, i) => <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
        <input style={inp(C)} placeholder="Label" value={l.label} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
        <input style={inp(C)} placeholder="https://youtube.com/watch?v=…" value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
        <button style={btn(C, 'no')} onClick={() => setLinks(links.filter((_, j) => j !== i))}>✕</button></div>)}
      <button style={btn(C)} onClick={() => setLinks([...links, { label: '', url: '' }])}>+ Add link</button>
      {err && <p style={{ color: C.danger, fontSize: 13 }}>{err}</p>}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>{s.id ? <button style={btn(C, 'no')} onClick={del}>Delete step</button> : <span />}
        <span style={{ display: 'flex', gap: 8 }}><button style={btn(C)} onClick={() => onClose()}>Cancel</button><button style={btn(C, 'pr')} disabled={!f.title.trim()} onClick={save}>Save step</button></span></div>
    </Modal>
  )
}

// progress of every newcomer (for the board cards)
export function useAllProgress() {
  const [p, setP] = useState({ steps: 0, done: {} })
  useEffect(() => { Promise.all([supabase.from('training_steps').select('id'), supabase.from('training_done').select('member_id')]).then(([s, d]) => {
    const done = {}; (d.data || []).forEach((x) => { done[x.member_id] = (done[x.member_id] || 0) + 1 }); setP({ steps: (s.data || []).length, done }) }) }, [])
  return p
}
