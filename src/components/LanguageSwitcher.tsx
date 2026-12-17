import { Globe } from 'lucide-react'
import { useLang, tr, Lang } from '../i18n'

export default function LanguageSwitcher() {
  const { lang, setLang } = useLang()
  return <label className="flex items-center gap-1.5 text-xs text-slate-500">
    <Globe size={14} />
    <select aria-label={tr('c.language')} className="rounded-md bg-transparent py-1 outline-none hover:text-slate-800" value={lang} onChange={e => setLang(e.target.value as Lang)}>
      <option value="fr">Français</option><option value="en">English</option><option value="es">Español</option>
    </select></label>
}
