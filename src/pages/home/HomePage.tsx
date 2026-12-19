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

  return <div className="mx-auto max-w-5xl space-y-6">
    <h1 className="text-xl font-semibold text-brand">{name ? tr('h.hello', { name }) : tr('h.nav')}</h1>
    <div><h2 className="mb-2 text-sm font-medium text-slate-500">{tr('h.shortcuts')}</h2>
      <div className="grid gap-2 sm:grid-cols-3">
        <Link to="/requests" className="card flex items-center gap-2 p-3 hover:bg-slate-50"><Inbox size={18} className="text-brand" />{tr('h.scNewReq')}</Link>
        <Link to="/rooms" className="card flex items-center gap-2 p-3 hover:bg-slate-50"><DoorOpen size={18} className="text-brand" />{tr('h.scRoom')}</Link>
        <Link to="/canteen" className="card flex items-center gap-2 p-3 hover:bg-slate-50"><UtensilsCrossed size={18} className="text-brand" />{tr('h.scMeal')}</Link></div></div>
    {error && <p className="text-sm text-red-600">{error}</p>}

    <section className="space-y-3">
      <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{tr('h.news')}</h2>
        {isOM && <button className="btn-primary" onClick={() => setEdit({ post: null })}>{tr('h.publish')}</button>}</div>
      {news.length === 0 ? <p className="text-sm text-slate-500">{tr('h.noNews')}</p> :
        <div className="grid gap-3 md:grid-cols-2">{news.map(p => <article key={p.id} className={`card overflow-hidden ${p.is_published ? '' : 'opacity-70'}`}>
          {imgUrl(p.image_path) && <img src={imgUrl(p.image_path)!} alt="" loading="lazy" className="h-44 w-full object-cover" />}
          <div className="p-4"><div className="text-xs text-slate-400">{formatDate(p.created_at)}</div>
            <h3 className="font-semibold">{p.title}</h3>{p.body && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{p.body}</p>}
            {isOM && <div className="mt-2 flex items-center gap-2 text-xs">
              {!p.is_published && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">{tr('h.hidden')}</span>}
              <button className="btn" onClick={() => setEdit({ post: p })}>{tr('r.edit2')}</button>
              <button className="btn" onClick={() => remove(p)}>{tr('h.delete')}</button></div>}</div></article>)}</div>}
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
