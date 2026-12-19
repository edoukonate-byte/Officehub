import { useCallback, useEffect, useState, FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Inbox, DoorOpen, UtensilsCrossed } from 'lucide-react'
import { supabase, formatDate } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthContext'
import Modal from '../../components/Modal'
import { t, tr } from '../../i18n'

interface Post { id: string; title: string; body: string; image_path: string | null; is_published: boolean; created_at: string }
const imgUrl = (path: string | null) => path ? supabase.storage.from('site-assets').getPublicUrl(path).data.publicUrl : null

export default function HomePage() {
  const { role, session } = useAuth()
  const isOM = role === 'office_manager'
  const [news, setNews] = useState<Post[]>([]); const [error, setError] = useState<string | null>(null)
  const [edit, setEdit] = useState<{ post: Post | null } | null>(null)
  const [name, setName] = useState('')

  const load = useCallback(async () => {
    const n = await supabase.from('news_posts').select('*').order('created_at', { ascending: false }).limit(30)
    if (n.error) setError(n.error.message)
    setNews((n.data ?? []) as Post[])
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (session) supabase.from('profiles').select('full_name').eq('id', session.user.id).single().then(({ data }) => setName((data?.full_name ?? '').trim().split(/\s+/)[0] ?? ''))
  }, [session])

  async function remove(p: Post) {
    if (!window.confirm(tr('h.confirmDelete'))) return
    const { error } = await supabase.from('news_posts').delete().eq('id', p.id)
    if (error) setError(error.message); else load()
  }

  // répète la liste pour que le défilement n'ait jamais de vide, même avec 2 actualités
  const half = news.length ? Array.from({ length: Math.max(1, Math.ceil(6 / news.length)) }).flatMap(() => news) : []
  const card = (p: Post) => <article className={`overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-black/5 ${p.is_published ? '' : 'opacity-70'}`}>
    {imgUrl(p.image_path) ? <img src={imgUrl(p.image_path)!} alt="" loading="lazy" className="max-h-96 w-full bg-slate-50 object-contain" /> : <div className="h-2 bg-gradient-to-r from-sky-400 to-brand-600" />}
    <div className="p-4"><div className="text-xs text-slate-400">{formatDate(p.created_at)}</div>
      <h3 className="font-bold">{p.title}</h3>{p.body && <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-sm text-slate-700">{p.body}</p>}
      {isOM && <div className="mt-3 flex items-center gap-2 text-xs">
        {!p.is_published && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">{tr('h.hidden')}</span>}
        <button className="btn" onClick={() => setEdit({ post: p })}>{tr('r.edit2')}</button>
        <button className="btn" onClick={() => remove(p)}>{tr('h.delete')}</button></div>}</div></article>
  const published = news.filter(p => p.is_published)
  const featured = published.find(p => p.image_path) ?? published[0]
  const pill = 'inline-flex items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold shadow-sm transition'
  const services: [string, string, string, typeof Inbox, string][] = [
    ['/requests', tr('h.scNewReq'), tr('h.svcReq'), Inbox, ''], ['/rooms', tr('h.scRoom'), tr('h.svcRoom'), DoorOpen, ''], ['/canteen', tr('h.scMeal'), tr('h.svcMeal'), UtensilsCrossed, '']]

  return <div className="mx-auto max-w-6xl space-y-8">
    {/* Bandeau d'accueil : dégradé bleu-violet avec vagues */}
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-400 via-indigo-500 to-brand-700 p-6 text-white shadow-lg md:p-10">
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 800 400" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 120 C120 40 220 60 300 150 S480 330 800 230 L800 0 L0 0 Z" fill="white" fillOpacity="0.10" />
        <path d="M0 400 C160 330 300 360 430 300 S680 180 800 250 L800 400 Z" fill="white" fillOpacity="0.08" />
        <path d="M520 0 C560 90 640 120 800 110 L800 0 Z" fill="white" fillOpacity="0.10" />
      </svg>
      <div className="relative grid items-center gap-6 md:grid-cols-2">
        <div>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight md:text-5xl">{name ? tr('h.hello', { name }) : tr('h.nav')}</h1>
          <p className="mt-3 max-w-md text-white/90">{tr('h.heroText')}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/requests" className={`${pill} bg-brand-600 text-white ring-1 ring-white/30 hover:bg-brand-700`}>{tr('h.scNewReq')}</Link>
            <Link to="/rooms" className={`${pill} bg-white/15 text-white ring-1 ring-white/40 hover:bg-white/25`}>{tr('h.scRoom')}</Link>
          </div>
        </div>
        {featured && <article className="overflow-hidden rounded-2xl bg-white text-slate-800 shadow-xl">
          {imgUrl(featured.image_path) && <img src={imgUrl(featured.image_path)!} alt="" className="h-44 w-full object-cover md:h-52" />}
          <div className="p-4"><div className="text-xs font-semibold uppercase tracking-wide text-brand">{tr('h.featured')} · {formatDate(featured.created_at)}</div>
            <h2 className="mt-1 font-bold">{featured.title}</h2>
            {featured.body && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{featured.body}</p>}</div></article>}
      </div>
    </section>
    {error && <p className="text-sm text-red-600">{error}</p>}

    {/* Services : cercles turquoise sur panneau bleu pâle */}
    <section className="rounded-3xl bg-[#e4edfb] px-4 py-8 md:px-8">
      <h2 className="mb-6 text-center text-lg font-extrabold uppercase tracking-wide text-slate-800">{tr('h.services')}</h2>
      <div className="grid gap-6 md:grid-cols-3">{services.map(([to, title, text, Icon]) =>
        <Link key={to} to={to} className="group flex flex-col items-center text-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-sky-300 text-white shadow-md transition group-hover:scale-105 group-hover:bg-sky-400"><Icon size={32} /></span>
          <span className="mt-3 font-bold uppercase tracking-wide text-slate-800">{title}</span>
          <span className="mt-1 max-w-xs text-sm text-slate-600">{text}</span></Link>)}</div>
    </section>

    {/* Actualités : galerie de cartes */}
    <section className="space-y-5">
      <h2 className="text-center text-lg font-extrabold uppercase tracking-wide text-slate-800">{tr('h.news')}</h2>
      {isOM && <div className="flex justify-center"><button className={`${pill} bg-brand-600 text-white hover:bg-brand-700`} onClick={() => setEdit({ post: null })}>{tr('h.publish')}</button></div>}
      {news.length === 0 ? <p className="text-center text-sm text-slate-500">{tr('h.noNews')}</p>
        : news.length === 1 ? <div className="mx-auto w-72">{card(news[0])}</div>
        : <div className="marquee"><div className="marquee-track" style={{ ['--dur' as string]: `${Math.round(half.length * 288 / 50)}s` }}>
            {[...half, ...half].map((p, i) => <div key={i} className="w-72 shrink-0 pr-5" aria-hidden={i >= half.length}>{card(p)}</div>)}</div></div>}
    </section>

    {/* Bandeau de fin : dégradé rose-violet */}
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand-700 via-brand-600 to-fuchsia-500 p-8 text-white shadow-lg">
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 800 200" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 200 C150 120 260 190 420 110 S680 40 800 100 L800 200 Z" fill="white" fillOpacity="0.10" /></svg>
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <h2 className="max-w-md text-2xl font-extrabold leading-tight">{tr('h.bandTitle')}</h2>
        <Link to="/canteen" className={`${pill} bg-white text-brand-700 hover:bg-brand-50`}>{tr('h.scMeal')}</Link></div>
    </section>
    {edit && <PostModal post={edit.post} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load() }} />}
  </div>
}

