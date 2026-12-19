import { createContext, useContext, useState, ReactNode } from 'react'
import { canteen } from './canteen'
import { facilities } from './facilities'
import { requests } from './requests'
import { home } from './home'
import { users } from './users'
import { workspace } from './workspace'

export type Lang = 'en' | 'fr' | 'es'
const LOCALES: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR', es: 'es-ES' }

const en: Record<string, string> = {
  'c.signIn': 'Sign in', 'c.signOut': 'Sign out', 'c.email': 'Email', 'c.password': 'Password', 'c.requests': 'Requests', 'c.myRequests': 'My requests',
  'c.newRequest': 'New request', 'c.title': 'Title', 'c.description': 'Description', 'c.category': 'Category', 'c.priority': 'Priority', 'c.status': 'Status',
  'c.dueDate': 'Due date', 'c.contacted': 'Contact follow-up (manual)', 'c.internalNotes': 'Internal notes', 'c.comments': 'Comments', 'c.send': 'Send',
  'c.save': 'Save', 'c.cancel': 'Cancel', 'c.empty': 'Nothing here yet.', 'c.loading': 'Loading…', 'c.search': 'Search…', 'c.allStatuses': 'All statuses',
  'c.allPriorities': 'All priorities', 'c.requester': 'Requester', 'c.created': 'Created', 'c.history': 'History', 'c.relatedEquipment': 'Related equipment',
  'c.none': 'None', 'c.contactPh': 'e.g. AC technician called on 12/12', 'c.titleShort': 'Title must have at least 3 characters.', 'c.language': 'Language',
  'nav.dashboard': 'Dashboard', 'nav.rooms': 'Meeting rooms', 'nav.facilities': 'Facilities',
  'e.new': 'New', 'e.in_progress': 'In progress', 'e.waiting': 'Waiting', 'e.resolved': 'Resolved', 'e.closed': 'Closed',
  'e.low': 'Low', 'e.medium': 'Medium', 'e.high': 'High', 'e.urgent': 'Urgent',
  'e.facilities': 'Facilities', 'e.it_support': 'IT support', 'e.supplies': 'Supplies', 'e.cleaning': 'Cleaning', 'e.security': 'Security', 'e.events': 'Events',
  'e.workplace_assistance': 'Workplace assistance', 'e.other': 'Other',
  'r.title': 'Meeting rooms', 'r.book': 'Book a room', 'r.today': 'Today', 'r.day': 'Day', 'r.week': 'Week', 'r.month': 'Month', 'r.allRooms': 'All rooms',
  'r.seats': '{n} seats', 'r.booked': 'Booked', 'r.mine': 'My upcoming bookings', 'r.edit': 'Edit booking', 'r.cancelBooking': 'Cancel booking',
  'r.internalEvent': 'Internal event', 'r.bookedFor': 'Booked for', 'r.errOverlap': 'This room is already booked for that time.', 'r.errRoom': 'Choose a room.',
  'r.errTitle': 'Add a title.', 'r.errTime': 'End time must be after start time.', 'r.rooms': 'Rooms', 'r.addRoom': 'Add a room', 'r.editRoom': 'Edit room',
  'r.name': 'Name', 'r.capacity': 'Capacity', 'r.equipmentPh': 'Equipment (comma separated)', 'r.active': 'Active', 'r.inactive': 'inactive',
  'r.errRoomForm': 'Name and a capacity of at least 1 are required.', 'r.more': '+{n} more', 'r.noRooms': 'Add a room to start taking bookings.',
  'r.hint': 'Click an empty slot to book it.', 'r.edit2': 'Edit',
}
const fr: Record<string, string> = {
  'c.signIn': 'Se connecter', 'c.signOut': 'Se déconnecter', 'c.email': 'E-mail', 'c.password': 'Mot de passe', 'c.requests': 'Demandes', 'c.myRequests': 'Mes demandes',
  'c.newRequest': 'Nouvelle demande', 'c.title': 'Titre', 'c.description': 'Description', 'c.category': 'Catégorie', 'c.priority': 'Priorité', 'c.status': 'Statut',
  'c.dueDate': 'Date limite', 'c.contacted': 'Suivi des contacts (manuel)', 'c.internalNotes': 'Notes internes', 'c.comments': 'Commentaires', 'c.send': 'Envoyer',
  'c.save': 'Enregistrer', 'c.cancel': 'Annuler', 'c.empty': 'Rien pour le moment.', 'c.loading': 'Chargement…', 'c.search': 'Rechercher…', 'c.allStatuses': 'Tous les statuts',
  'c.allPriorities': 'Toutes les priorités', 'c.requester': 'Demandeur', 'c.created': 'Créée le', 'c.history': 'Historique', 'c.relatedEquipment': 'Équipement concerné',
  'c.none': 'Aucun', 'c.contactPh': 'ex. technicien clim appelé le 12/12', 'c.titleShort': 'Le titre doit contenir au moins 3 caractères.', 'c.language': 'Langue',
  'nav.dashboard': 'Tableau de bord', 'nav.rooms': 'Salles de réunion', 'nav.facilities': 'Installations',
  'e.new': 'Nouvelle', 'e.in_progress': 'En cours', 'e.waiting': 'En attente', 'e.resolved': 'Résolue', 'e.closed': 'Clôturée',
  'e.low': 'Basse', 'e.medium': 'Moyenne', 'e.high': 'Haute', 'e.urgent': 'Urgente',
  'e.facilities': 'Installations', 'e.it_support': 'Support informatique', 'e.supplies': 'Fournitures', 'e.cleaning': 'Nettoyage', 'e.security': 'Sécurité', 'e.events': 'Événements',
  'e.workplace_assistance': 'Assistance bureau', 'e.other': 'Autre',
  'r.title': 'Salles de réunion', 'r.book': 'Réserver une salle', 'r.today': "Aujourd'hui", 'r.day': 'Jour', 'r.week': 'Semaine', 'r.month': 'Mois', 'r.allRooms': 'Toutes les salles',
  'r.seats': '{n} places', 'r.booked': 'Réservé', 'r.mine': 'Mes prochaines réservations', 'r.edit': 'Modifier la réservation', 'r.cancelBooking': 'Annuler la réservation',
  'r.internalEvent': 'Événement interne', 'r.bookedFor': 'Réservé pour', 'r.errOverlap': 'Cette salle est déjà réservée sur ce créneau.', 'r.errRoom': 'Choisissez une salle.',
  'r.errTitle': 'Ajoutez un titre.', 'r.errTime': "L'heure de fin doit être après l'heure de début.", 'r.rooms': 'Salles', 'r.addRoom': 'Ajouter une salle', 'r.editRoom': 'Modifier la salle',
  'r.name': 'Nom', 'r.capacity': 'Capacité', 'r.equipmentPh': 'Équipements (séparés par des virgules)', 'r.active': 'Active', 'r.inactive': 'inactive',
  'r.errRoomForm': 'Le nom et une capacité d’au moins 1 sont requis.', 'r.more': '+{n} de plus', 'r.noRooms': 'Ajoutez une salle pour commencer à recevoir des réservations.',
  'r.hint': 'Cliquez sur un créneau libre pour réserver.', 'r.edit2': 'Modifier',
}
const es: Record<string, string> = {
  'c.signIn': 'Iniciar sesión', 'c.signOut': 'Cerrar sesión', 'c.email': 'Correo electrónico', 'c.password': 'Contraseña', 'c.requests': 'Solicitudes', 'c.myRequests': 'Mis solicitudes',
  'c.newRequest': 'Nueva solicitud', 'c.title': 'Título', 'c.description': 'Descripción', 'c.category': 'Categoría', 'c.priority': 'Prioridad', 'c.status': 'Estado',
  'c.dueDate': 'Fecha límite', 'c.contacted': 'Seguimiento de contactos (manual)', 'c.internalNotes': 'Notas internas', 'c.comments': 'Comentarios', 'c.send': 'Enviar',
  'c.save': 'Guardar', 'c.cancel': 'Cancelar', 'c.empty': 'Nada por aquí todavía.', 'c.loading': 'Cargando…', 'c.search': 'Buscar…', 'c.allStatuses': 'Todos los estados',
  'c.allPriorities': 'Todas las prioridades', 'c.requester': 'Solicitante', 'c.created': 'Creada', 'c.history': 'Historial', 'c.relatedEquipment': 'Equipo relacionado',
  'c.none': 'Ninguno', 'c.contactPh': 'p. ej. técnico de aire acondicionado llamado el 12/12', 'c.titleShort': 'El título debe tener al menos 3 caracteres.', 'c.language': 'Idioma',
  'nav.dashboard': 'Panel', 'nav.rooms': 'Salas de reuniones', 'nav.facilities': 'Instalaciones',
  'e.new': 'Nueva', 'e.in_progress': 'En curso', 'e.waiting': 'En espera', 'e.resolved': 'Resuelta', 'e.closed': 'Cerrada',
  'e.low': 'Baja', 'e.medium': 'Media', 'e.high': 'Alta', 'e.urgent': 'Urgente',
  'e.facilities': 'Instalaciones', 'e.it_support': 'Soporte informático', 'e.supplies': 'Suministros', 'e.cleaning': 'Limpieza', 'e.security': 'Seguridad', 'e.events': 'Eventos',
  'e.workplace_assistance': 'Asistencia en la oficina', 'e.other': 'Otro',
  'r.title': 'Salas de reuniones', 'r.book': 'Reservar una sala', 'r.today': 'Hoy', 'r.day': 'Día', 'r.week': 'Semana', 'r.month': 'Mes', 'r.allRooms': 'Todas las salas',
  'r.seats': '{n} plazas', 'r.booked': 'Reservado', 'r.mine': 'Mis próximas reservas', 'r.edit': 'Editar la reserva', 'r.cancelBooking': 'Cancelar la reserva',
  'r.internalEvent': 'Evento interno', 'r.bookedFor': 'Reservado para', 'r.errOverlap': 'Esta sala ya está reservada en ese horario.', 'r.errRoom': 'Elige una sala.',
  'r.errTitle': 'Añade un título.', 'r.errTime': 'La hora de fin debe ser posterior a la de inicio.', 'r.rooms': 'Salas', 'r.addRoom': 'Añadir una sala', 'r.editRoom': 'Editar la sala',
  'r.name': 'Nombre', 'r.capacity': 'Capacidad', 'r.equipmentPh': 'Equipamiento (separado por comas)', 'r.active': 'Activa', 'r.inactive': 'inactiva',
  'r.errRoomForm': 'Se requieren un nombre y una capacidad de al menos 1.', 'r.more': '+{n} más', 'r.noRooms': 'Añade una sala para empezar a recibir reservas.',
  'r.hint': 'Haz clic en un horario libre para reservar.', 'r.edit2': 'Editar',
}
const DICT: Record<Lang, Record<string, string>> = { en: { ...en, ...canteen.en, ...facilities.en, ...requests.en, ...home.en, ...users.en, ...workspace.en }, fr: { ...fr, ...canteen.fr, ...facilities.fr, ...requests.fr, ...home.fr, ...users.fr, ...workspace.fr }, es: { ...es, ...canteen.es, ...facilities.es, ...requests.es, ...home.es, ...users.es, ...workspace.es } }

function initial(): Lang {
  try { const s = localStorage.getItem('officehub.lang'); if (s === 'en' || s === 'fr' || s === 'es') return s } catch { /* storage unavailable */ }
  const n = (navigator.language || 'en').slice(0, 2); return n === 'fr' || n === 'es' ? n : 'en'
}
let current: Lang = initial()
if (typeof document !== 'undefined') document.documentElement.lang = current

export const getLang = () => current
export const locale = () => LOCALES[current]
export function tr(key: string, params?: Record<string, string | number>): string {
  let s = DICT[current][key] ?? DICT.en[key] ?? key
  if (params) for (const k of Object.keys(params)) s = s.replace(`{${k}}`, String(params[k]))
  return s
}
// Backwards-compatible `t.title`, `t.save`… (keys live under "c.")
export const t = new Proxy({} as Record<string, string>, { get: (_o, k) => tr('c.' + String(k)) })

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: current, setLang: () => {} })
export const useLang = () => useContext(Ctx)
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>(current)
  const setLang = (l: Lang) => {
    current = l; document.documentElement.lang = l
    try { localStorage.setItem('officehub.lang', l) } catch { /* ignore */ }
    set(l)
  }
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>
}
