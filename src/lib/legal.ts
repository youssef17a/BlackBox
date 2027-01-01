import type { PublicLegalInfo, StudioSettings } from '../types.ts';
import type { SupportedLocale } from './i18n.ts';

export type LegalTabId = 'privacy' | 'terms' | 'legal' | 'cookies' | 'rights';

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
  openStandalone: string;
  backToSite: string;
  contactButton: string;
  aepdLabel: string;
  consumLabel: string;
  content: Record<LegalTabId, LegalTabContent>;
}

const LEGAL_UPDATED_DATE = '2027-01-01';

export function getLegalCopy(
  studio: StudioSettings,
  locale: SupportedLocale,
  legalInfo?: PublicLegalInfo,
): LegalCopy {
  const fullAddr = [studio.address, studio.city].filter(Boolean).join(', ') || 'Barcelona, España';
  const email = studio.email || 'boxstudio78@gmail.com';
  const phone = studio.phone || '';
  const name = studio.name || 'BlackBox Studio';
  const legalName = (legalInfo?.legalName || name).trim();
  const cif = (legalInfo?.cif || '').trim();
  const cifLabel = cif ? ` · CIF/NIF: ${cif}` : ' · CIF/NIF: disponible en el establecimiento y en la factura simplificada';
  const vatRate = legalInfo?.vatRate ?? 21;
  const vatIncluded = legalInfo?.vatIncluded ?? true;
  const vatTextEs = vatIncluded ? `IVA incluido (${vatRate}%)` : `más IVA (${vatRate}%)`;
  const vatTextCa = vatIncluded ? `IVA inclòs (${vatRate}%)` : `més IVA (${vatRate}%)`;
  const vatTextEn = vatIncluded ? `VAT included (${vatRate}%)` : `plus VAT (${vatRate}%)`;
  const website = studio.website || 'https://blackboxstudio.es';
  const cancellation =
    studio.cancellationPolicy ||
    'Las modificaciones o cancelaciones pueden solicitarse hasta 2 horas antes de la hora reservada.';

  const base: Record<SupportedLocale, LegalCopy> = {
    es: {
      modalTitle: 'Información legal, privacidad y consumo',
      tabs: {
        privacy: 'Privacidad (RGPD)',
        terms: 'Términos y condiciones',
        legal: 'Aviso legal',
        cookies: 'Cookies y terceros',
        rights: 'Tus derechos',
      },
      close: 'Cerrar',
      openStandalone: 'Abrir en página completa',
      backToSite: 'Volver a la web',
      contactButton: 'Ejercer derechos por correo',
      aepdLabel: 'AEPD (Protección de datos)',
      consumLabel: 'Agència Catalana del Consum',
      content: {
        privacy: {
          title: 'Política de privacidad y protección de datos',
          updatedLabel: `Actualizada: ${LEGAL_UPDATED_DATE} · Conforme al RGPD (UE) 2016/679 y la LOPDGDD 3/2018`,
          sections: [
            {
              heading: '1. Responsable del tratamiento',
              paragraphs: [
                `Titular: ${legalName}${cifLabel}. Nombre comercial: ${name}. Domicilio: ${fullAddr}. Correo electrónico: ${email}${phone ? `. Teléfono: ${phone}` : ''}. Web: ${website}.`,
              ],
            },
            {
              heading: '2. Datos personales que recogemos',
              paragraphs: [
                'Al reservar una cita recogemos únicamente los datos estrictamente necesarios: nombre, apellidos, número de teléfono, correo electrónico, servicio/barbero elegido, fecha y hora, idioma de comunicación, y comentarios opcionales que nos facilites.',
                'En el momento de la reserva también guardamos la fecha, hora y versión del consentimiento otorgado (v2.0) como prueba de cumplimiento normativo.',
              ],
            },
            {
              heading: '3. Finalidad y base jurídica',
              paragraphs: [
                'Tratamos tus datos para gestionar tu cita, asignar barbero y silla, enviarte correos transaccionales (confirmación, cambios, cancelaciones, aviso de cita completada e invitación voluntaria a valorar el servicio en Google Maps) y emitir el tiquet o factura simplificada cuando proceda.',
                'No enviamos publicidad masiva ni cedemos tus datos a terceros con fines comerciales.',
                'Bases jurídicas: ejecución del servicio o reserva solicitada (art. 6.1.b RGPD), consentimiento expreso al marcar la casilla del formulario (art. 6.1.a RGPD) y cumplimiento de obligaciones fiscales y contables en España (art. 6.1.c RGPD).',
              ],
            },
            {
              heading: '4. Destinatarios, incrustados de terceros y transferencias',
              paragraphs: [
                'Los datos y fotografías de la web se alojan en el servidor gestionado por BlackBox Studio.',
                '• Correo transaccional (SMTP): si está activado el envío de correos a través de Gmail/Google, los mensajes de cita se procesan por Google Ireland Ltd. / Google LLC bajo el Marco de Privacidad de Datos UE-EE. UU. y cláusulas contractuales tipo.',
                '• Mapa interactivo (OpenStreetMap): no se carga automáticamente sin tu permiso; solo se conecta cuando aceptas las preferencias opcionales o pulsas «Cargar mapa interactivo». Al cargarse, OpenStreetMap recibe tu dirección IP.',
                '• Tipografías web (Google Fonts): la interfaz carga fuentes desde Google Fonts (sin cookies ni perfilado publicitario, transmitiendo únicamente la petición técnica/IP para descargar los archivos de letra).',
              ],
            },
            {
              heading: '5. Plazos de conservación',
              paragraphs: [
                '• Datos de citas e historial: mientras mantengas relación con el estudio o hasta que solicites su supresión.',
                '• Facturas simplificadas / tiquets fiscales: entre 4 y 6 años en cumplimiento de la Ley General Tributaria (art. 66) y el Código de Comercio (art. 30).',
                '• Consentimientos: el tiempo necesario para acreditar el cumplimiento legal.',
              ],
            },
            {
              heading: '6. Seguridad y menores de edad',
              paragraphs: [
                'Aplicamos autenticación reforzada (MFA), contraseñas cifradas (scrypt), cookies de sesión protegidas (HttpOnly), control de acceso por roles y copias de seguridad locales restringidas.',
                'Las reservas online están destinadas a mayores de 14 años (art. 7 LOPDGDD). Para menores de 14 años se requiere autorización del padre, madre o tutor legal.',
              ],
            },
          ],
        },
        terms: {
          title: 'Términos y condiciones de reserva y servicio',
          updatedLabel: `Actualizada: ${LEGAL_UPDATED_DATE} · LGDCU (RDL 1/2007), LSSI-CE 34/2002 y Codi de Consum de Catalunya (Llei 22/2010)`,
          sections: [
            {
              heading: '1. Objeto y precios',
              paragraphs: [
                `Estas condiciones regulan la reserva previa y prestación de servicios de barbería en ${name} (${fullAddr}). Todos los precios publicados están expresados en euros (€) con ${vatTextEs} y no incluyen gastos ocultos.`,
                'El pago se realiza presencialmente en el estudio mediante Efectivo, Tarjeta o Bizum, emitiéndose tiquet / factura simplificada conforme al Real Decreto 1619/2012.',
              ],
            },
            {
              heading: '2. Reservas, modificaciones y cancelaciones',
              paragraphs: [
                'Al confirmar una reserva online recibirás un código y enlace personal para consultar, modificar o cancelar tu cita.',
                cancellation,
                'Te rogamos puntualidad (5 minutos antes). En caso de retraso superior a 10–15 minutos, el barbero podría ajustar el servicio o reprogramar la cita para no afectar al siguiente cliente.',
              ],
            },
            {
              heading: '3. Derecho de desistimiento',
              paragraphs: [
                'Conforme al art. 103.l del Real Decreto Legislativo 1/2007 (LGDCU), los servicios de barbería prestados con fecha u hora específica no están sujetos al derecho general de desistimiento de 14 días, sin perjuicio de la política flexible de cancelación indicada arriba.',
              ],
            },
            {
              heading: '4. Hojas oficiales de reclamación (Barcelona / Cataluña)',
              paragraphs: [
                `Conforme al Codi de Consum de Catalunya (Llei 22/2010), ${name} dispone de hojas oficiales de reclamación/queja/denuncia (Fulls oficials de reclamació) a disposición de cualquier cliente en el propio establecimiento.`,
                'También puedes acudir a la Agència Catalana del Consum (consum.gencat.cat · teléfono 012) o a la Oficina Municipal d’Informació al Consumidor (OMIC) del Ajuntament de Barcelona.',
              ],
            },
            {
              heading: '5. Atención en catalán y castellano',
              paragraphs: [
                'Conforme a la normativa lingüística aplicable en Cataluña (Llei 1/1998 y Llei 22/2010), atendemos y facilitamos la información esencial de servicios y condiciones en catalán y castellano, además de otros idiomas disponibles en el selector web.',
              ],
            },
            {
              heading: '6. Legislación aplicable y jurisdicción',
              paragraphs: [
                'Estas condiciones se rigen por la legislación española y catalana vigente. Para cualquier controversia, las partes se someten a los juzgados y tribunales competentes de Barcelona, sin perjuicio de los derechos que correspondan al consumidor en su domicilio legal.',
              ],
            },
          ],
        },
        legal: {
          title: 'Aviso legal y derechos de autor',
          updatedLabel: `Actualizada: ${LEGAL_UPDATED_DATE} · Conforme al art. 10 de la LSSI-CE 34/2002 y RDL 1/1996 (LPI)`,
          sections: [
            {
              heading: '1. Datos identificativos (LSSI-CE art. 10)',
              paragraphs: [
                `Titular: ${legalName}${cifLabel}.`,
                `Nombre comercial: ${name}. Domicilio del establecimiento: ${fullAddr}. Correo electrónico: ${email}${phone ? ` · Teléfono: ${phone}` : ''}. Dominio: ${website}.`,
              ],
            },
            {
              heading: '2. Derechos de autor y propiedad intelectual e industrial',
              paragraphs: [
                `© ${new Date().getFullYear()} ${name}. Todos los derechos reservados.`,
                `El logotipo de ${name}, su identidad visual, diseño, código fuente, textos, estructura de la web y fotografías del catálogo están protegidos por el Real Decreto Legislativo 1/1996 (Ley de Propiedad Intelectual) y la Ley 17/2001 de Marcas.`,
                'Queda prohibida la reproducción, distribución, comunicación pública, transformación o uso comercial total o parcial de cualquier contenido sin autorización previa y por escrito de su titular.',
              ],
            },
            {
              heading: '3. Uso del sitio web y enlaces externos',
              paragraphs: [
                'El usuario se compromete a aportar datos verídicos al reservar cita y a no realizar usos abusivos o fraudulentos del formulario. Los enlaces a terceros (Google Maps, Instagram, OpenStreetMap) tienen sus propias políticas de privacidad y condiciones de uso.',
              ],
            },
            {
              heading: '4. Limitación de responsabilidad',
              paragraphs: [
                `${name} procura mantener la web actualizada y disponible de forma continua, aunque no garantiza la ausencia puntual de interrupciones técnicas o de mantenimiento.`,
              ],
            },
          ],
        },
        cookies: {
          title: 'Política de cookies, analíticas y terceros',
          updatedLabel: `Versión 2.0 (${LEGAL_UPDATED_DATE}) · Guía de Cookies AEPD, art. 22.2 LSSI-CE y RGPD`,
          sections: [
            {
              heading: '1. Rastreo y analíticas',
              paragraphs: [
                'Actualmente esta web NO utiliza Google Analytics, Meta Pixel, publicidad comportamental ni cookies de rastreo comercial de terceros.',
                'La opción «Analíticas y mejora» del panel de consentimiento está desactivada por defecto; si en el futuro se activase una analítica interna anónima, solo funcionará con tu consentimiento previo y expreso.',
              ],
            },
            {
              heading: '2. Inventario de cookies y almacenamiento local',
              paragraphs: [
                '• blackbox_cookie_consent (localStorage · Necesaria · 12 meses): guarda tu elección de privacidad para no volver a preguntar en cada visita.',
                '• bb_admin_session (Cookie HttpOnly · Necesaria · solo personal del estudio · 12 h o 30 días con «Recordarme»): mantiene la sesión del panel de administración de forma segura.',
                '• blackbox_locale (localStorage · Preferencias · opcional): recuerda tu idioma preferido únicamente si aceptas la categoría «Preferencias».',
              ],
            },
            {
              heading: '3. Contenidos incrustados de terceros',
              paragraphs: [
                '• Mapa interactivo (OpenStreetMap): bloqueado por defecto hasta que aceptes «Preferencias» o pulses manualmente «Cargar mapa interactivo». OpenStreetMap puede recibir tu dirección IP al mostrar los mosaicos del mapa.',
                '• Tipografías (Google Fonts): archivos de letra servidos desde Google Fonts sin instalar cookies de seguimiento.',
                '• Enlaces externos (Google Maps, Instagram, WhatsApp): solo se conectan si tú haces clic voluntariamente para abrirlos.',
              ],
            },
            {
              heading: '4. Cómo cambiar o retirar tu consentimiento',
              paragraphs: [
                'Puedes modificar o revocar tu decisión en cualquier momento pulsando «Preferencias de cookies» en el pie de página. También puedes borrar cookies y almacenamiento local desde la configuración de tu navegador (Chrome, Safari, Firefox, Edge).',
              ],
            },
          ],
        },
        rights: {
          title: 'Ejercicio de tus derechos RGPD',
          updatedLabel: 'Acceso, rectificación, supresión, oposición, limitación y portabilidad',
          sections: [
            {
              heading: '1. Tus derechos legales',
              paragraphs: [
                'Puedes solicitar gratuitamente: acceso a tus datos, rectificación de datos inexactos, supresión (derecho al olvido), limitación del tratamiento, oposición al tratamiento y portabilidad de tus datos en formato estructurado.',
                'También tienes derecho a retirar tu consentimiento en cualquier momento sin que ello afecte a la licitud del tratamiento previo.',
              ],
            },
            {
              heading: '2. Cómo ejercerlos',
              paragraphs: [
                `Envía un correo a ${email} indicando tu nombre completo, el correo utilizado en la reserva y el derecho que deseas ejercer. Responderemos en un plazo máximo de 30 días naturales conforme al art. 12 RGPD.`,
              ],
            },
            {
              heading: '3. Autoridad de control',
              paragraphs: [
                'Si consideras que tus derechos no han sido atendidos correctamente, puedes presentar una reclamación ante la Agencia Española de Protección de Datos (www.aepd.es) — y en el ámbito de Cataluña para entidades del sector público catalán, existe igualmente la APDCAT (apdcat.gencat.cat).',
              ],
            },
          ],
        },
      },
    },
    ca: {
      modalTitle: 'Informació legal, privadesa i consum',
      tabs: {
        privacy: 'Privadesa (RGPD)',
        terms: 'Termes i condicions',
        legal: 'Avís legal',
        cookies: 'Cookies i tercers',
        rights: 'Els teus drets',
      },
      close: 'Tancar',
      openStandalone: 'Obrir en pàgina completa',
      backToSite: 'Tornar al web',
      contactButton: 'Exercir drets per correu',
      aepdLabel: 'AEPD (Protecció de dades)',
      consumLabel: 'Agència Catalana del Consum',
      content: {
        privacy: {
          title: 'Política de privadesa i protecció de dades',
          updatedLabel: `Actualitzada: ${LEGAL_UPDATED_DATE} · Conforme al RGPD (UE) 2016/679 i la LOPDGDD 3/2018`,
          sections: [
            {
              heading: '1. Responsable del tractament',
              paragraphs: [
                `Titular: ${legalName}${cifLabel}. Nom comercial: ${name}. Adreça: ${fullAddr}. Correu electrònic: ${email}${phone ? `. Telèfon: ${phone}` : ''}. Web: ${website}.`,
              ],
            },
            {
              heading: '2. Dades personals que recollim',
              paragraphs: [
                'Quan reserves una cita recollim únicament les dades necessàries: nom, cognoms, telèfon, correu electrònic, servei/barber, data i hora, idioma i comentaris opcionals, així com la data i versió del consentiment (v2.0).',
              ],
            },
            {
              heading: '3. Finalitat i base jurídica',
              paragraphs: [
                'Gestionar la cita, assignar barber i cadira, enviar correus transaccionals (confirmació, canvis, cancel·lacions i agraïment amb enllaç voluntari a Google Maps) i emetre la factura simplificada. No enviem publicitat ni venem dades.',
                'Bases jurídiques: execució del servei (art. 6.1.b RGPD), consentiment exprés (art. 6.1.a RGPD) i obligacions fiscals i comptables (art. 6.1.c RGPD).',
              ],
            },
            {
              heading: '4. Tercers i conservació',
              paragraphs: [
                '• Mapa interactiu (OpenStreetMap): bloquejat per defecte fins que ho acceptis o cliquis per carregar-lo.',
                '• Tipografies (Google Fonts): carregades sense cookies de seguiment publicitari.',
                '• Correu SMTP: els avisos de reserva es poden processar mitjançant Google/Gmail sota garanties europees.',
                '• Conservació fiscal dels tiquets/factures simplificades: entre 4 i 6 anys segons la normativa vigent.',
              ],
            },
            {
              heading: '5. Seguretat i menors',
              paragraphs: [
                'Apliquem autenticació reforçada (MFA), contrasenyes xifrades, cookies HttpOnly protegides i còpies locals restringides. Reserves online per a majors de 14 anys (menors amb autorització legal).',
              ],
            },
          ],
        },
        terms: {
          title: 'Termes i condicions de reserva i servei',
          updatedLabel: `Actualitzada: ${LEGAL_UPDATED_DATE} · LGDCU (RDL 1/2007), LSSI-CE 34/2002 i Codi de Consum de Catalunya (Llei 22/2010)`,
          sections: [
            {
              heading: '1. Preus i pagament',
              paragraphs: [
                `Tots els preus mostrats estan en euros (€) amb ${vatTextCa}. El pagament es fa a l’estudi amb Efectiu, Targeta o Bizum i s’emet tiquet / factura simplificada (RD 1619/2012).`,
              ],
            },
            {
              heading: '2. Modificacions, cancel·lacions i desistiment',
              paragraphs: [
                cancellation,
                'D’acord amb l’art. 103.l del RDL 1/2007 (LGDCU), els serveis amb data i hora concreta estan exempts del dret general de desistiment de 14 dies.',
              ],
            },
            {
              heading: '3. Fulls oficials de reclamació (Barcelona / Catalunya)',
              paragraphs: [
                `Conforme al Codi de Consum de Catalunya (Llei 22/2010), ${name} disposa de fulls oficials de reclamació/queixa/denúncia a l’establiment. També pots contactar amb l’Agència Catalana del Consum (consum.gencat.cat · telèfon 012) o l’OMIC de Barcelona.`,
              ],
            },
            {
              heading: '4. Jurisdicció',
              paragraphs: [
                'Aquestes condicions es regeixen per la legislació espanyola i catalana. Per a qualsevol controvèrsia seran competents els jutjats de Barcelona, sense perjudici dels drets del consumidor.',
              ],
            },
          ],
        },
        legal: {
          title: 'Avís legal i drets d’autor',
          updatedLabel: `Actualitzada: ${LEGAL_UPDATED_DATE} · LSSI-CE art. 10 i RDL 1/1996 (LPI)`,
          sections: [
            {
              heading: '1. Identificació del titular',
              paragraphs: [
                `Titular: ${legalName}${cifLabel}. Nom comercial: ${name}. Adreça: ${fullAddr}. Contacte: ${email}${phone ? ` · ${phone}` : ''}. Domini: ${website}.`,
              ],
            },
            {
              heading: '2. Drets d’autor i propietat intel·lectual',
              paragraphs: [
                `© ${new Date().getFullYear()} ${name}. Tots els drets reservats.`,
                `El logotip, disseny, codi, textos i fotografies estan protegits per la Llei de Propietat Intel·lectual (RDL 1/1996) i la Llei de Marques (17/2001). Prohibida la reproducció sense autorització escrita.`,
              ],
            },
          ],
        },
        cookies: {
          title: 'Política de cookies, analítiques i tercers',
          updatedLabel: `Versió 2.0 (${LEGAL_UPDATED_DATE}) · Art. 22.2 LSSI-CE i Guia AEPD`,
          sections: [
            {
              heading: '1. Rastreadors i analítiques',
              paragraphs: [
                'Aquest web NO utilitza Google Analytics, Meta Pixel ni cookies publicitàries de tercers.',
              ],
            },
            {
              heading: '2. Emmagatzematge utilitzat',
              paragraphs: [
                '• blackbox_cookie_consent (localStorage · Necessària · 12 mesos): desa la teva decisió de privadesa.',
                '• bb_admin_session (Cookie HttpOnly · Necessària · només equip): manté la sessió del panell d’administració.',
                '• blackbox_locale (localStorage · Preferències · opcional): recorda el teu idioma.',
                '• OpenStreetMap: només es carrega amb el teu permís o clic explícit.',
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
                'Pots reclamar davant l’Agència Espanyola de Protecció de Dades (www.aepd.es) — i en l’àmbit públic català existeix l’APDCAT (apdcat.gencat.cat).',
              ],
            },
          ],
        },
      },
    },
    en: {
      modalTitle: 'Legal Information, Privacy & Consumer Rights',
      tabs: {
        privacy: 'Privacy (GDPR)',
        terms: 'Terms & Conditions',
        legal: 'Legal notice',
        cookies: 'Cookies & 3rd parties',
        rights: 'Your rights',
      },
      close: 'Close',
      openStandalone: 'Open full page',
      backToSite: 'Back to website',
      contactButton: 'Exercise rights via email',
      aepdLabel: 'AEPD (Data protection)',
      consumLabel: 'Catalan Consumer Agency',
      content: {
        privacy: {
          title: 'Privacy & Data Protection Policy',
          updatedLabel: `Updated: ${LEGAL_UPDATED_DATE} · EU GDPR 2016/679 & Spanish LOPDGDD 3/2018`,
          sections: [
            {
              heading: '1. Data controller',
              paragraphs: [
                `Controller: ${legalName}${cifLabel}. Trading name: ${name}. Address: ${fullAddr}. Email: ${email}${phone ? `. Phone: ${phone}` : ''}. Website: ${website}.`,
              ],
            },
            {
              heading: '2. Data collected',
              paragraphs: [
                'We collect only the details needed to manage your appointment: first name, last name, phone, email, chosen service/barber, date/time, preferred language, optional notes, and timestamped consent record (v2.0).',
              ],
            },
            {
              heading: '3. Purpose, legal basis & retention',
              paragraphs: [
                'Booking administration, transactional confirmation/change emails, and simplified tax receipts where applicable. No marketing spam or data sales. Legal basis: contract performance (Art. 6(1)(b)), explicit consent (Art. 6(1)(a)), and Spanish tax law (Art. 6(1)(c)). Simplified receipts are kept for 4–6 years as required by Spanish law.',
              ],
            },
            {
              heading: '4. Third-party services & embeds',
              paragraphs: [
                '• OpenStreetMap embed: blocked by default until you consent or click to load the interactive map.',
                '• Google Fonts: used for typography without advertising cookies.',
                '• Transactional email (SMTP/Gmail): used strictly to send appointment messages.',
              ],
            },
          ],
        },
        terms: {
          title: 'Terms & Conditions of Booking and Service',
          updatedLabel: `Updated: ${LEGAL_UPDATED_DATE} · Spanish LGDCU, LSSI-CE & Catalan Consumer Code`,
          sections: [
            {
              heading: '1. Prices & payment',
              paragraphs: [
                `All prices are shown in euros (€) with ${vatTextEn}. Payment is made at the studio by Cash, Card, or Bizum with a simplified receipt issued under Spanish RD 1619/2012.`,
              ],
            },
            {
              heading: '2. Cancellations & withdrawal exception',
              paragraphs: [
                cancellation,
                'Under Art. 103.l of Spanish LGDCU (RDL 1/2007), time-specific grooming appointments are exempt from the 14-day statutory withdrawal right.',
              ],
            },
            {
              heading: '3. Official complaint forms (Barcelona / Catalonia)',
              paragraphs: [
                `Official complaint forms (Fulls oficials de reclamació) are available in-store under Catalan Law 22/2010. Consumers may also contact the Agència Catalana del Consum (consum.gencat.cat · 012) or Barcelona OMIC.`,
              ],
            },
          ],
        },
        legal: {
          title: 'Legal notice & Copyright',
          updatedLabel: `Updated: ${LEGAL_UPDATED_DATE} · LSSI-CE Art. 10 & Spanish IP Law`,
          sections: [
            {
              heading: '1. Owner identification',
              paragraphs: [`${legalName}${cifLabel}. ${name}, ${fullAddr}. Contact: ${email}.`],
            },
            {
              heading: '2. Copyright & intellectual property',
              paragraphs: [
                `© ${new Date().getFullYear()} ${name}. All rights reserved. Logos, design, code, text, and photographs are protected under Spanish Intellectual Property Law (RDL 1/1996) and Trademark Law (17/2001).`,
              ],
            },
          ],
        },
        cookies: {
          title: 'Cookie, Analytics & Third-Party Policy',
          updatedLabel: `Version 2.0 (${LEGAL_UPDATED_DATE}) · No advertising trackers`,
          sections: [
            {
              heading: '1. Analytics & trackers',
              paragraphs: [
                'This website does NOT load Google Analytics, Meta Pixel, or third-party advertising trackers.',
              ],
            },
            {
              heading: '2. Storage inventory',
              paragraphs: [
                '• blackbox_cookie_consent (localStorage · Essential · 12 months): stores your privacy preference.',
                '• bb_admin_session (HttpOnly cookie · Essential · staff only): secures admin sessions.',
                '• blackbox_locale (localStorage · Preferences · optional): remembers your chosen language.',
                '• OpenStreetMap: loads only after explicit opt-in or click.',
              ],
            },
          ],
        },
        rights: {
          title: 'Your GDPR Rights',
          updatedLabel: 'Access, rectification, erasure, restriction, objection & portability',
          sections: [
            {
              heading: '1. Exercise your rights',
              paragraphs: [
                `Email ${email} with your full name and booking email. We respond within 30 days. You may also lodge a complaint with the AEPD (www.aepd.es).`,
              ],
            },
          ],
        },
      },
    },
    fr: {
      modalTitle: 'Mentions légales, confidentialité et consommation',
      tabs: {
        privacy: 'Confidentialité (RGPD)',
        terms: 'Conditions générales',
        legal: 'Mentions légales',
        cookies: 'Cookies et tiers',
        rights: 'Vos droits',
      },
      close: 'Fermer',
      openStandalone: 'Ouvrir en pleine page',
      backToSite: 'Retour au site',
      contactButton: 'Exercer mes droits par e-mail',
      aepdLabel: 'AEPD (Protection des données)',
      consumLabel: 'Agència Catalana del Consum',
      content: {
        privacy: {
          title: 'Politique de confidentialité',
          updatedLabel: `Mise à jour : ${LEGAL_UPDATED_DATE} · RGPD (UE) 2016/679 et LOPDGDD espagnole`,
          sections: [
            {
              heading: '1. Responsable',
              paragraphs: [
                `${legalName}${cifLabel}. ${name}, ${fullAddr}. E-mail : ${email}${phone ? `. Tél. : ${phone}` : ''}.`,
              ],
            },
            {
              heading: '2. Données, finalité et tiers',
              paragraphs: [
                'Données collectées uniquement pour gérer les réservations et justificatifs fiscaux (aucun démarchage publicitaire). La carte OpenStreetMap n’est chargée qu’avec votre accord. Google Fonts charge les polices sans cookies publicitaires.',
              ],
            },
          ],
        },
        terms: {
          title: 'Conditions générales de réservation',
          updatedLabel: `Mise à jour : ${LEGAL_UPDATED_DATE} · LGDCU, LSSI-CE et Code de la consommation de Catalogne`,
          sections: [
            {
              heading: '1. Prix, annulations et réclamations',
              paragraphs: [
                `Prix affichés en euros (€) ${vatIncluded ? `TTC (${vatRate}%)` : `HT (+${vatRate}%)`}. Paiement sur place : Espèces, Carte ou Bizum. ${cancellation}`,
                'Des formulaires officiels de réclamation (Fulls oficials de reclamació) sont disponibles sur place conformément à la loi catalane 22/2010 (consum.gencat.cat).',
              ],
            },
          ],
        },
        legal: {
          title: 'Mentions légales et droits d’auteur',
          updatedLabel: `Mise à jour : ${LEGAL_UPDATED_DATE}`,
          sections: [
            {
              heading: '1. Éditeur et propriété intellectuelle',
              paragraphs: [
                `© ${new Date().getFullYear()} ${name}. Tous droits réservés. ${legalName}${cifLabel}, ${fullAddr}.`,
              ],
            },
          ],
        },
        cookies: {
          title: 'Politique de cookies',
          updatedLabel: `Version 2.0 (${LEGAL_UPDATED_DATE}) · Sans traceurs publicitaires`,
          sections: [
            {
              heading: '1. Inventaire',
              paragraphs: [
                'Aucun Google Analytics ni Meta Pixel. Uniquement : blackbox_cookie_consent (nécessaire), bb_admin_session (admin uniquement) et blackbox_locale (optionnel). Carte OpenStreetMap bloquée par défaut.',
              ],
            },
          ],
        },
        rights: {
          title: 'Vos droits RGPD',
          updatedLabel: 'Accès, rectification, suppression, limitation, opposition et portabilité',
          sections: [
            {
              heading: '1. Contact',
              paragraphs: [
                `Écrivez à ${email} (réponse sous 30 jours). Autorité de contrôle : AEPD (www.aepd.es).`,
              ],
            },
          ],
        },
      },
    },
    it: {
      modalTitle: 'Informazioni legali, privacy e consumo',
      tabs: {
        privacy: 'Privacy (GDPR)',
        terms: 'Termini e condizioni',
        legal: 'Note legali',
        cookies: 'Cookie e terze parti',
        rights: 'I tuoi diritti',
      },
      close: 'Chiudi',
      openStandalone: 'Apri a pagina intera',
      backToSite: 'Torna al sito',
      contactButton: 'Esercita i diritti via email',
      aepdLabel: 'AEPD (Protezione dati)',
      consumLabel: 'Agència Catalana del Consum',
      content: {
        privacy: {
          title: 'Informativa sulla privacy',
          updatedLabel: `Aggiornata: ${LEGAL_UPDATED_DATE} · GDPR (UE) 2016/679 e LOPDGDD`,
          sections: [
            {
              heading: '1. Titolare e dati',
              paragraphs: [
                `${legalName}${cifLabel}. ${name}, ${fullAddr}. Email: ${email}. Solo dati necessari alla prenotazione; nessun marketing o vendita di dati. Mappa OpenStreetMap bloccata fino al consenso.`,
              ],
            },
          ],
        },
        terms: {
          title: 'Termini e condizioni',
          updatedLabel: `Aggiornata: ${LEGAL_UPDATED_DATE} · Normativa spagnola e catalana`,
          sections: [
            {
              heading: '1. Prezzi, disdette e reclami',
              paragraphs: [
                `Prezzi in EUR (€) ${vatIncluded ? `IVA inclusa (${vatRate}%)` : `+ IVA (${vatRate}%)`}. Pagamento in sede (Contanti, Carta, Bizum). ${cancellation} Moduli ufficiali di reclamo disponibili in negozio (consum.gencat.cat).`,
              ],
            },
          ],
        },
        legal: {
          title: 'Note legali e copyright',
          updatedLabel: `Aggiornata: ${LEGAL_UPDATED_DATE}`,
          sections: [
            {
              heading: '1. Titolare',
              paragraphs: [`© ${new Date().getFullYear()} ${name}. Tutti i diritti riservati. ${legalName}${cifLabel}, ${fullAddr}.`],
            },
          ],
        },
        cookies: {
          title: 'Cookie e terze parti',
          updatedLabel: `Versione 2.0 (${LEGAL_UPDATED_DATE})`,
          sections: [
            {
              heading: '1. Dettaglio',
              paragraphs: [
                'Nessun Google Analytics o Meta Pixel. Solo blackbox_cookie_consent (necessario), bb_admin_session (solo staff) e blackbox_locale (opzionale).',
              ],
            },
          ],
        },
        rights: {
          title: 'I tuoi diritti GDPR',
          updatedLabel: 'Accesso, rettifica, cancellazione, opposizione e portabilità',
          sections: [
            {
              heading: '1. Contatto',
              paragraphs: [`Scrivi a ${email} (risposta entro 30 giorni). Autorità: AEPD (www.aepd.es).`],
            },
          ],
        },
      },
    },
    de: {
      modalTitle: 'Rechtliche Hinweise, Datenschutz & Verbraucherrechte',
      tabs: {
        privacy: 'Datenschutz',
        terms: 'AGB',
        legal: 'Impressum',
        cookies: 'Cookies & Drittanbieter',
        rights: 'Ihre Rechte',
      },
      close: 'Schließen',
      openStandalone: 'Als eigene Seite öffnen',
      backToSite: 'Zurück zur Website',
      contactButton: 'Rechte per E-Mail ausüben',
      aepdLabel: 'AEPD (Datenschutz)',
      consumLabel: 'Agència Catalana del Consum',
      content: {
        privacy: {
          title: 'Datenschutzerklärung',
          updatedLabel: `Stand: ${LEGAL_UPDATED_DATE} · DSGVO (EU) 2016/679 & spanische LOPDGDD`,
          sections: [
            {
              heading: '1. Verantwortlicher & Datenverarbeitung',
              paragraphs: [
                `${legalName}${cifLabel}. ${name}, ${fullAddr}. E-Mail: ${email}. Keine Werbung oder Datenweitergabe. OpenStreetMap wird erst nach Klick/Einwilligung geladen.`,
              ],
            },
          ],
        },
        terms: {
          title: 'Allgemeine Geschäftsbedingungen',
          updatedLabel: `Stand: ${LEGAL_UPDATED_DATE} · Spanisches & katalanisches Verbraucherrecht`,
          sections: [
            {
              heading: '1. Preise, Stornierung & Beschwerden',
              paragraphs: [
                `Preise in EUR (€) ${vatIncluded ? `inkl. MwSt. (${vatRate}%)` : `zzgl. MwSt. (${vatRate}%)`}. Zahlung vor Ort (Bar, Karte, Bizum). ${cancellation} Offizielle Beschwerdeformulare vor Ort verfügbar (consum.gencat.cat).`,
              ],
            },
          ],
        },
        legal: {
          title: 'Impressum & Urheberrecht',
          updatedLabel: `Stand: ${LEGAL_UPDATED_DATE}`,
          sections: [
            {
              heading: '1. Anbieter',
              paragraphs: [`© ${new Date().getFullYear()} ${name}. Alle Rechte vorbehalten. ${legalName}${cifLabel}, ${fullAddr}.`],
            },
          ],
        },
        cookies: {
          title: 'Cookie-Richtlinie',
          updatedLabel: `Version 2.0 (${LEGAL_UPDATED_DATE})`,
          sections: [
            {
              heading: '1. Übersicht',
              paragraphs: [
                'Kein Google Analytics oder Meta Pixel. Nur blackbox_cookie_consent (notwendig), bb_admin_session (nur Team) und blackbox_locale (optional).',
              ],
            },
          ],
        },
        rights: {
          title: 'Ihre DSGVO-Rechte',
          updatedLabel: 'Auskunft, Berichtigung, Löschung, Widerspruch & Übertragbarkeit',
          sections: [
            {
              heading: '1. Kontakt',
              paragraphs: [`Anfragen an ${email} (Antwort binnen 30 Tagen). Aufsicht: AEPD (www.aepd.es).`],
            },
          ],
        },
      },
    },
    ar: {
      modalTitle: 'المعلومات القانونية والخصوصية وحقوق المستهلك',
      tabs: {
        privacy: 'الخصوصية (RGPD)',
        terms: 'الشروط والأحكام',
        legal: 'إشعار قانوني',
        cookies: 'ملفات الارتباط',
        rights: 'حقوقك',
      },
      close: 'إغلاق',
      openStandalone: 'فتح كصفحة كاملة',
      backToSite: 'العودة إلى الموقع',
      contactButton: 'ممارسة الحقوق عبر البريد',
      aepdLabel: 'AEPD (حماية البيانات)',
      consumLabel: 'وكالة المستهلك الكتالونية',
      content: {
        privacy: {
          title: 'سياسة الخصوصية وحماية البيانات',
          updatedLabel: `محدّثة: ${LEGAL_UPDATED_DATE} · وفق اللائحة الأوروبية RGPD والقانون الإسباني`,
          sections: [
            {
              heading: '1. المسؤول عن البيانات',
              paragraphs: [
                `${legalName}${cifLabel}. ${name}، ${fullAddr}. البريد: ${email}. لا نبيع البيانات ولا نرسل رسائل تسويقية. خريطة OpenStreetMap لا تُحمَّل إلا بموافقتك أو نقرك.`,
              ],
            },
          ],
        },
        terms: {
          title: 'الشروط والأحكام',
          updatedLabel: `محدّثة: ${LEGAL_UPDATED_DATE} · قوانين برشلونة وكاتالونيا وإسبانيا`,
          sections: [
            {
              heading: '1. الأسعار والإلغاء والشكاوى',
              paragraphs: [
                `الأسعار باليورو (€) ${vatIncluded ? `شاملة الضريبة (${vatRate}%)` : `غير شاملة الضريبة (${vatRate}%)`}. الدفع في الصالون (نقدًا، بطاقة، Bizum). ${cancellation} تتوفر نماذج الشكاوى الرسمية في المحل (consum.gencat.cat).`,
              ],
            },
          ],
        },
        legal: {
          title: 'إشعار قانوني وحقوق النشر',
          updatedLabel: `محدّثة: ${LEGAL_UPDATED_DATE}`,
          sections: [
            {
              heading: '1. الملكية الفكرية',
              paragraphs: [`© ${new Date().getFullYear()} ${name}. جميع الحقوق محفوظة. ${legalName}${cifLabel}، ${fullAddr}.`],
            },
          ],
        },
        cookies: {
          title: 'سياسة ملفات الارتباط',
          updatedLabel: `الإصدار 2.0 (${LEGAL_UPDATED_DATE})`,
          sections: [
            {
              heading: '1. التفاصيل',
              paragraphs: [
                'لا نستخدم Google Analytics أو Meta Pixel. نستخدم فقط التخزين الضروري لحفظ تفضيلات الخصوصية واللغة الاختيارية.',
              ],
            },
          ],
        },
        rights: {
          title: 'حقوقك وفق RGPD',
          updatedLabel: 'الوصول والتعديل والحذف والاعتراض ونقل البيانات',
          sections: [
            {
              heading: '1. التواصل',
              paragraphs: [`راسلنا على ${email} وسنرد خلال 30 يومًا. الجهة الرقابية: AEPD (www.aepd.es).`],
            },
          ],
        },
      },
    },
  };

  return base[locale];
}
