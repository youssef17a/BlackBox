import type { StudioSettings } from '../types.ts';
import type { SupportedLocale } from './i18n.ts';

export type LegalTabId = 'privacy' | 'legal' | 'cookies' | 'rights';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export interface LegalTabContent {
  title: string;
  updatedLabel: string;
  sections: LegalSection[];
}

export interface LegalCopy {
  modalTitle: string;
  tabs: Record<LegalTabId, string>;
  close: string;
  contactButton: string;
  aepdLabel: string;
  content: Record<LegalTabId, LegalTabContent>;
}

export function getLegalCopy(studio: StudioSettings, locale: SupportedLocale): LegalCopy {
  const fullAddr = [studio.address, studio.city].filter(Boolean).join(', ');
  const email = studio.email || 'hola@blackboxstudio.es';
  const phone = studio.phone || '';
  const name = studio.name || 'BlackBox Studio';

  const base: Record<SupportedLocale, LegalCopy> = {
    es: {
      modalTitle: 'Información legal y RGPD',
      tabs: {
        privacy: 'Privacidad (RGPD)',
        legal: 'Aviso legal',
        cookies: 'Cookies',
        rights: 'Tus derechos',
      },
      close: 'Cerrar',
      contactButton: 'Ejercer derechos por correo',
      aepdLabel: 'Agencia Española de Protección de Datos (AEPD)',
      content: {
        privacy: {
          title: 'Política de privacidad y protección de datos',
          updatedLabel: 'Conforme al Reglamento (UE) 2016/679 (RGPD) y la LOPDGDD 3/2018',
          sections: [
            {
              heading: '1. Responsable del tratamiento',
              paragraphs: [
                `Titular: ${name}. Dirección: ${fullAddr}. Correo electrónico: ${email}${phone ? `. Teléfono: ${phone}` : ''}.`,
              ],
            },
            {
              heading: '2. Datos personales que recogemos',
              paragraphs: [
                'Al realizar una reserva recogemos exclusivamente los datos necesarios: nombre, apellidos, número de teléfono, correo electrónico y comentarios opcionales que nos facilites para la atención en el estudio.',
              ],
            },
            {
              heading: '3. Finalidad y base jurídica',
              paragraphs: [
                'Tratamos tus datos para gestionar la cita, comprobar disponibilidad de barberos y sillas, enviarte la confirmación y avisos por correo electrónico sobre cambios o cancelaciones, y cumplir obligaciones legales.',
                'La base jurídica es la ejecución del contrato o reserva solicitada (art. 6.1.b RGPD) y tu consentimiento expreso al marcar la casilla antes de confirmar la cita (art. 6.1.a RGPD).',
              ],
            },
            {
              heading: '4. Almacenamiento y conservación',
              paragraphs: [
                'Todos los datos y fotografías se almacenan localmente en el servidor propio de BlackBox Studio y no se ceden a terceros con fines comerciales ni publicitarios. Los datos de citas se conservan mientras sea necesario para prestar el servicio y durante los plazos legales exigibles.',
              ],
            },
            {
              heading: '5. Seguridad',
              paragraphs: [
                'Aplicamos medidas técnicas y organizativas de seguridad: control de acceso con autenticación reforzada (MFA), cifrado de credenciales sensibles y copias de seguridad locales restringidas.',
              ],
            },
          ],
        },
        legal: {
          title: 'Aviso legal',
          updatedLabel: 'Condiciones de uso del sitio web',
          sections: [
            {
              heading: '1. Identificación del titular',
              paragraphs: [
                `Este sitio web pertenece a ${name}, con domicilio en ${fullAddr}. Contacto: ${email}${phone ? ` · ${phone}` : ''}.`,
              ],
            },
            {
              heading: '2. Uso del servicio de reservas',
              paragraphs: [
                'El usuario se compromete a facilitar datos verídicos al reservar una cita y a utilizar el sitio conforme a la legalidad vigente. Las modificaciones o cancelaciones se rigen por la política mostrada junto a los horarios.',
              ],
            },
            {
              heading: '3. Propiedad intelectual',
              paragraphs: [
                `El logotipo, tipografía, diseño, textos y fotografías del catálogo pertenecen a ${name} o a sus respectivos titulares autorizados. Queda prohibida su reproducción sin autorización expresa.`,
              ],
            },
          ],
        },
        cookies: {
          title: 'Política de cookies y almacenamiento local',
          updatedLabel: 'Transparencia conforme al art. 22.2 LSSI-CE y RGPD',
          sections: [
            {
              heading: '1. Qué utilizamos',
              paragraphs: [
                'Esta web no utiliza cookies publicitarias ni rastreadores de terceros. Solo emplea almacenamiento local del navegador en tres categorías:',
              ],
            },
            {
              heading: '2. Categorías',
              paragraphs: [
                '• Técnicas y necesarias (siempre activas): permiten gestionar el flujo de reserva y guardar tu elección de privacidad.',
                '• Preferencias (opcional): recuerdan el idioma elegido en próximas visitas.',
                '• Analíticas y mejora (opcional): únicamente se habilitan si las aceptas expresamente en el panel de preferencias.',
              ],
            },
            {
              heading: '3. Gestión y revocación',
              paragraphs: [
                'Puedes cambiar o retirar tu consentimiento en cualquier momento desde el enlace «Preferencias de cookies» situado en el pie de página.',
              ],
            },
          ],
        },
        rights: {
          title: 'Ejercicio de tus derechos RGPD',
          updatedLabel: 'Acceso, rectificación, supresión, oposición, limitación y portabilidad',
          sections: [
            {
              heading: '1. Tus derechos',
              paragraphs: [
                'Como titular de los datos puedes solicitar: el acceso a los datos guardados, la rectificación de datos inexactos, la supresión (derecho al olvido), la limitación u oposición al tratamiento, y la portabilidad de tus datos.',
              ],
            },
            {
              heading: '2. Cómo ejercerlos',
              paragraphs: [
                `Envía un correo a ${email} indicando tu nombre completo, el correo utilizado en la reserva y el derecho que deseas ejercer. Atenderemos tu solicitud en un plazo máximo de 30 días conforme al RGPD.`,
              ],
            },
            {
              heading: '3. Autoridad de control',
              paragraphs: [
                'Si consideras que tus derechos no han sido debidamente atendidos, puedes presentar una reclamación ante la Agencia Española de Protección de Datos (www.aepd.es).',
              ],
            },
          ],
        },
      },
    },
    ca: {
      modalTitle: 'Informació legal i RGPD',
      tabs: {
        privacy: 'Privadesa (RGPD)',
        legal: 'Avís legal',
        cookies: 'Cookies',
        rights: 'Els teus drets',
      },
      close: 'Tancar',
      contactButton: 'Exercir drets per correu',
      aepdLabel: 'Agència Espanyola de Protecció de Dades (AEPD)',
      content: {
        privacy: {
          title: 'Política de privadesa i protecció de dades',
          updatedLabel: 'Conforme al Reglament (UE) 2016/679 (RGPD) i la LOPDGDD 3/2018',
          sections: [
            {
              heading: '1. Responsable del tractament',
              paragraphs: [
                `Titular: ${name}. Adreça: ${fullAddr}. Correu electrònic: ${email}${phone ? `. Telèfon: ${phone}` : ''}.`,
              ],
            },
            {
              heading: '2. Dades que recollim',
              paragraphs: [
                'Quan fas una reserva recollim únicament les dades necessàries: nom, cognoms, telèfon, correu electrònic i comentaris opcionals.',
              ],
            },
            {
              heading: '3. Finalitat i base jurídica',
              paragraphs: [
                'Tractem les dades per gestionar la cita, comprovar disponibilitat i enviar-te confirmacions o avisos de canvi. Base jurídica: execució de la reserva (art. 6.1.b RGPD) i el teu consentiment exprés (art. 6.1.a RGPD).',
              ],
            },
            {
              heading: '4. Emmagatzematge i conservació',
              paragraphs: [
                'Les dades s’emmagatzemen localment al servidor propi de BlackBox Studio i no se cedeixen a tercers amb fins comercials.',
              ],
            },
          ],
        },
        legal: {
          title: 'Avís legal',
          updatedLabel: 'Condicions d’ús del lloc web',
          sections: [
            {
              heading: '1. Identificació del titular',
              paragraphs: [`Titular: ${name}, amb domicili a ${fullAddr}. Contacte: ${email}.`],
            },
            {
              heading: '2. Propietat intel·lectual',
              paragraphs: [
                `El logotip, disseny, textos i fotografies pertanyen a ${name}. Queda prohibida la seva reproducció sense autorització.`,
              ],
            },
          ],
        },
        cookies: {
          title: 'Política de cookies i emmagatzematge local',
          updatedLabel: 'Conforme a l’art. 22.2 LSSI-CE i RGPD',
          sections: [
            {
              heading: '1. Tipus de cookies',
              paragraphs: [
                '• Tècniques i necessàries (sempre actives): essencials per reservar cites i desar la teva elecció.',
                '• Preferències (opcional): recorden l’idioma escollit.',
                '• Analítiques (opcional): només si les acceptes expressament.',
              ],
            },
          ],
        },
        rights: {
          title: 'Exercici dels teus drets RGPD',
          updatedLabel: 'Accés, rectificació, supressió, oposició, limitació i portabilitat',
          sections: [
            {
              heading: '1. Com exercir-los',
              paragraphs: [
                `Escriu a ${email} indicant el teu nom i el dret que vols exercir. Responem en un màxim de 30 dies.`,
              ],
            },
            {
              heading: '2. Autoritat de control',
              paragraphs: [
                'Pots presentar una reclamació davant l’Agència Espanyola de Protecció de Dades (www.aepd.es).',
              ],
            },
          ],
        },
      },
    },
    en: {
      modalTitle: 'Legal Information & GDPR',
      tabs: {
        privacy: 'Privacy (GDPR)',
        legal: 'Legal notice',
        cookies: 'Cookies',
        rights: 'Your rights',
      },
      close: 'Close',
      contactButton: 'Exercise rights via email',
      aepdLabel: 'Spanish Data Protection Agency (AEPD)',
      content: {
        privacy: {
          title: 'Privacy & Data Protection Policy',
          updatedLabel: 'In compliance with EU Regulation 2016/679 (GDPR) and Spanish LOPDGDD',
          sections: [
            {
              heading: '1. Data controller',
              paragraphs: [
                `Controller: ${name}. Address: ${fullAddr}. Email: ${email}${phone ? `. Phone: ${phone}` : ''}.`,
              ],
            },
            {
              heading: '2. Personal data collected',
              paragraphs: [
                'When booking an appointment we collect only the necessary information: first name, last name, phone number, email address, and optional notes you choose to share.',
              ],
            },
            {
              heading: '3. Purpose and legal basis',
              paragraphs: [
                'Your data is used strictly to schedule your appointment, prevent double bookings, send confirmation/update emails, and meet legal obligations.',
                'Legal basis: contract performance (GDPR Art. 6(1)(b)) and your explicit consent before submitting the booking (GDPR Art. 6(1)(a)).',
              ],
            },
            {
              heading: '4. Local storage & retention',
              paragraphs: [
                'All data and photos are stored locally on BlackBox Studio’s own server and are never sold or shared with third-party advertisers. Records are retained only as long as necessary to provide the service and meet statutory obligations.',
              ],
            },
          ],
        },
        legal: {
          title: 'Legal notice',
          updatedLabel: 'Website terms of use',
          sections: [
            {
              heading: '1. Owner identification',
              paragraphs: [`Website operated by ${name}, located at ${fullAddr}. Contact: ${email}.`],
            },
            {
              heading: '2. Intellectual property',
              paragraphs: [
                `The logo, visual design, copy, and photography belong to ${name} or licensed creators and may not be reused without permission.`,
              ],
            },
          ],
        },
        cookies: {
          title: 'Cookie & Local Storage Policy',
          updatedLabel: 'No advertising cookies or third-party trackers',
          sections: [
            {
              heading: '1. Categories used',
              paragraphs: [
                '• Essential (always active): strictly necessary to complete bookings and store your consent preference.',
                '• Preferences (optional): remembers your chosen language on future visits.',
                '• Analytics (optional): enabled only with your explicit opt-in consent.',
              ],
            },
            {
              heading: '2. Changing your preferences',
              paragraphs: [
                'You can update or withdraw consent at any time using the "Cookie preferences" link in the footer.',
              ],
            },
          ],
        },
        rights: {
          title: 'Your GDPR Rights',
          updatedLabel: 'Access, rectification, erasure, restriction, objection & portability',
          sections: [
            {
              heading: '1. How to exercise your rights',
              paragraphs: [
                `Email ${email} with your full name and booking email specifying which right you wish to exercise. We respond within 30 days.`,
              ],
            },
            {
              heading: '2. Supervisory authority',
              paragraphs: [
                'If you believe your rights were not properly addressed, you may file a complaint with the Spanish Data Protection Agency (www.aepd.es).',
              ],
            },
          ],
        },
      },
    },
    fr: {
      modalTitle: 'Mentions légales et RGPD',
      tabs: {
        privacy: 'Confidentialité (RGPD)',
        legal: 'Mentions légales',
        cookies: 'Cookies',
        rights: 'Vos droits',
      },
      close: 'Fermer',
      contactButton: 'Exercer mes droits par e-mail',
      aepdLabel: 'Agence Espagnole de Protection des Données (AEPD)',
      content: {
        privacy: {
          title: 'Politique de confidentialité et protection des données',
          updatedLabel: 'Conforme au Règlement (UE) 2016/679 (RGPD)',
          sections: [
            {
              heading: '1. Responsable du traitement',
              paragraphs: [
                `Responsable : ${name}. Adresse : ${fullAddr}. E-mail : ${email}${phone ? `. Tél. : ${phone}` : ''}.`,
              ],
            },
            {
              heading: '2. Données collectées',
              paragraphs: [
                'Lors d’une réservation, nous collectons uniquement : prénom, nom, téléphone, adresse e-mail et commentaires facultatifs.',
              ],
            },
            {
              heading: '3. Finalité et base légale',
              paragraphs: [
                'Gestion des rendez-vous, vérification des disponibilités et envoi des confirmations. Base légale : exécution du contrat (art. 6.1.b RGPD) et consentement explicite (art. 6.1.a RGPD).',
              ],
            },
            {
              heading: '4. Stockage local',
              paragraphs: [
                'Les données sont hébergées localement sur le serveur de BlackBox Studio et ne sont jamais vendues ni cédées à des tiers commerciaux.',
              ],
            },
          ],
        },
        legal: {
          title: 'Mentions légales',
          updatedLabel: 'Conditions d’utilisation',
          sections: [
            {
              heading: '1. Éditeur',
              paragraphs: [`Ce site appartient à ${name}, ${fullAddr}. Contact : ${email}.`],
            },
            {
              heading: '2. Propriété intellectuelle',
              paragraphs: [
                `Le logo, le design et les photographies appartiennent à ${name}. Toute reproduction sans autorisation est interdite.`,
              ],
            },
          ],
        },
        cookies: {
          title: 'Politique de cookies',
          updatedLabel: 'Sans cookies publicitaires tiers',
          sections: [
            {
              heading: '1. Catégories',
              paragraphs: [
                '• Nécessaires (toujours actifs) : essentiels aux réservations et à la mémorisation du choix de confidentialité.',
                '• Préférences (optionnel) : conserve votre langue.',
                '• Statistiques (optionnel) : activées uniquement avec votre accord.',
              ],
            },
          ],
        },
        rights: {
          title: 'Vos droits RGPD',
          updatedLabel: 'Accès, rectification, suppression, limitation, opposition et portabilité',
          sections: [
            {
              heading: '1. Exercer vos droits',
              paragraphs: [
                `Écrivez à ${email} en précisant votre demande. Réponse sous 30 jours maximum.`,
              ],
            },
            {
              heading: '2. Autorité de contrôle',
              paragraphs: [
                'Réclamation possible auprès de l’AEPD (www.aepd.es) ou de votre autorité nationale.',
              ],
            },
          ],
        },
      },
    },
    it: {
      modalTitle: 'Informazioni legali e GDPR',
      tabs: {
        privacy: 'Privacy (GDPR)',
        legal: 'Note legali',
        cookies: 'Cookie',
        rights: 'I tuoi diritti',
      },
      close: 'Chiudi',
      contactButton: 'Esercita i diritti via email',
      aepdLabel: 'Agenzia Spagnola per la Protezione dei Dati (AEPD)',
      content: {
        privacy: {
          title: 'Informativa sulla privacy e protezione dei dati',
          updatedLabel: 'Conforme al Regolamento (UE) 2016/679 (GDPR)',
          sections: [
            {
              heading: '1. Titolare del trattamento',
              paragraphs: [
                `Titolare: ${name}. Indirizzo: ${fullAddr}. Email: ${email}${phone ? `. Telefono: ${phone}` : ''}.`,
              ],
            },
            {
              heading: '2. Dati raccolti',
              paragraphs: [
                'Raccogliamo solo i dati necessari alla prenotazione: nome, cognome, telefono, email e note facoltative.',
              ],
            },
            {
              heading: '3. Finalità e base giuridica',
              paragraphs: [
                'Gestione degli appuntamenti e invio di conferme. Base giuridica: esecuzione del servizio (art. 6.1.b GDPR) e consenso esplicito (art. 6.1.a GDPR).',
              ],
            },
            {
              heading: '4. Conservazione locale',
              paragraphs: [
                'I dati sono archiviati localmente sul server di BlackBox Studio e non vengono ceduti a terzi per scopi commerciali.',
              ],
            },
          ],
        },
        legal: {
          title: 'Note legali',
          updatedLabel: 'Condizioni d’uso del sito',
          sections: [
            {
              heading: '1. Titolare',
              paragraphs: [`Sito gestito da ${name}, ${fullAddr}. Contatto: ${email}.`],
            },
          ],
        },
        cookies: {
          title: 'Cookie policy',
          updatedLabel: 'Nessun cookie pubblicitario di terze parti',
          sections: [
            {
              heading: '1. Categorie',
              paragraphs: [
                '• Necessari (sempre attivi): gestione prenotazioni e consenso.',
                '• Preferenze (opzionale): memorizza la lingua scelta.',
                '• Analitici (opzionale): attivi solo previo consenso.',
              ],
            },
          ],
        },
        rights: {
          title: 'I tuoi diritti GDPR',
          updatedLabel: 'Accesso, rettifica, cancellazione, limitazione, opposizione e portabilità',
          sections: [
            {
              heading: '1. Come esercitarli',
              paragraphs: [`Scrivi a ${email}. Rispondiamo entro 30 giorni.`],
            },
            {
              heading: '2. Autorità di controllo',
              paragraphs: ['Reclamo possibile presso l’AEPD (www.aepd.es).'],
            },
          ],
        },
      },
    },
    de: {
      modalTitle: 'Rechtliche Hinweise & DSGVO',
      tabs: {
        privacy: 'Datenschutz (DSGVO)',
        legal: 'Impressum',
        cookies: 'Cookies',
        rights: 'Ihre Rechte',
      },
      close: 'Schließen',
      contactButton: 'Rechte per E-Mail ausüben',
      aepdLabel: 'Spanische Datenschutzbehörde (AEPD)',
      content: {
        privacy: {
          title: 'Datenschutzerklärung',
          updatedLabel: 'Gemäß EU-Verordnung 2016/679 (DSGVO)',
          sections: [
            {
              heading: '1. Verantwortlicher',
              paragraphs: [
                `Verantwortlicher: ${name}. Anschrift: ${fullAddr}. E-Mail: ${email}${phone ? `. Telefon: ${phone}` : ''}.`,
              ],
            },
            {
              heading: '2. Erhobene Daten',
              paragraphs: [
                'Bei der Terminbuchung erfassen wir ausschließlich Vorname, Nachname, Telefonnummer, E-Mail-Adresse und optionale Hinweise.',
              ],
            },
            {
              heading: '3. Zweck und Rechtsgrundlage',
              paragraphs: [
                'Terminverwaltung und Versand von Bestätigungen. Rechtsgrundlage: Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO) und ausdrückliche Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).',
              ],
            },
            {
              heading: '4. Lokale Speicherung',
              paragraphs: [
                'Alle Daten liegen lokal auf dem eigenen Server von BlackBox Studio und werden nicht an Werbedritte weitergegeben.',
              ],
            },
          ],
        },
        legal: {
          title: 'Impressum',
          updatedLabel: 'Anbieterkennzeichnung',
          sections: [
            {
              heading: '1. Betreiber',
              paragraphs: [`${name}, ${fullAddr}. Kontakt: ${email}.`],
            },
          ],
        },
        cookies: {
          title: 'Cookie-Richtlinie',
          updatedLabel: 'Keine externen Werbe-Tracker',
          sections: [
            {
              heading: '1. Kategorien',
              paragraphs: [
                '• Notwendig (immer aktiv): Terminbuchung und Einwilligungsspeicher.',
                '• Präferenzen (optional): Speichert Ihre Sprache.',
                '• Statistiken (optional): Nur nach ausdrücklicher Zustimmung.',
              ],
            },
          ],
        },
        rights: {
          title: 'Ihre DSGVO-Rechte',
          updatedLabel: 'Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch & Übertragbarkeit',
          sections: [
            {
              heading: '1. Kontakt',
              paragraphs: [`Senden Sie Ihre Anfrage an ${email}. Bearbeitung innerhalb von 30 Tagen.`],
            },
            {
              heading: '2. Aufsichtsbehörde',
              paragraphs: ['Beschwerderecht bei der AEPD (www.aepd.es).'],
            },
          ],
        },
      },
    },
    ar: {
      modalTitle: 'المعلومات القانونية وحماية البيانات (RGPD)',
      tabs: {
        privacy: 'الخصوصية (RGPD)',
        legal: 'إشعار قانوني',
        cookies: 'ملفات الارتباط',
        rights: 'حقوقك',
      },
      close: 'إغلاق',
      contactButton: 'ممارسة الحقوق عبر البريد',
      aepdLabel: 'الوكالة الإسبانية لحماية البيانات (AEPD)',
      content: {
        privacy: {
          title: 'سياسة الخصوصية وحماية البيانات',
          updatedLabel: 'وفقًا للائحة الأوروبية 2016/679 (RGPD)',
          sections: [
            {
              heading: '1. المسؤول عن المعالجة',
              paragraphs: [
                `المسؤول: ${name}. العنوان: ${fullAddr}. البريد الإلكتروني: ${email}${phone ? `. الهاتف: ${phone}` : ''}.`,
              ],
            },
            {
              heading: '2. البيانات التي نجمعها',
              paragraphs: [
                'عند الحجز نجمع فقط البيانات الضرورية: الاسم الأول، اسم العائلة، رقم الهاتف، البريد الإلكتروني وأي ملاحظات اختيارية.',
              ],
            },
            {
              heading: '3. الغرض والأساس القانوني',
              paragraphs: [
                'إدارة الموعد وإرسال التأكيدات والتعديلات. الأساس القانوني: تنفيذ الحجز (المادة 6.1.b) وموافقتك الصريحة (المادة 6.1.a).',
              ],
            },
            {
              heading: '4. التخزين المحلي',
              paragraphs: [
                'تُحفظ جميع البيانات محليًا على خادم BlackBox Studio الخاص ولا تُباع أو تُشارك مع أطراف خارجية لأغراض إعلانية.',
              ],
            },
          ],
        },
        legal: {
          title: 'إشعار قانوني',
          updatedLabel: 'شروط استخدام الموقع',
          sections: [
            {
              heading: '1. المالك',
              paragraphs: [`هذا الموقع مملوك لـ ${name}، ${fullAddr}. للتواصل: ${email}.`],
            },
          ],
        },
        cookies: {
          title: 'سياسة ملفات الارتباط',
          updatedLabel: 'لا نستخدم ملفات تتبع إعلانية خارجية',
          sections: [
            {
              heading: '1. الفئات',
              paragraphs: [
                '• ضرورية (نشطة دائمًا): لإدارة الحجز وحفظ تفضيلات الخصوصية.',
                '• تفضيلات (اختيارية): لحفظ اللغة المختارة.',
                '• إحصائيات (اختيارية): تُفعّل فقط عند موافقتك الصريحة.',
              ],
            },
          ],
        },
        rights: {
          title: 'حقوقك وفق RGPD',
          updatedLabel: 'الوصول والتعديل والحذف والتقييد والاعتراض ونقل البيانات',
          sections: [
            {
              heading: '1. كيفية ممارسة الحقوق',
              paragraphs: [`أرسل رسالة إلى ${email} توضح فيها طلبك، وسنرد خلال مدة أقصاها 30 يومًا.`],
            },
            {
              heading: '2. الجهة الرقابية',
              paragraphs: ['يمكنك التقدم بشكوى لدى الوكالة الإسبانية لحماية البيانات (www.aepd.es).'],
            },
          ],
        },
      },
    },
  };

  return base[locale];
}
