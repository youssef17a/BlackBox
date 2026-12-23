import type { Category, Service, StudioSettings } from '../types.ts';

export type SupportedLocale = 'es' | 'fr' | 'en' | 'it' | 'ar' | 'ca' | 'de';

export interface LocaleMeta {
  code: SupportedLocale;
  shortLabel: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  intlLocale: string;
}

export const LOCALES: LocaleMeta[] = [
  { code: 'es', shortLabel: 'ES', nativeName: 'Español', dir: 'ltr', intlLocale: 'es-ES' },
  { code: 'ca', shortLabel: 'CA', nativeName: 'Català', dir: 'ltr', intlLocale: 'ca-ES' },
  { code: 'en', shortLabel: 'EN', nativeName: 'English', dir: 'ltr', intlLocale: 'en-GB' },
  { code: 'fr', shortLabel: 'FR', nativeName: 'Français', dir: 'ltr', intlLocale: 'fr-FR' },
  { code: 'it', shortLabel: 'IT', nativeName: 'Italiano', dir: 'ltr', intlLocale: 'it-IT' },
  { code: 'de', shortLabel: 'DE', nativeName: 'Deutsch', dir: 'ltr', intlLocale: 'de-DE' },
  { code: 'ar', shortLabel: 'AR', nativeName: 'العربية', dir: 'rtl', intlLocale: 'ar-SA' },
];

export function getLocaleMeta(locale: SupportedLocale): LocaleMeta {
  return LOCALES.find((l) => l.code === locale) || LOCALES[0];
}

export interface TranslationStrings {
  nav: {
    services: string;
    barbers: string;
    location: string;
    bookCta: string;
    openMenu: string;
    languageLabel: string;
  };
  hero: {
    byAppointment: string;
    defaultTagline: string;
    defaultDescription: string;
    bookNow: string;
    exploreCatalog: string;
    statServices: string;
    statBarbers: string;
    statChairs: string;
    statBooking: string;
    statBookingValue: string;
  };
  catalog: {
    eyebrow: string;
    title: string;
    all: string;
    empty: string;
    fallbackCategory: string;
    book: string;
  };
  team: {
    eyebrow: string;
    title: string;
    subtitle: string;
    assignedStation: string;
    rotatingStation: string;
  };
  location: {
    eyebrow: string;
    visitPrefix: string;
    openGoogleMaps: string;
    directions: string;
    callBtn: string;
    whatsappBtn: string;
    instagramBtn: string;
    scheduleTitle: string;
    closed: string;
    neighborhood: string;
    defaultCancellation: string;
    mapTitlePrefix: string;
  };
  footer: {
    locationLink: string;
    privacy: string;
    legalNotice: string;
    cookiesPolicy: string;
    cookiePrefs: string;
    gdprRights: string;
    adminAria: string;
  };
  booking: {
    dialogLabel: string;
    title: string;
    confirmedTitle: string;
    closeAria: string;
    stepService: string;
    stepBarber: string;
    stepDatetime: string;
    stepDetails: string;
    selectServiceIntro: string;
    estimatedDuration: string;
    changeService: string;
    chooseBarberTitle: string;
    autoAssignTitle: string;
    autoAssignDesc: string;
    selectDate: string;
    availableTimesFor: string;
    checkingSlots: string;
    slotsErrorFallback: string;
    noSlots: string;
    summaryService: string;
    summaryDatetime: string;
    summaryBarber: string;
    summaryPrice: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    notes: string;
    notesPlaceholder: string;
    gdprLabelBefore: string;
    gdprLinkText: string;
    gdprLabelAfter: string;
    gdprRequiredError: string;
    gdprInfoNote: string;
    thanksPrefix: string;
    confirmedSubtitle: string;
    bookingCode: string;
    assignedChair: string;
    durationLabel: string;
    priceLabel: string;
    emailStatusPrefix: string;
    emailSentFallback: string;
    backToStudio: string;
    cancel: string;
    previous: string;
    continueWith: string;
    hourPlaceholder: string;
    confirmBtn: string;
    confirmErrorFallback: string;
  };
  cookies: {
    title: string;
    description: string;
    acceptAll: string;
    essentialOnly: string;
    customize: string;
    savePrefs: string;
    viewPolicy: string;
    necessaryTitle: string;
    necessaryDesc: string;
    alwaysActive: string;
    preferencesTitle: string;
    preferencesDesc: string;
    analyticsTitle: string;
    analyticsDesc: string;
  };
  days: Record<number, string>;
  loadingStudio: string;
  retry: string;
}