function PostModal({ post, onClose, onDone }: { post: Post | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ title: post?.title ?? '', body: post?.body ?? '', is_published: post?.is_published ?? true })
  const [file, setFile] = useState<File | null>(null); const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(null)
    const title = f.title.trim()
    if (title.length < 3) return setError(tr('h.errTitle'))
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3_000_000)) return setError(tr('h.errImage'))
    setBusy(true)
    let image_path = post?.image_path ?? null
    if (file) {
      const path = `news/${Date.now()}-${file.name.replace(/[^A-Za-z0-9._-]/g, '_')}`
      const up = await supabase.storage.from('site-assets').upload(path, file, { contentType: file.type })
      if (up.error) { setBusy(false); return setError(up.error.message) }
      image_path = path
    }
    const payload = { title, body: f.body.trim(), image_path, is_published: f.is_published }
    const { error } = post ? await supabase.from('news_posts').update(payload).eq('id', post.id) : await supabase.from('news_posts').insert(payload)
    setBusy(false)
    if (error) return setError(error.message)
    onDone()
  }
  return <Modal onClose={onClose}><form onSubmit={submit} className="space-y-3">
    <h2 className="text-lg font-semibold">{post ? tr('h.editNews') : tr('h.publish')}</h2>
    <input className="input" placeholder={t.title} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
    <textarea className="input h-32" placeholder={tr('h.body')} value={f.body} onChange={e => setF({ ...f, body: e.target.value })} />
    <label className="block text-sm">{tr('h.image')}<input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-sm" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
    {post?.image_path && !file && <p className="text-xs text-slate-500">{tr('h.imageKeep')}</p>}
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_published} onChange={e => setF({ ...f, is_published: e.target.checked })} />{tr('h.visible')}</label>
    {error && <p className="text-sm text-red-600">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onClose}>{t.cancel}</button><button className="btn-primary" disabled={busy}>{t.save}</button></div>
  </form></Modal>
}
