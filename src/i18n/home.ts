type L = 'en' | 'fr' | 'es'
// [key, en, fr, es] : page d'accueil, actualités et publications LinkedIn
const rows: [string, string, string, string][] = [
  ['h.nav', 'Home', 'Accueil', 'Inicio'],
  ['h.hello', 'Hello, {name}', 'Bonjour {name}', 'Hola, {name}'],
  ['h.shortcuts', 'Quick access', 'Accès rapide', 'Acceso rápido'],
  ['h.scNewReq', 'New request', 'Nouvelle demande', 'Nueva solicitud'],
  ['h.scRoom', 'Book a room', 'Réserver une salle', 'Reservar una sala'],
  ['h.scMeal', 'Order a meal', 'Commander un repas', 'Pedir una comida'],
  ['h.news', 'News', 'Actualités', 'Noticias'],
  ['h.noNews', 'No news yet.', 'Aucune actualité pour le moment.', 'Aún no hay noticias.'],
  ['h.publish', 'Publish news', 'Publier une actualité', 'Publicar una noticia'],
  ['h.editNews', 'Edit news', "Modifier l'actualité", 'Editar noticia'],
  ['h.body', 'Text', 'Texte', 'Texto'],
  ['h.image', 'Image (optional)', 'Image (facultative)', 'Imagen (opcional)'],
  ['h.imageKeep', 'Current image kept. Choose a file to replace it.', "Image actuelle conservée. Choisissez un fichier pour la remplacer.", 'Se mantiene la imagen actual. Elige un archivo para reemplazarla.'],
  ['h.visible', 'Visible to everyone', 'Visible par tous', 'Visible para todos'],
  ['h.hidden', 'Draft (hidden)', 'Brouillon (masquée)', 'Borrador (oculta)'],
  ['h.errTitle', 'The title needs at least 3 characters.', 'Le titre doit contenir au moins 3 caractères.', 'El título necesita al menos 3 caracteres.'],
  ['h.errImage', 'Image: JPG, PNG or WebP, 3 MB maximum.', 'Image : JPG, PNG ou WebP, 3 Mo maximum.', 'Imagen: JPG, PNG o WebP, máximo 3 MB.'],
  ['h.confirmDelete', 'Delete this item?', 'Supprimer cet élément ?', '¿Eliminar este elemento?'],
  ['h.heroText', 'Requests, meeting rooms, meals and company news, all in one place.', "Demandes, salles de réunion, repas et actualités de l'entreprise, au même endroit.", 'Solicitudes, salas de reuniones, comidas y noticias de la empresa, en un solo lugar.'],
  ['h.services', 'Services', 'Services', 'Servicios'],
  ['h.svcReq', 'Report a problem or ask for something', 'Signalez un problème ou demandez quelque chose', 'Informa de un problema o pide algo'],
  ['h.svcRoom', 'See availability and book in a few clicks', 'Consultez les disponibilités et réservez en quelques clics', 'Consulta la disponibilidad y reserva en pocos clics'],
  ['h.svcMeal', 'Choose your dishes before the cut-off time', "Choisissez vos plats avant l'heure limite", 'Elige tus platos antes de la hora límite'],
  ['h.featured', 'Latest news', 'À la une', 'Destacado'],
  ['h.bandTitle', "Feeling hungry? Order today's meal.", 'Une petite faim ? Commandez le repas du jour.', '¿Hambre? Pide la comida de hoy.'],
  ['h.delete', 'Delete', 'Supprimer', 'Eliminar'],
]
export const home: Record<L, Record<string, string>> = { en: {}, fr: {}, es: {} }
for (const [k, en, fr, es] of rows) { home.en[k] = en; home.fr[k] = fr; home.es[k] = es }