export const TRANSLATIONS: Record<SupportedLocale, TranslationStrings> = {
  es: {
    nav: {
      services: 'Servicios',
      barbers: 'Barberos',
      location: 'Ubicación',
      bookCta: 'Reservar cita',
      openMenu: 'Abrir menú',
      languageLabel: 'Idioma',
    },
    hero: {
      byAppointment: 'Solo con cita previa',
      defaultTagline: 'Precisión arquitectónica en cada corte',
      defaultDescription:
        'Estudio de barbería contemporánea dedicado al corte clásico, degradados de precisión y ritual tradicional de barba con cita previa.',
      bookNow: 'Reservar ahora',
      exploreCatalog: 'Explorar catálogo',
      statServices: 'Servicios disponibles',
      statBarbers: 'Barberos especializados',
      statChairs: 'Estaciones / sillas',
      statBooking: 'Reserva sin registro',
      statBookingValue: 'Confirmación inmediata',
    },
    catalog: {
      eyebrow: 'Catálogo completo',
      title: 'Cortes y servicios',
      all: 'Todos',
      empty: 'No hay servicios activos en esta categoría actualmente.',
      fallbackCategory: 'Servicio',
      book: 'Reservar',
    },
    team: {
      eyebrow: 'Nuestro equipo',
      title: 'Barberos y estaciones',
      subtitle:
        'Elige tu profesional preferido o utiliza la disponibilidad automática para acceder al primer hueco libre en estudio.',
      assignedStation: 'Estación asignada',
      rotatingStation: 'Asignación rotativa',
    },
    location: {
      eyebrow: 'Ubicación y contacto',
      visitPrefix: 'Visita',
      openGoogleMaps: 'Abrir en Google Maps',
      directions: 'Cómo llegar',
      callBtn: 'Llamar',
      whatsappBtn: 'WhatsApp',
      instagramBtn: 'Instagram',
      scheduleTitle: 'Horario general',
      closed: 'Cerrado',
      neighborhood: 'La Barceloneta',
      defaultCancellation:
        'Las modificaciones o cancelaciones pueden solicitarse hasta 2 horas antes de la hora reservada.',
      mapTitlePrefix: 'Mapa de ubicación de',
    },
    footer: {
      locationLink: 'Ubicación',
      privacy: 'Privacidad (RGPD)',
      legalNotice: 'Aviso legal',
      cookiesPolicy: 'Política de cookies',
      cookiePrefs: 'Preferencias de cookies',
      gdprRights: 'Tus derechos RGPD',
      adminAria: 'Acceso administración',
    },
    booking: {
      dialogLabel: 'Reservar cita',
      title: 'Reservar cita',
      confirmedTitle: 'Reserva confirmada',
      closeAria: 'Cerrar ventana',
      stepService: '1. Servicio',
      stepBarber: '2. Peluquero',
      stepDatetime: '3. Fecha y hora',
      stepDetails: '4. Tus datos',
      selectServiceIntro: 'Selecciona el corte o servicio que deseas reservar en',
      estimatedDuration: 'Duración estimada:',
      changeService: 'Cambiar servicio',
      chooseBarberTitle: 'Elige peluquero o disponibilidad automática',
      autoAssignTitle: 'Disponibilidad automática',
      autoAssignDesc: 'Asignaremos el primer peluquero y silla libres en la hora que elijas.',
      selectDate: 'Selecciona el día',
      availableTimesFor: 'Horas disponibles para',
      checkingSlots: 'Comprobando disponibilidad de barberos y sillas…',
      slotsErrorFallback: 'No se pudo consultar la disponibilidad.',
      noSlots:
        'No hay horas disponibles para este día. Prueba seleccionando otra fecha o disponibilidad automática.',
      summaryService: 'Servicio',
      summaryDatetime: 'Fecha y hora',
      summaryBarber: 'Peluquero',
      summaryPrice: 'Importe',
      firstName: 'Nombre *',
      lastName: 'Apellidos *',
      phone: 'Teléfono *',
      email: 'Correo electrónico *',
      notes: 'Comentarios adicionales (opcional)',
      notesPlaceholder: 'Preferencia de degradado, notas para el barbero…',
      gdprLabelBefore: 'He leído y acepto la',
      gdprLinkText: 'Política de privacidad (RGPD)',
      gdprLabelAfter: 'para el tratamiento de mis datos con el fin de gestionar mi cita.',
      gdprRequiredError: 'Debes aceptar la Política de privacidad (RGPD) para confirmar tu cita.',
      gdprInfoNote:
        'Responsable: BlackBox Studio · Finalidad: gestión de citas y notificaciones de reserva · Derechos de acceso, rectificación, supresión y oposición disponibles en cualquier momento.',
      thanksPrefix: '¡Gracias,',
      confirmedSubtitle: 'Tu cita ha quedado registrada y bloqueada en la agenda.',
      bookingCode: 'Identificador:',
      assignedChair: 'Silla asignada',
      durationLabel: 'Duración',
      priceLabel: 'Precio',
      emailStatusPrefix: 'Estado del aviso por correo:',
      emailSentFallback: 'Se ha enviado el comprobante a',
      backToStudio: 'Volver a',
      cancel: 'Cancelar',
      previous: 'Anterior',
      continueWith: 'Continuar con',
      hourPlaceholder: 'hora',
      confirmBtn: 'Confirmar cita',
      confirmErrorFallback: 'No se pudo confirmar la reserva.',
    },
    cookies: {
      title: 'Privacidad y cookies (RGPD)',
      description:
        'Utilizamos almacenamiento local estrictamente necesario para gestionar tus reservas. Puedes aceptar preferencias opcionales de idioma y mejora o rechazarlas sin afectar al servicio.',
      acceptAll: 'Aceptar todas',
      essentialOnly: 'Solo necesarias',
      customize: 'Configurar',
      savePrefs: 'Guardar preferencias',
      viewPolicy: 'Ver política de cookies',
      necessaryTitle: 'Técnicas y necesarias',
      necessaryDesc: 'Imprescindibles para reservar citas y garantizar la seguridad del sitio.',
      alwaysActive: 'Siempre activas',
      preferencesTitle: 'Preferencias de idioma',
      preferencesDesc: 'Recuerda el idioma que eliges en próximas visitas.',
      analyticsTitle: 'Analíticas y mejora',
      analyticsDesc: 'Estadísticas anónimas para mejorar los tiempos y servicios (sin rastreo externo).',
    },
    days: {
      0: 'Domingo',
      1: 'Lunes',
      2: 'Martes',
      3: 'Miércoles',
      4: 'Jueves',
      5: 'Viernes',
      6: 'Sábado',
    },
    loadingStudio: 'Cargando BlackBox Studio…',
    retry: 'Reintentar',
  },
  ca: {
    nav: {
      services: 'Serveis',
      barbers: 'Barbers',
      location: 'Ubicació',
      bookCta: 'Reservar cita',
      openMenu: 'Obrir menú',
      languageLabel: 'Idioma',
    },
    hero: {
      byAppointment: 'Només amb cita prèvia',
      defaultTagline: 'Precisió arquitectònica en cada tall',
      defaultDescription:
        'Estudi de barberia contemporània dedicat al tall clàssic, degradats de precisió i ritual tradicional de barba amb cita prèvia.',
      bookNow: 'Reservar ara',
      exploreCatalog: 'Explorar catàleg',
      statServices: 'Serveis disponibles',
      statBarbers: 'Barbers especialitzats',
      statChairs: 'Estacions / cadires',
      statBooking: 'Reserva sense registre',
      statBookingValue: 'Confirmació immediata',
    },
    catalog: {
      eyebrow: 'Catàleg complet',
      title: 'Talls i serveis',
      all: 'Tots',
      empty: 'No hi ha serveis actius en aquesta categoria actualment.',
      fallbackCategory: 'Servei',
      book: 'Reservar',
    },
    team: {
      eyebrow: 'El nostre equip',
      title: 'Barbers i estacions',
      subtitle:
        'Tria el teu professional preferit o utilitza la disponibilitat automàtica per accedir al primer espai lliure a l’estudi.',
      assignedStation: 'Estació assignada',
      rotatingStation: 'Assignació rotativa',
    },
    location: {
      eyebrow: 'Ubicació i contacte',
      visitPrefix: 'Visita',
      openGoogleMaps: 'Obrir a Google Maps',
      directions: 'Com arribar-hi',
      callBtn: 'Trucar',
      whatsappBtn: 'WhatsApp',
      instagramBtn: 'Instagram',
      scheduleTitle: 'Horari general',
      closed: 'Tancat',
      neighborhood: 'La Barceloneta',
      defaultCancellation:
        'Les modificacions o cancel·lacions es poden sol·licitar fins a 2 hores abans de l’hora reservada.',
      mapTitlePrefix: 'Mapa d’ubicació de',
    },
    footer: {
      locationLink: 'Ubicació',
      privacy: 'Privadesa (RGPD)',
      legalNotice: 'Avís legal',
      cookiesPolicy: 'Política de cookies',
      cookiePrefs: 'Preferències de cookies',
      gdprRights: 'Els teus drets RGPD',
      adminAria: 'Accés administració',
    },
    booking: {
      dialogLabel: 'Reservar cita',
      title: 'Reservar cita',
      confirmedTitle: 'Reserva confirmada',
      closeAria: 'Tancar finestra',
      stepService: '1. Servei',
      stepBarber: '2. Barber',
      stepDatetime: '3. Data i hora',
      stepDetails: '4. Les teves dades',
      selectServiceIntro: 'Selecciona el tall o servei que vols reservar a',
      estimatedDuration: 'Durada estimada:',
      changeService: 'Canviar servei',
      chooseBarberTitle: 'Tria barber o disponibilitat automàtica',
      autoAssignTitle: 'Disponibilitat automàtica',
      autoAssignDesc: 'Assignarem el primer barber i cadira lliures a l’hora que triïs.',
      selectDate: 'Selecciona el dia',
      availableTimesFor: 'Hores disponibles per a',
      checkingSlots: 'Comprovant disponibilitat de barbers i cadires…',
      slotsErrorFallback: 'No s’ha pogut consultar la disponibilitat.',
      noSlots:
        'No hi ha hores disponibles per a aquest dia. Prova una altra data o la disponibilitat automàtica.',
      summaryService: 'Servei',
      summaryDatetime: 'Data i hora',
      summaryBarber: 'Barber',
      summaryPrice: 'Import',
      firstName: 'Nom *',
      lastName: 'Cognoms *',
      phone: 'Telèfon *',
      email: 'Correu electrònic *',
      notes: 'Comentaris addicionals (opcional)',
      notesPlaceholder: 'Preferència de degradat, notes per al barber…',
      gdprLabelBefore: 'He llegit i accepto la',
      gdprLinkText: 'Política de privadesa (RGPD)',
      gdprLabelAfter: 'per al tractament de les meves dades amb la finalitat de gestionar la cita.',
      gdprRequiredError: 'Has d’acceptar la Política de privadesa (RGPD) per confirmar la cita.',
      gdprInfoNote:
        'Responsable: BlackBox Studio · Finalitat: gestió de cites i avisos de reserva · Pots exercir els teus drets RGPD en qualsevol moment.',
      thanksPrefix: 'Gràcies,',
      confirmedSubtitle: 'La teva cita ha quedat registrada i bloquejada a l’agenda.',
      bookingCode: 'Identificador:',
      assignedChair: 'Cadira assignada',
      durationLabel: 'Durada',
      priceLabel: 'Preu',
      emailStatusPrefix: 'Estat de l’avís per correu:',
      emailSentFallback: 'S’ha enviat el comprovant a',
      backToStudio: 'Tornar a',
      cancel: 'Cancel·lar',
      previous: 'Anterior',
      continueWith: 'Continuar amb',
      hourPlaceholder: 'hora',
      confirmBtn: 'Confirmar cita',
      confirmErrorFallback: 'No s’ha pogut confirmar la reserva.',
    },
    cookies: {
      title: 'Privadesa i cookies (RGPD)',
      description:
        'Utilitzem emmagatzematge local estrictament necessari per gestionar les reserves. Pots acceptar o rebutjar preferències opcionals d’idioma sense afectar el servei.',
      acceptAll: 'Acceptar totes',
      essentialOnly: 'Només necessàries',
      customize: 'Configurar',
      savePrefs: 'Desar preferències',
      viewPolicy: 'Veure política de cookies',
      necessaryTitle: 'Tècniques i necessàries',
      necessaryDesc: 'Imprescindibles per reservar cites i garantir la seguretat del lloc.',
      alwaysActive: 'Sempre actives',
      preferencesTitle: 'Preferències d’idioma',
      preferencesDesc: 'Recorda l’idioma escollit en properes visites.',
      analyticsTitle: 'Analítiques i millora',
      analyticsDesc: 'Estadístiques anònimes per millorar serveis (sense rastreig extern).',
    },
    days: {
      0: 'Diumenge',
      1: 'Dilluns',
      2: 'Dimarts',
      3: 'Dimecres',
      4: 'Dijous',
      5: 'Divendres',
      6: 'Dissabte',
    },
    loadingStudio: 'Carregant BlackBox Studio…',
    retry: 'Tornar-ho a provar',
  },
  en: {
    nav: {
      services: 'Services',
      barbers: 'Barbers',
      location: 'Location',
      bookCta: 'Book now',
      openMenu: 'Open menu',
      languageLabel: 'Language',
    },
    hero: {
      byAppointment: 'By appointment only',
      defaultTagline: 'Architectural precision in every cut',
      defaultDescription:
        'A contemporary barbershop dedicated to classic cuts, precision fades, and traditional beard rituals by appointment.',
      bookNow: 'Book now',
      exploreCatalog: 'Explore services',
      statServices: 'Available services',
      statBarbers: 'Master barbers',
      statChairs: 'Barber stations',
      statBooking: 'No account needed',
      statBookingValue: 'Instant confirmation',
    },
    catalog: {
      eyebrow: 'Full menu',
      title: 'Cuts & services',
      all: 'All',
      empty: 'There are currently no active services in this category.',
      fallbackCategory: 'Service',
      book: 'Book',
    },
    team: {
      eyebrow: 'Our team',
      title: 'Barbers & stations',
      subtitle:
        'Pick your preferred barber or select automatic availability for the earliest open chair at the studio.',
      assignedStation: 'Assigned station',
      rotatingStation: 'Rotating assignment',
    },
    location: {
      eyebrow: 'Location & contact',
      visitPrefix: 'Visit',
      openGoogleMaps: 'Open in Google Maps',
      directions: 'Get directions',
      callBtn: 'Call',
      whatsappBtn: 'WhatsApp',
      instagramBtn: 'Instagram',
      scheduleTitle: 'Opening hours',
      closed: 'Closed',
      neighborhood: 'La Barceloneta',
      defaultCancellation:
        'Changes or cancellations may be requested up to 2 hours prior to your scheduled time.',
      mapTitlePrefix: 'Location map for',
    },
    footer: {
      locationLink: 'Location',
      privacy: 'Privacy (GDPR)',
      legalNotice: 'Legal notice',
      cookiesPolicy: 'Cookie policy',
      cookiePrefs: 'Cookie preferences',
      gdprRights: 'Your GDPR rights',
      adminAria: 'Admin access',
    },
    booking: {
      dialogLabel: 'Book an appointment',
      title: 'Book an appointment',
      confirmedTitle: 'Booking confirmed',
      closeAria: 'Close dialog',
      stepService: '1. Service',
      stepBarber: '2. Barber',
      stepDatetime: '3. Date & time',
      stepDetails: '4. Your details',
      selectServiceIntro: 'Choose the haircut or service you would like to book at',
      estimatedDuration: 'Estimated duration:',
      changeService: 'Change service',
      chooseBarberTitle: 'Choose a barber or automatic availability',
      autoAssignTitle: 'Automatic availability',
      autoAssignDesc: 'We will assign the first available barber and chair at your chosen time.',
      selectDate: 'Select a date',
      availableTimesFor: 'Available times for',
      checkingSlots: 'Checking barber and chair availability…',
      slotsErrorFallback: 'Could not load available times.',
      noSlots:
        'No available times on this date. Please try another day or automatic availability.',
      summaryService: 'Service',
      summaryDatetime: 'Date & time',
      summaryBarber: 'Barber',
      summaryPrice: 'Price',
      firstName: 'First name *',
      lastName: 'Last name *',
      phone: 'Phone *',
      email: 'Email address *',
      notes: 'Additional notes (optional)',
      notesPlaceholder: 'Fade preference, notes for your barber…',
      gdprLabelBefore: 'I have read and accept the',
      gdprLinkText: 'Privacy Policy (GDPR)',
      gdprLabelAfter: 'for processing my personal data to manage this appointment.',
      gdprRequiredError: 'You must accept the Privacy Policy (GDPR) to confirm your booking.',
      gdprInfoNote:
        'Controller: BlackBox Studio · Purpose: appointment management and booking notifications · You may exercise your GDPR access, rectification, erasure, and objection rights at any time.',
      thanksPrefix: 'Thank you,',
      confirmedSubtitle: 'Your appointment has been booked and reserved on our schedule.',
      bookingCode: 'Booking ID:',
      assignedChair: 'Assigned chair',
      durationLabel: 'Duration',
      priceLabel: 'Price',
      emailStatusPrefix: 'Email notification status:',
      emailSentFallback: 'A confirmation email has been sent to',
      backToStudio: 'Back to',
      cancel: 'Cancel',
      previous: 'Back',
      continueWith: 'Continue with',
      hourPlaceholder: 'time',
      confirmBtn: 'Confirm booking',
      confirmErrorFallback: 'Could not confirm your booking.',
    },
    cookies: {
      title: 'Privacy & cookies (GDPR)',
      description:
        'We use strictly necessary local storage to manage bookings. You may accept or decline optional language preferences and analytics without affecting our service.',
      acceptAll: 'Accept all',
      essentialOnly: 'Essential only',
      customize: 'Customize',
      savePrefs: 'Save preferences',
      viewPolicy: 'View cookie policy',
      necessaryTitle: 'Essential & functional',
      necessaryDesc: 'Required for booking appointments and keeping the site secure.',
      alwaysActive: 'Always active',
      preferencesTitle: 'Language preferences',
      preferencesDesc: 'Remembers your selected language on future visits.',
      analyticsTitle: 'Analytics & improvement',
      analyticsDesc: 'Anonymous usage insights to improve services (no third-party tracking).',
    },
    days: {
      0: 'Sunday',
      1: 'Monday',
      2: 'Tuesday',
      3: 'Wednesday',
      4: 'Thursday',
      5: 'Friday',
      6: 'Saturday',
    },
    loadingStudio: 'Loading BlackBox Studio…',
    retry: 'Retry',
  },
  fr: {
    nav: {
      services: 'Prestations',
      barbers: 'Barbiers',
      location: 'Adresse',
      bookCta: 'Réserver',
      openMenu: 'Ouvrir le menu',
      languageLabel: 'Langue',
    },
    hero: {
      byAppointment: 'Uniquement sur rendez-vous',
      defaultTagline: 'Précision architecturale à chaque coupe',
      defaultDescription:
        'Salon de coiffure et barbier contemporain dédié aux coupes classiques, dégradés de précision et rituels de barbe sur rendez-vous.',
      bookNow: 'Réserver maintenant',
      exploreCatalog: 'Voir les prestations',
      statServices: 'Prestations disponibles',
      statBarbers: 'Barbiers spécialisés',
      statChairs: 'Postes / fauteuils',
      statBooking: 'Sans inscription',
      statBookingValue: 'Confirmation immédiate',
    },
    catalog: {
      eyebrow: 'Catalogue complet',
      title: 'Coupes et services',
      all: 'Tous',
      empty: 'Aucune prestation active dans cette catégorie pour le moment.',
      fallbackCategory: 'Service',
      book: 'Réserver',
    },
    team: {
      eyebrow: 'Notre équipe',
      title: 'Barbiers et postes',
      subtitle:
        'Choisissez votre barbier préféré ou la disponibilité automatique pour obtenir le premier créneau libre.',
      assignedStation: 'Poste attribué',
      rotatingStation: 'Attribution tournante',
    },
    location: {
      eyebrow: 'Adresse et contact',
      visitPrefix: 'Visiter',
      openGoogleMaps: 'Ouvrir dans Google Maps',
      directions: 'Itinéraire',
      callBtn: 'Appeler',
      whatsappBtn: 'WhatsApp',
      instagramBtn: 'Instagram',
      scheduleTitle: 'Horaires d’ouverture',
      closed: 'Fermé',
      neighborhood: 'La Barceloneta',
      defaultCancellation:
        'Les modifications ou annulations peuvent être demandées jusqu’à 2 heures avant l’heure réservée.',
      mapTitlePrefix: 'Carte de localisation de',
    },
    footer: {
      locationLink: 'Adresse',
      privacy: 'Confidentialité (RGPD)',
      legalNotice: 'Mentions légales',
      cookiesPolicy: 'Politique de cookies',
      cookiePrefs: 'Préférences cookies',
      gdprRights: 'Vos droits RGPD',
      adminAria: 'Accès administration',
    },
    booking: {
      dialogLabel: 'Réserver un rendez-vous',
      title: 'Réserver un rendez-vous',
      confirmedTitle: 'Réservation confirmée',
      closeAria: 'Fermer la fenêtre',
      stepService: '1. Prestation',
      stepBarber: '2. Barbier',
      stepDatetime: '3. Date et heure',
      stepDetails: '4. Vos coordonnées',
      selectServiceIntro: 'Choisissez la coupe ou la prestation souhaitée chez',
      estimatedDuration: 'Durée estimée :',
      changeService: 'Changer de prestation',
      chooseBarberTitle: 'Choisissez un barbier ou la disponibilité automatique',
      autoAssignTitle: 'Disponibilité automatique',
      autoAssignDesc: 'Nous attribuerons le premier barbier et fauteuil libres à l’heure choisie.',
      selectDate: 'Choisissez le jour',
      availableTimesFor: 'Créneaux disponibles pour le',
      checkingSlots: 'Vérification des disponibilités…',
      slotsErrorFallback: 'Impossible de consulter les disponibilités.',
      noSlots:
        'Aucun créneau disponible ce jour-là. Essayez une autre date ou la disponibilité automatique.',
      summaryService: 'Prestation',
      summaryDatetime: 'Date et heure',
      summaryBarber: 'Barbier',
      summaryPrice: 'Tarif',
      firstName: 'Prénom *',
      lastName: 'Nom *',
      phone: 'Téléphone *',
      email: 'Adresse e-mail *',
      notes: 'Commentaires (optionnel)',
      notesPlaceholder: 'Préférence de dégradé, remarques pour le barbier…',
      gdprLabelBefore: 'J’ai lu et j’accepte la',
      gdprLinkText: 'Politique de confidentialité (RGPD)',
      gdprLabelAfter: 'concernant le traitement de mes données pour gérer mon rendez-vous.',
      gdprRequiredError: 'Vous devez accepter la Politique de confidentialité (RGPD) pour confirmer.',
      gdprInfoNote:
        'Responsable : BlackBox Studio · Finalité : gestion des rendez-vous et notifications · Droits d’accès, rectification, suppression et opposition garantis à tout moment.',
      thanksPrefix: 'Merci,',
      confirmedSubtitle: 'Votre rendez-vous est enregistré et bloqué dans l’agenda.',
      bookingCode: 'Identifiant :',
      assignedChair: 'Fauteuil attribué',
      durationLabel: 'Durée',
      priceLabel: 'Prix',
      emailStatusPrefix: 'Statut de l’e-mail :',
      emailSentFallback: 'La confirmation a été envoyée à',
      backToStudio: 'Retour à',
      cancel: 'Annuler',
      previous: 'Précédent',
      continueWith: 'Continuer à',
      hourPlaceholder: 'heure',
      confirmBtn: 'Confirmer le rendez-vous',
      confirmErrorFallback: 'Impossible de confirmer la réservation.',
    },
    cookies: {
      title: 'Confidentialité et cookies (RGPD)',
      description:
        'Nous utilisons un stockage local strictement nécessaire pour vos réservations. Vous pouvez accepter ou refuser les préférences optionnelles sans affecter le service.',
      acceptAll: 'Tout accepter',
      essentialOnly: 'Essentiels uniquement',
      customize: 'Personnaliser',
      savePrefs: 'Enregistrer',
      viewPolicy: 'Voir la politique cookies',
      necessaryTitle: 'Techniques et nécessaires',
      necessaryDesc: 'Indispensables pour la réservation et la sécurité du site.',
      alwaysActive: 'Toujours actifs',
      preferencesTitle: 'Préférences de langue',
      preferencesDesc: 'Mémorise votre langue préférée lors des prochaines visites.',
      analyticsTitle: 'Statistiques anonymes',
      analyticsDesc: 'Aide à améliorer nos services sans pistage tiers.',
    },
    days: {
      0: 'Dimanche',
      1: 'Lundi',
      2: 'Mardi',
      3: 'Mercredi',
      4: 'Jeudi',
      5: 'Vendredi',
      6: 'Samedi',
    },
    loadingStudio: 'Chargement de BlackBox Studio…',
    retry: 'Réessayer',
  },
  it: {
    nav: {
      services: 'Servizi',
      barbers: 'Barbieri',
      location: 'Dove siamo',
      bookCta: 'Prenota',
      openMenu: 'Apri menu',
      languageLabel: 'Lingua',
    },
    hero: {
      byAppointment: 'Solo su appuntamento',
      defaultTagline: 'Precisione architettonica in ogni taglio',
      defaultDescription:
        'Barberia contemporanea dedicata al taglio classico, sfumature di precisione e rituale tradizionale della barba su appuntamento.',
      bookNow: 'Prenota ora',
      exploreCatalog: 'Esplora servizi',
      statServices: 'Servizi disponibili',
      statBarbers: 'Barbieri specializzati',
      statChairs: 'Postazioni / poltrone',
      statBooking: 'Senza registrazione',
      statBookingValue: 'Conferma immediata',
    },
    catalog: {
      eyebrow: 'Catalogo completo',
      title: 'Tagli e servizi',
      all: 'Tutti',
      empty: 'Nessun servizio attivo in questa categoria al momento.',
      fallbackCategory: 'Servizio',
      book: 'Prenota',
    },
    team: {
      eyebrow: 'Il nostro team',
      title: 'Barbieri e postazioni',
      subtitle:
        'Scegli il tuo barbiere preferito oppure la disponibilità automatica per il primo orario libero.',
      assignedStation: 'Postazione assegnata',
      rotatingStation: 'Assegnazione a rotazione',
    },
    location: {
      eyebrow: 'Indirizzo e contatti',
      visitPrefix: 'Visita',
      openGoogleMaps: 'Apri su Google Maps',
      directions: 'Indicazioni',
      callBtn: 'Chiama',
      whatsappBtn: 'WhatsApp',
      instagramBtn: 'Instagram',
      scheduleTitle: 'Orari di apertura',
      closed: 'Chiuso',
      neighborhood: 'La Barceloneta',
      defaultCancellation:
        'Modifiche o cancellazioni possono essere richieste fino a 2 ore prima dell’orario prenotato.',
      mapTitlePrefix: 'Mappa di',
    },
    footer: {
      locationLink: 'Dove siamo',
      privacy: 'Privacy (GDPR)',
      legalNotice: 'Note legali',
      cookiesPolicy: 'Cookie policy',
      cookiePrefs: 'Preferenze cookie',
      gdprRights: 'I tuoi diritti GDPR',
      adminAria: 'Accesso admin',
    },
    booking: {
      dialogLabel: 'Prenota un appuntamento',
      title: 'Prenota un appuntamento',
      confirmedTitle: 'Prenotazione confermata',
      closeAria: 'Chiudi finestra',
      stepService: '1. Servizio',
      stepBarber: '2. Barbiere',
      stepDatetime: '3. Data e ora',
      stepDetails: '4. I tuoi dati',
      selectServiceIntro: 'Seleziona il taglio o servizio da prenotare presso',
      estimatedDuration: 'Durata stimata:',
      changeService: 'Cambia servizio',
      chooseBarberTitle: 'Scegli barbiere o disponibilità automatica',
      autoAssignTitle: 'Disponibilità automatica',
      autoAssignDesc: 'Assegneremo il primo barbiere e poltrona liberi all’orario scelto.',
      selectDate: 'Seleziona il giorno',
      availableTimesFor: 'Orari disponibili per',
      checkingSlots: 'Verifica disponibilità di barbieri e poltrone…',
      slotsErrorFallback: 'Impossibile verificare la disponibilità.',
      noSlots:
        'Nessun orario disponibile in questa data. Prova un altro giorno o la disponibilità automatica.',
      summaryService: 'Servizio',
      summaryDatetime: 'Data e ora',
      summaryBarber: 'Barbiere',
      summaryPrice: 'Prezzo',
      firstName: 'Nome *',
      lastName: 'Cognome *',
      phone: 'Telefono *',
      email: 'Email *',
      notes: 'Note aggiuntive (opzionale)',
      notesPlaceholder: 'Preferenza sfumatura, note per il barbiere…',
      gdprLabelBefore: 'Ho letto e accetto la',
      gdprLinkText: 'Informativa sulla privacy (GDPR)',
      gdprLabelAfter: 'per il trattamento dei miei dati ai fini della prenotazione.',
      gdprRequiredError: 'Devi accettare l’Informativa sulla privacy (GDPR) per confermare.',
      gdprInfoNote:
        'Titolare: BlackBox Studio · Finalità: gestione appuntamenti e notifiche · Diritti GDPR di accesso, rettifica, cancellazione e opposizione sempre garantiti.',
      thanksPrefix: 'Grazie,',
      confirmedSubtitle: 'Il tuo appuntamento è stato registrato e bloccato in agenda.',
      bookingCode: 'Codice:',
      assignedChair: 'Poltrona assegnata',
      durationLabel: 'Durata',
      priceLabel: 'Prezzo',
      emailStatusPrefix: 'Stato notifica email:',
      emailSentFallback: 'Conferma inviata a',
      backToStudio: 'Torna a',
      cancel: 'Annulla',
      previous: 'Indietro',
      continueWith: 'Continua con',
      hourPlaceholder: 'ora',
      confirmBtn: 'Conferma appuntamento',
      confirmErrorFallback: 'Impossibile confermare la prenotazione.',
    },
    cookies: {
      title: 'Privacy e cookie (GDPR)',
      description:
        'Utilizziamo archiviazione locale strettamente necessaria per le prenotazioni. Puoi accettare o rifiutare le preferenze opzionali senza compromettere il servizio.',
      acceptAll: 'Accetta tutto',
      essentialOnly: 'Solo necessari',
      customize: 'Personalizza',
      savePrefs: 'Salva preferenze',
      viewPolicy: 'Vedi cookie policy',
      necessaryTitle: 'Tecnici e necessari',
      necessaryDesc: 'Indispensabili per prenotare e proteggere il sito.',
      alwaysActive: 'Sempre attivi',
      preferencesTitle: 'Preferenze lingua',
      preferencesDesc: 'Ricorda la lingua scelta nelle visite successive.',
      analyticsTitle: 'Statistiche anonime',
      analyticsDesc: 'Migliora il servizio senza tracciamento esterno.',
    },
    days: {
      0: 'Domenica',
      1: 'Lunedì',
      2: 'Martedì',
      3: 'Mercoledì',
      4: 'Giovedì',
      5: 'Venerdì',
      6: 'Sabato',
    },
    loadingStudio: 'Caricamento BlackBox Studio…',
    retry: 'Riprova',
  },
  de: {
    nav: {
      services: 'Leistungen',
      barbers: 'Barbiere',
      location: 'Standort',
      bookCta: 'Termin buchen',
      openMenu: 'Menü öffnen',
      languageLabel: 'Sprache',
    },
    hero: {
      byAppointment: 'Nur nach Terminvereinbarung',
      defaultTagline: 'Architektonische Präzision bei jedem Schnitt',
      defaultDescription:
        'Moderner Barbershop für klassische Haarschnitte, präzise Fades und traditionelle Bartrituale nach Termin.',
      bookNow: 'Jetzt buchen',
      exploreCatalog: 'Leistungen ansehen',
      statServices: 'Verfügbare Leistungen',
      statBarbers: 'Spezialisierte Barbiere',
      statChairs: 'Plätze / Stühle',
      statBooking: 'Ohne Registrierung',
      statBookingValue: 'Sofortige Bestätigung',
    },
    catalog: {
      eyebrow: 'Vollständige Auswahl',
      title: 'Schnitte & Leistungen',
      all: 'Alle',
      empty: 'In dieser Kategorie sind derzeit keine Leistungen aktiv.',
      fallbackCategory: 'Leistung',
      book: 'Buchen',
    },
    team: {
      eyebrow: 'Unser Team',
      title: 'Barbiere & Plätze',
      subtitle:
        'Wähle deinen bevorzugten Barbier oder die automatische Verfügbarkeit für den nächsten freien Termin.',
      assignedStation: 'Zugewiesener Platz',
      rotatingStation: 'Wechselnde Zuweisung',
    },
    location: {
      eyebrow: 'Standort & Kontakt',
      visitPrefix: 'Besuche',
      openGoogleMaps: 'In Google Maps öffnen',
      directions: 'Route planen',
      callBtn: 'Anrufen',
      whatsappBtn: 'WhatsApp',
      instagramBtn: 'Instagram',
      scheduleTitle: 'Öffnungszeiten',
      closed: 'Geschlossen',
      neighborhood: 'La Barceloneta',
      defaultCancellation:
        'Änderungen oder Stornierungen können bis zu 2 Stunden vor dem Termin angefragt werden.',
      mapTitlePrefix: 'Standortkarte für',
    },
    footer: {
      locationLink: 'Standort',
      privacy: 'Datenschutz (DSGVO)',
      legalNotice: 'Impressum',
      cookiesPolicy: 'Cookie-Richtlinie',
      cookiePrefs: 'Cookie-Einstellungen',
      gdprRights: 'DSGVO-Rechte',
      adminAria: 'Admin-Zugang',
    },
    booking: {
      dialogLabel: 'Termin buchen',
      title: 'Termin buchen',
      confirmedTitle: 'Buchung bestätigt',
      closeAria: 'Fenster schließen',
      stepService: '1. Leistung',
      stepBarber: '2. Barbier',
      stepDatetime: '3. Datum & Uhrzeit',
      stepDetails: '4. Deine Daten',
      selectServiceIntro: 'Wähle den gewünschten Haarschnitt oder Service bei',
      estimatedDuration: 'Geschätzte Dauer:',
      changeService: 'Leistung ändern',
      chooseBarberTitle: 'Barbier oder automatische Verfügbarkeit wählen',
      autoAssignTitle: 'Automatische Verfügbarkeit',
      autoAssignDesc: 'Wir weisen den ersten freien Barbier und Stuhl zur gewählten Zeit zu.',
      selectDate: 'Tag wählen',
      availableTimesFor: 'Verfügbare Zeiten für',
      checkingSlots: 'Prüfe Verfügbarkeit von Barbieren und Stühlen…',
      slotsErrorFallback: 'Verfügbarkeit konnte nicht geladen werden.',
      noSlots:
        'An diesem Tag sind keine Termine frei. Bitte wähle ein anderes Datum oder automatische Verfügbarkeit.',
      summaryService: 'Leistung',
      summaryDatetime: 'Datum & Uhrzeit',
      summaryBarber: 'Barbier',
      summaryPrice: 'Preis',
      firstName: 'Vorname *',
      lastName: 'Nachname *',
      phone: 'Telefon *',
      email: 'E-Mail-Adresse *',
      notes: 'Zusätzliche Hinweise (optional)',
      notesPlaceholder: 'Fade-Wunsch, Hinweise für den Barbier…',
      gdprLabelBefore: 'Ich habe die',
      gdprLinkText: 'Datenschutzerklärung (DSGVO)',
      gdprLabelAfter: 'gelesen und stimme der Verarbeitung meiner Daten zur Terminverwaltung zu.',
      gdprRequiredError: 'Bitte akzeptiere die Datenschutzerklärung (DSGVO), um fortzufahren.',
      gdprInfoNote:
        'Verantwortlicher: BlackBox Studio · Zweck: Terminverwaltung und Buchungsbenachrichtigungen · DSGVO-Rechte auf Auskunft, Berichtigung, Löschung und Widerspruch jederzeit wahrnehmbar.',
      thanksPrefix: 'Danke,',
      confirmedSubtitle: 'Dein Termin wurde eingetragen und im Kalender reserviert.',
      bookingCode: 'Buchungscode:',
      assignedChair: 'Zugewiesener Stuhl',
      durationLabel: 'Dauer',
      priceLabel: 'Preis',
      emailStatusPrefix: 'E-Mail-Benachrichtigung:',
      emailSentFallback: 'Bestätigung gesendet an',
      backToStudio: 'Zurück zu',
      cancel: 'Abbrechen',
      previous: 'Zurück',
      continueWith: 'Weiter mit',
      hourPlaceholder: 'Uhrzeit',
      confirmBtn: 'Termin bestätigen',
      confirmErrorFallback: 'Buchung konnte nicht bestätigt werden.',
    },
    cookies: {
      title: 'Datenschutz & Cookies (DSGVO)',
      description:
        'Wir nutzen technisch notwendigen lokalen Speicher für Terminbuchungen. Optionale Sprach- und Analyseeinstellungen kannst du frei akzeptieren oder ablehnen.',
      acceptAll: 'Alle akzeptieren',
      essentialOnly: 'Nur notwendige',
      customize: 'Anpassen',
      savePrefs: 'Speichern',
      viewPolicy: 'Cookie-Richtlinie ansehen',
      necessaryTitle: 'Technisch notwendig',
      necessaryDesc: 'Erforderlich für Buchungen und die Sicherheit der Website.',
      alwaysActive: 'Immer aktiv',
      preferencesTitle: 'Spracheinstellungen',
      preferencesDesc: 'Speichert deine gewählte Sprache für künftige Besuche.',
      analyticsTitle: 'Anonyme Statistiken',
      analyticsDesc: 'Hilft bei der Verbesserung ohne externes Tracking.',
    },
    days: {
      0: 'Sonntag',
      1: 'Montag',
      2: 'Dienstag',
      3: 'Mittwoch',
      4: 'Donnerstag',
      5: 'Freitag',
      6: 'Samstag',
    },
    loadingStudio: 'BlackBox Studio wird geladen…',
    retry: 'Erneut versuchen',
  },
  ar: {
    nav: {
      services: 'الخدمات',
      barbers: 'الحلاقون',
      location: 'الموقع',
      bookCta: 'احجز موعدًا',
      openMenu: 'فتح القائمة',
      languageLabel: 'اللغة',
    },
    hero: {
      byAppointment: 'بموعد مسبق فقط',
      defaultTagline: 'دقة معمارية في كل قصة',
      defaultDescription:
        'استوديو حلاقة عصري متخصص في القصات الكلاسيكية والتدريجات الدقيقة وطقوس العناية التقليدية باللحية بموعد مسبق.',
      bookNow: 'احجز الآن',
      exploreCatalog: 'استكشف الخدمات',
      statServices: 'الخدمات المتاحة',
      statBarbers: 'حلاقون متخصصون',
      statChairs: 'المحطات / الكراسي',
      statBooking: 'حجز دون تسجيل',
      statBookingValue: 'تأكيد فوري',
    },
    catalog: {
      eyebrow: 'القائمة الكاملة',
      title: 'القصات والخدمات',
      all: 'الكل',
      empty: 'لا توجد خدمات نشطة في هذه الفئة حاليًا.',
      fallbackCategory: 'خدمة',
      book: 'احجز',
    },
    team: {
      eyebrow: 'فريقنا',
      title: 'الحلاقون والمحطات',
      subtitle:
        'اختر حلاقك المفضل أو استخدم التوافر التلقائي للحصول على أول موعد متاح في الاستوديو.',
      assignedStation: 'المحطة المخصصة',
      rotatingStation: 'توزيع مرن',
    },
    location: {
      eyebrow: 'الموقع والتواصل',
      visitPrefix: 'زر',
      openGoogleMaps: 'فتح في خرائط جوجل',
      directions: 'الحصول على الاتجاهات',
      callBtn: 'اتصل',
      whatsappBtn: 'واتساب',
      instagramBtn: 'إنستغرام',
      scheduleTitle: 'ساعات العمل',
      closed: 'مغلق',
      neighborhood: 'لا برشلونيتا',
      defaultCancellation:
        'يمكن طلب التعديل أو الإلغاء قبل ساعتين على الأقل من موعد الحجز.',
      mapTitlePrefix: 'خريطة موقع',
    },
    footer: {
      locationLink: 'الموقع',
      privacy: 'الخصوصية (RGPD)',
      legalNotice: 'إشعار قانوني',
      cookiesPolicy: 'سياسة ملفات الارتباط',
      cookiePrefs: 'تفضيلات ملفات الارتباط',
      gdprRights: 'حقوق حماية البيانات',
      adminAria: 'دخول الإدارة',
    },
    booking: {
      dialogLabel: 'حجز موعد',
      title: 'حجز موعد',
      confirmedTitle: 'تم تأكيد الحجز',
      closeAria: 'إغلاق النافذة',
      stepService: '1. الخدمة',
      stepBarber: '2. الحلاق',
      stepDatetime: '3. التاريخ والوقت',
      stepDetails: '4. بياناتك',
      selectServiceIntro: 'اختر القصة أو الخدمة التي ترغب في حجزها لدى',
      estimatedDuration: 'المدة المقدرة:',
      changeService: 'تغيير الخدمة',
      chooseBarberTitle: 'اختر الحلاق أو التوافر التلقائي',
      autoAssignTitle: 'التوافر التلقائي',
      autoAssignDesc: 'سنقوم بتخصيص أول حلاق وكرسي متاحين في الوقت الذي تختاره.',
      selectDate: 'اختر اليوم',
      availableTimesFor: 'الأوقات المتاحة ليوم',
      checkingSlots: 'جارٍ التحقق من توفر الحلاقين والكراسي…',
      slotsErrorFallback: 'تعذر التحقق من الأوقات المتاحة.',
      noSlots: 'لا توجد أوقات متاحة في هذا اليوم. جرّب تاريخًا آخر أو التوافر التلقائي.',
      summaryService: 'الخدمة',
      summaryDatetime: 'التاريخ والوقت',
      summaryBarber: 'الحلاق',
      summaryPrice: 'السعر',
      firstName: 'الاسم الأول *',
      lastName: 'اسم العائلة *',
      phone: 'رقم الهاتف *',
      email: 'البريد الإلكتروني *',
      notes: 'ملاحظات إضافية (اختياري)',
      notesPlaceholder: 'تفضيل التدريج أو ملاحظات للحلاق…',
      gdprLabelBefore: 'قرأت وأوافق على',
      gdprLinkText: 'سياسة الخصوصية (RGPD)',
      gdprLabelAfter: 'لمعالجة بياناتي الشخصية بهدف إدارة موعدي.',
      gdprRequiredError: 'يجب الموافقة على سياسة الخصوصية (RGPD) لتأكيد الحجز.',
      gdprInfoNote:
        'المسؤول: BlackBox Studio · الغرض: إدارة المواعيد وإرسال التأكيدات · يمكنك ممارسة حقوقك في الوصول والتعديل والحذف والاعتراض في أي وقت.',
      thanksPrefix: 'شكرًا لك،',
      confirmedSubtitle: 'تم تسجيل موعدك وحجزه بنجاح في جدولنا.',
      bookingCode: 'رمز الحجز:',
      assignedChair: 'الكرسي المخصص',
      durationLabel: 'المدة',
      priceLabel: 'السعر',
      emailStatusPrefix: 'حالة إشعار البريد:',
      emailSentFallback: 'تم إرسال التأكيد إلى',
      backToStudio: 'العودة إلى',
      cancel: 'إلغاء',
      previous: 'السابق',
      continueWith: 'المتابعة في',
      hourPlaceholder: 'الوقت',
      confirmBtn: 'تأكيد الموعد',
      confirmErrorFallback: 'تعذر تأكيد الحجز.',
    },
    cookies: {
      title: 'الخصوصية وملفات الارتباط (RGPD)',
      description:
        'نستخدم التخزين المحلي الضروري فقط لإدارة الحجوزات. يمكنك قبول أو رفض تفضيلات اللغة والتحليل الاختيارية دون التأثير على الخدمة.',
      acceptAll: 'قبول الكل',
      essentialOnly: 'الضرورية فقط',
      customize: 'تخصيص',
      savePrefs: 'حفظ التفضيلات',
      viewPolicy: 'عرض سياسة ملفات الارتباط',
      necessaryTitle: 'تقنية وضرورية',
      necessaryDesc: 'لازمة لحجز المواعيد وحماية أمان الموقع.',
      alwaysActive: 'نشطة دائمًا',
      preferencesTitle: 'تفضيلات اللغة',
      preferencesDesc: 'تذكر اللغة التي اخترتها في الزيارات القادمة.',
      analyticsTitle: 'إحصائيات مجهولة',
      analyticsDesc: 'لتحسين الخدمات دون تتبع خارجي.',
    },
    days: {
      0: 'الأحد',
      1: 'الإثنين',
      2: 'الثلاثاء',
      3: 'الأربعاء',
      4: 'الخميس',
      5: 'الجمعة',
      6: 'السبت',
    },
    loadingStudio: 'جارٍ تحميل BlackBox Studio…',
    retry: 'إعادة المحاولة',
  },
};

