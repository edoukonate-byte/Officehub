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
  ['h.linkedin', 'On LinkedIn', 'Sur LinkedIn', 'En LinkedIn'],
  ['h.noNews', 'No news yet.', 'Aucune actualité pour le moment.', 'Aún no hay noticias.'],
  ['h.noLinkedin', 'No LinkedIn posts yet.', 'Aucune publication LinkedIn pour le moment.', 'Aún no hay publicaciones de LinkedIn.'],
  ['h.publish', 'Publish news', 'Publier une actualité', 'Publicar una noticia'],
  ['h.addLinkedin', 'Add a LinkedIn post', 'Ajouter une publication LinkedIn', 'Añadir una publicación de LinkedIn'],
  ['h.editNews', 'Edit news', "Modifier l'actualité", 'Editar noticia'],
  ['h.editLinkedin', 'Edit LinkedIn post', 'Modifier la publication', 'Editar publicación'],
  ['h.body', 'Text', 'Texte', 'Texto'],
  ['h.image', 'Image (optional)', 'Image (facultative)', 'Imagen (opcional)'],
  ['h.imageKeep', 'Current image kept. Choose a file to replace it.', "Image actuelle conservée. Choisissez un fichier pour la remplacer.", 'Se mantiene la imagen actual. Elige un archivo para reemplazarla.'],
  ['h.visible', 'Visible to everyone', 'Visible par tous', 'Visible para todos'],
  ['h.hidden', 'Draft (hidden)', 'Brouillon (masquée)', 'Borrador (oculta)'],
  ['h.url', 'Link to the LinkedIn post', 'Lien de la publication LinkedIn', 'Enlace de la publicación de LinkedIn'],
  ['h.summary', 'Short summary (optional)', 'Résumé court (facultatif)', 'Resumen corto (opcional)'],
  ['h.readOn', 'Read on LinkedIn', 'Lire sur LinkedIn', 'Leer en LinkedIn'],
  ['h.errUrl', 'The link must start with https:// and point to linkedin.com.', 'Le lien doit commencer par https:// et pointer vers linkedin.com.', 'El enlace debe empezar por https:// y apuntar a linkedin.com.'],
  ['h.errTitle', 'The title needs at least 3 characters.', 'Le titre doit contenir au moins 3 caractères.', 'El título necesita al menos 3 caracteres.'],
  ['h.errImage', 'Image: JPG, PNG or WebP, 3 MB maximum.', 'Image : JPG, PNG ou WebP, 3 Mo maximum.', 'Imagen: JPG, PNG o WebP, máximo 3 MB.'],
  ['h.confirmDelete', 'Delete this item?', 'Supprimer cet élément ?', '¿Eliminar este elemento?'],
  ['h.delete', 'Delete', 'Supprimer', 'Eliminar'],
]
export const home: Record<L, Record<string, string>> = { en: {}, fr: {}, es: {} }
for (const [k, en, fr, es] of rows) { home.en[k] = en; home.fr[k] = fr; home.es[k] = es }