// Optional localization map for the default seeded categories & services
const CATEGORY_TRANSLATIONS: Record<string, Partial<Record<SupportedLocale, string>>> = {
  'cat-cortes': {
    ca: 'Talls i degradats',
    en: 'Cuts & fades',
    fr: 'Coupes et dégradés',
    it: 'Tagli e sfumature',
    de: 'Schnitte & Fades',
    ar: 'القصات والتدريجات',
  },
  'cat-barba': {
    ca: 'Barba i afaitat',
    en: 'Beard & shave',
    fr: 'Barbe et rasage',
    it: 'Barba e rasatura',
    de: 'Bart & Rasur',
    ar: 'اللحية والحلاقة',
  },
  'cat-combinados': {
    ca: 'Rituals combinats',
    en: 'Combined rituals',
    fr: 'Rituels combinés',
    it: 'Rituali combinati',
    de: 'Kombi-Rituale',
    ar: 'الباقات المتكاملة',
  },
};

const SERVICE_NAME_TRANSLATIONS: Record<string, Partial<Record<SupportedLocale, string>>> = {
  'srv-corte-clasico': {
    ca: 'Tall clàssic',
    en: 'Classic cut',
    fr: 'Coupe classique',
    it: 'Taglio classico',
    de: 'Klassischer Schnitt',
    ar: 'قصة كلاسيكية',
  },
  'srv-skin-fade': {
    ca: 'Skin Fade',
    en: 'Skin Fade',
    fr: 'Skin Fade',
    it: 'Skin Fade',
    de: 'Skin Fade',
    ar: 'سكين فيد',
  },
  'srv-low-fade': {
    ca: 'Low Fade',
    en: 'Low Fade',
    fr: 'Low Fade',
    it: 'Low Fade',
    de: 'Low Fade',
    ar: 'لو فيد',
  },
  'srv-fade': {
    ca: 'Degradat (Fade)',
    en: 'Fade',
    fr: 'Dégradé (Fade)',
    it: 'Sfumatura (Fade)',
    de: 'Fade',
    ar: 'تدريج (فيد)',
  },
  'srv-mid-fade': {
    ca: 'Mid Fade',
    en: 'Mid Fade',
    fr: 'Mid Fade',
    it: 'Mid Fade',
    de: 'Mid Fade',
    ar: 'ميد فيد',
  },
  'srv-high-fade': {
    ca: 'High Fade',
    en: 'High Fade',
    fr: 'High Fade',
    it: 'High Fade',
    de: 'High Fade',
    ar: 'هاي فيد',
  },
  'srv-corte-tijera': {
    ca: 'Tall amb tisora',
    en: 'Scissor cut',
    fr: 'Coupe aux ciseaux',
    it: 'Taglio a forbice',
    de: 'Scherenschnitt',
    ar: 'قصة بالمقص',
  },
  'srv-corte-infantil': {
    ca: 'Tall infantil',
    en: 'Kids haircut',
    fr: 'Coupe enfant',
    it: 'Taglio bimbo',
    de: 'Kinderschnitt',
    ar: 'قصة أطفال',
  },
  'srv-arreglo-barba': {
    ca: 'Arranjament de barba',
    en: 'Beard trim',
    fr: 'Taille de barbe',
    it: 'Regolazione barba',
    de: 'Bartpflege & Schnitt',
    ar: 'تشذيب اللحية',
  },
  'srv-afeitado-clasico': {
    ca: 'Afaitat clàssic',
    en: 'Classic shave',
    fr: 'Rasage classique',
    it: 'Rasatura classica',
    de: 'Klassische Rasur',
    ar: 'حلاقة كلاسيكية',
  },
  'srv-corte-barba': {
    ca: 'Tall + barba',
    en: 'Cut + beard',
    fr: 'Coupe + barbe',
    it: 'Taglio + barba',
    de: 'Schnitt + Bart',
    ar: 'قصة + لحية',
  },
  'srv-lavado-peinado': {
    ca: 'Rentat i pentinat',
    en: 'Wash & styling',
    fr: 'Shampoing et coiffage',
    it: 'Lavaggio e piega',
    de: 'Waschen & Styling',
    ar: 'غسيل وتصفيف',
  },
};

export function getLocalizedCategoryName(category: Category, locale: SupportedLocale): string {
  if (locale === 'es') return category.name;
  return CATEGORY_TRANSLATIONS[category.id]?.[locale] || category.name;
}

export function getLocalizedServiceName(service: Service, locale: SupportedLocale): string {
  if (locale === 'es') return service.name;
  return SERVICE_NAME_TRANSLATIONS[service.id]?.[locale] || service.name;
}

export function getLocalizedStudioCopy(studio: StudioSettings, locale: SupportedLocale) {
  const t = TRANSLATIONS[locale];
  if (locale === 'es') {
    return {
      tagline: studio.tagline || t.hero.defaultTagline,
      description: studio.description || t.hero.defaultDescription,
      cancellationPolicy: studio.cancellationPolicy || t.location.defaultCancellation,
    };
  }
  const isDefaultTagline =
    !studio.tagline || studio.tagline === 'Precisión arquitectónica en cada corte';
  const isDefaultDescription =
    !studio.description ||
    studio.description.startsWith('Estudio de barbería contemporánea dedicado al corte clásico');
  const isDefaultCancel =
    !studio.cancellationPolicy ||
    studio.cancellationPolicy.startsWith('Las modificaciones o cancelaciones pueden solicitarse');

  return {
    tagline: isDefaultTagline ? t.hero.defaultTagline : studio.tagline,
    description: isDefaultDescription ? t.hero.defaultDescription : studio.description,
    cancellationPolicy: isDefaultCancel ? t.location.defaultCancellation : studio.cancellationPolicy,
  };
}

export function formatDateLongLocalized(dateStr: string, locale: SupportedLocale): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  try {
    return dt.toLocaleDateString(getLocaleMeta(locale).intlLocale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function formatDurationLocalized(minutes: number, locale: SupportedLocale): string {
  const hUnit = locale === 'ar' ? 'س' : locale === 'de' ? 'Std.' : 'h';
  const mUnit = locale === 'ar' ? 'د' : 'min';
  if (minutes < 60) return `${minutes} ${mUnit}`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} ${hUnit}` : `${h} ${hUnit} ${m} ${mUnit}`;
}

const LOCALE_STORAGE_KEY = 'blackbox_locale';

export function readStoredLocale(): SupportedLocale {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved && LOCALES.some((l) => l.code === saved)) {
      return saved as SupportedLocale;
    }
  } catch {
    // ignore storage access issues
  }
  return 'es';
}

export function saveStoredLocale(locale: SupportedLocale, allowed: boolean): void {
  try {
    if (allowed) {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } else {
      window.localStorage.removeItem(LOCALE_STORAGE_KEY);
    }
  } catch {
    // ignore storage access issues
  }
}
