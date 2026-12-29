import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminUser,
  Appointment,
  AuditLogEntry,
  BackupInfo,
  Barber,
  Category,
  Chair,
  Client,
  EmailTemplate,
  Holiday,
  Receipt,
  ReceiptSettings,
  Review,
  ScheduleDay,
  Service,
  SmtpConfigPublic,
  StudioSettings,
  TvSettings,
} from '../src/types.ts';
import type { StoredSmtpConfig } from './email.ts';
import { formatLocalDate, parseTimeToMinutes } from './availability.ts';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
export const DB_FILE = path.resolve(DATA_DIR, 'blackbox-db.json');
export const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');
const SECRET_KEY_FILE = path.resolve(DATA_DIR, '.secret.key');

export interface StoredAdminUser extends AdminUser {
  passwordHash: string;
  mfaEnabled: boolean;
  mfaSecretEncrypted?: string;
  mfaPendingSecretEncrypted?: string;
  mfaRecoveryCodeHashes?: string[];
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: string;
}

export interface DatabaseState {
  version: number;
  appointmentSeq: number;
  studio: StudioSettings;
  categories: Category[];
  chairs: Chair[];
  barbers: Barber[];
  services: Service[];
  holidays: Holiday[];
  adminUsers: StoredAdminUser[];
  clients: Client[];
  appointments: Appointment[];
  reviews: Review[];
  receiptSeq: number;
  receiptSettings: ReceiptSettings;
  receipts: Receipt[];
  tvSettings: TvSettings;
  smtp: StoredSmtpConfig;
  emailTemplates: EmailTemplate[];
  auditLog: AuditLogEntry[];
}

export function generateTvToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function createDefaultTvSettings(): TvSettings {
  return {
    token: generateTvToken(),
    enabled: true,
    privacyMode: 'initials',
    showFreeSlots: true,
    showUpcomingTomorrow: true,
    refreshSeconds: 20,
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultReceiptSettings(studio?: Partial<StudioSettings>): ReceiptSettings {
  return {
    legalName: studio?.name || 'BlackBox Studio',
    cif: '',
    address: studio?.address || '',
    city: studio?.city || '',
    phone: studio?.phone || '',
    email: studio?.email || 'boxstudio78@gmail.com',
    website: studio?.website || 'https://blackboxstudio.es',
    vatIncluded: true,
    vatRate: 21,
    ticketPrefix: 'T',
    paperWidth: '80mm',
    footerMessage: '¡Gracias por tu visita! Vuelve pronto.',
    showLogo: true,
    showReviewQr: true,
    reviewQrLabel: '¿Te gustó nuestro servicio?\nDéjanos tu valoración en Google Maps',
    reviewQrUrl: studio?.mapsUrl || 'https://maps.app.goo.gl/ojsTi8Khqo4fHnWv9',
    updatedAt: new Date().toISOString(),
  };
}

function ensureDataDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  fs.mkdirSync(path.resolve(DATA_DIR, 'uploads'), { recursive: true });
}

function getEncryptionKey(): Buffer {
  const fromEnv = process.env.APP_ENCRYPTION_KEY?.trim();
  if (fromEnv && /^[a-fA-F0-9]{64}$/.test(fromEnv)) {
    return Buffer.from(fromEnv, 'hex');
  }
  if (fromEnv && fromEnv.length >= 16) {
    return crypto.createHash('sha256').update(fromEnv).digest();
  }
  ensureDataDirs();
  if (fs.existsSync(SECRET_KEY_FILE)) {
    const raw = fs.readFileSync(SECRET_KEY_FILE, 'utf8').trim();
    if (/^[a-fA-F0-9]{64}$/.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
  }
  const generated = crypto.randomBytes(32);
  fs.writeFileSync(SECRET_KEY_FILE, generated.toString('hex'), { mode: 0o600 });
  return generated;
}

export function encryptSecret(plain: string): string {
  if (!plain) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(encoded: string): string {
  if (!encoded) return '';
  if (!encoded.startsWith('v1:')) return '';
  try {
    const [, ivHex, tagHex, dataHex] = encoded.split(':');
    if (!ivHex || !tagHex || !dataHex) return '';
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function toPublicSmtp(config: StoredSmtpConfig): SmtpConfigPublic {
  const { passwordEncrypted, ...rest } = config;
  return {
    ...rest,
    hasPassword: Boolean(passwordEncrypted),
  };
}

export function toPublicAdmin(user: StoredAdminUser): AdminUser {
  const {
    passwordHash: _passwordHash,
    mfaSecretEncrypted: _mfaSecretEncrypted,
    mfaPendingSecretEncrypted: _mfaPendingSecretEncrypted,
    mfaRecoveryCodeHashes: _mfaRecoveryCodeHashes,
    passwordResetTokenHash: _passwordResetTokenHash,
    passwordResetExpiresAt: _passwordResetExpiresAt,
    ...rest
  } = user;
  return {
    ...rest,
    mfaEnabled: Boolean(user.mfaEnabled),
  };
}

function defaultSchedule(): ScheduleDay[] {
  return [
    {
      dayOfWeek: 1,
      enabled: true,
      openTime: '09:30',
      closeTime: '20:30',
      breakStart: '14:00',
      breakEnd: '15:00',
      shifts: [{ start: '09:30', end: '14:00' }, { start: '15:00', end: '20:30' }],
    },
    {
      dayOfWeek: 2,
      enabled: true,
      openTime: '09:30',
      closeTime: '20:30',
      breakStart: '14:00',
      breakEnd: '15:00',
      shifts: [{ start: '09:30', end: '14:00' }, { start: '15:00', end: '20:30' }],
    },
    {
      dayOfWeek: 3,
      enabled: true,
      openTime: '09:30',
      closeTime: '20:30',
      breakStart: '14:00',
      breakEnd: '15:00',
      shifts: [{ start: '09:30', end: '14:00' }, { start: '15:00', end: '20:30' }],
    },
    {
      dayOfWeek: 4,
      enabled: true,
      openTime: '09:30',
      closeTime: '20:30',
      breakStart: '14:00',
      breakEnd: '15:00',
      shifts: [{ start: '09:30', end: '14:00' }, { start: '15:00', end: '20:30' }],
    },
    {
      dayOfWeek: 5,
      enabled: true,
      openTime: '09:30',
      closeTime: '21:00',
      breakStart: '14:00',
      breakEnd: '15:00',
      shifts: [{ start: '09:30', end: '14:00' }, { start: '15:00', end: '21:00' }],
    },
    {
      dayOfWeek: 6,
      enabled: true,
      openTime: '09:30',
      closeTime: '18:00',
      breakStart: '',
      breakEnd: '',
      shifts: [{ start: '09:30', end: '18:00' }],
    },
    {
      dayOfWeek: 0,
      enabled: false,
      openTime: '10:00',
      closeTime: '15:00',
      breakStart: '',
      breakEnd: '',
      shifts: [{ start: '10:00', end: '15:00' }],
    },
  ];
}

function offsetDate(daysFromToday: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysFromToday);
  return formatLocalDate(dt);
}

function createInitialState(): DatabaseState {
  const now = new Date().toISOString();

  const imgHero = '/src/assets/images/hero_blackbox_studio_1797972881916.jpg';
  const imgSkinFade = '/src/assets/images/service_skin_fade_1797972884905.jpg';
  const imgClassicCut = '/src/assets/images/service_classic_cut_1797972883580.jpg';
  const imgLowFade = '/src/assets/images/service_low_fade_1797972885694.jpg';
  const imgBeard = '/src/assets/images/service_beard_trim_1797972884329.jpg';
  const imgShave = '/src/assets/images/service_classic_shave_1797972886175.jpg';

  const categories: Category[] = [
    { id: 'cat-cortes', name: 'Cortes y degradados', description: 'Técnicas de precisión a máquina y tijera.', sortOrder: 1, active: true },
    { id: 'cat-barba', name: 'Barba y afeitado', description: 'Perfilado arquitectónico y ritual tradicional con toalla caliente.', sortOrder: 2, active: true },
    { id: 'cat-combinados', name: 'Rituales combinados', description: 'Experiencias completas de corte, barba y cuidado capilar.', sortOrder: 3, active: true },
  ];

  const chairs: Chair[] = [
    { id: 'chair-1', code: 'S-01', name: 'Silla 01 · Principal', description: 'Estación de esquina junto a ventanal.', active: true, sortOrder: 1 },
    { id: 'chair-2', code: 'S-02', name: 'Silla 02 · Central', description: 'Estación de degradados de precisión.', active: true, sortOrder: 2 },
    { id: 'chair-3', code: 'S-03', name: 'Silla 03 · Ritual', description: 'Sillón reclinable para afeitado clásico.', active: true, sortOrder: 3 },
    { id: 'chair-4', code: 'S-04', name: 'Silla 04 · Privada', description: 'Estación de acabado y peinado.', active: true, sortOrder: 4 },
  ];

  const barbers: Barber[] = [
    {
      id: 'barber-mateo',
      name: 'Mateo Navarro',
      specialty: 'Skin Fade y arquitectura facial',
      bio: 'Más de diez años especializado en degradados a navaja y líneas geométricas limpias.',
      phone: '+34 612 340 101',
      email: 'mateo@blackboxstudio.es',
      avatarUrl: '',
      chairId: 'chair-1',
      active: true,
      sortOrder: 1,
      useCustomSchedule: false,
      schedule: defaultSchedule(),
    },
    {
      id: 'barber-diego',
      name: 'Diego Herrera',
      specialty: 'Corte clásico y tijera',
      bio: 'Formado en sastrería capilar clásica, enfocado en volumen natural y textura duradera.',
      phone: '+34 612 340 102',
      email: 'diego@blackboxstudio.es',
      avatarUrl: '',
      chairId: 'chair-2',
      active: true,
      sortOrder: 2,
      useCustomSchedule: false,
      schedule: defaultSchedule(),
    },
    {
      id: 'barber-lucas',
      name: 'Lucas Serrano',
      specialty: 'Barba y afeitado tradicional',
      bio: 'Maestro en ritual de toalla caliente, navaja japonesa y cuidado dermatológico de la barba.',
      phone: '+34 612 340 103',
      email: 'lucas@blackboxstudio.es',
      avatarUrl: '',
      chairId: 'chair-3',
      active: true,
      sortOrder: 3,
      useCustomSchedule: false,
      schedule: defaultSchedule(),
    },
    {
      id: 'barber-adri',
      name: 'Adrián Molina',
      specialty: 'Low Fade y estilo urbano',
      bio: 'Especialista en degradados bajos y medios adaptados a cada textura y remolino natural.',
      phone: '+34 612 340 104',
      email: 'adrian@blackboxstudio.es',
      avatarUrl: '',
      chairId: 'chair-4',
      active: true,
      sortOrder: 4,
      useCustomSchedule: false,
      schedule: defaultSchedule(),
    },
  ];

  const allBarberIds = barbers.map((b) => b.id);

  const mkImg = (id: string, url: string, alt: string, isPrimary = true) => ({
    id,
    url,
    thumbnailUrl: url,
    alt,
    isPrimary,
    sortOrder: 1,
    uploadedAt: now,
  });

  const services: Service[] = [
    {
      id: 'srv-corte-clasico',
      name: 'Corte clásico',
      description: 'Corte atemporal ejecutado con técnica limpia de tijera y máquina, acabado con contorno definido y peinado con producto mate.',
      priceCents: 2200,
      durationMinutes: 40,
      categoryId: 'cat-cortes',
      barberIds: allBarberIds,
      active: true,
      sortOrder: 1,
      images: [mkImg('img-clasico-1', imgClassicCut, 'Corte clásico en BlackBox Studio')],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-skin-fade',
      name: 'Skin Fade',
      description: 'Degradado apurado a navaja y shaver con transición progresiva sin marcas, diseñado según la estructura ósea del cráneo.',
      priceCents: 2500,
      durationMinutes: 45,
      categoryId: 'cat-cortes',
      barberIds: ['barber-mateo', 'barber-adri', 'barber-diego'],
      active: true,
      sortOrder: 2,
      images: [mkImg('img-skinfade-1', imgSkinFade, 'Skin Fade en BlackBox Studio')],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-low-fade',
      name: 'Low Fade',
      description: 'Degradado bajo alrededor de patillas y nuca que conserva mayor densidad lateral y ofrece un crecimiento muy equilibrado.',
      priceCents: 2300,
      durationMinutes: 40,
      categoryId: 'cat-cortes',
      barberIds: allBarberIds,
      active: true,
      sortOrder: 3,
      images: [mkImg('img-lowfade-1', imgLowFade, 'Low Fade en BlackBox Studio')],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-fade',
      name: 'Fade',
      description: 'Degradado versátil calibrado con peines de precisión para un resultado limpio, moderno y de fácil mantenimiento diario.',
      priceCents: 2200,
      durationMinutes: 35,
      categoryId: 'cat-cortes',
      barberIds: allBarberIds,
      active: true,
      sortOrder: 4,
      images: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-mid-fade',
      name: 'Mid Fade',
      description: 'Degradado a media altura que equilibra contraste lateral con volumen superior texturizado.',
      priceCents: 2300,
      durationMinutes: 40,
      categoryId: 'cat-cortes',
      barberIds: ['barber-mateo', 'barber-adri'],
      active: true,
      sortOrder: 5,
      images: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-high-fade',
      name: 'High Fade',
      description: 'Degradado alto de contraste marcado para estilos definidos, crop texturizado o pompadour contemporáneo.',
      priceCents: 2400,
      durationMinutes: 40,
      categoryId: 'cat-cortes',
      barberIds: ['barber-mateo', 'barber-adri'],
      active: true,
      sortOrder: 6,
      images: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-corte-tijera',
      name: 'Corte con tijera',
      description: 'Trabajo íntegro a tijera para medias y largas melenas masculinas, respetando el movimiento natural y la caída del cabello.',
      priceCents: 2800,
      durationMinutes: 50,
      categoryId: 'cat-cortes',
      barberIds: ['barber-diego', 'barber-lucas'],
      active: true,
      sortOrder: 7,
      images: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-corte-infantil',
      name: 'Corte infantil',
      description: 'Corte cómodo y preciso para niños hasta 12 años en un entorno tranquilo, adaptado a su tipo de cabello.',
      priceCents: 1600,
      durationMinutes: 30,
      categoryId: 'cat-cortes',
      barberIds: ['barber-diego', 'barber-adri'],
      active: true,
      sortOrder: 8,
      images: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-arreglo-barba',
      name: 'Arreglo de barba',
      description: 'Rebaje simétrico, perfilado a navaja con gel transparente, aceite nutritivo y fijación natural.',
      priceCents: 1500,
      durationMinutes: 25,
      categoryId: 'cat-barba',
      barberIds: allBarberIds,
      active: true,
      sortOrder: 9,
      images: [mkImg('img-barba-1', imgBeard, 'Arreglo de barba en BlackBox Studio')],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-afeitado-clasico',
      name: 'Afeitado clásico',
      description: 'Ritual completo con doble toalla caliente aromática, espuma densa a brocha, afeitado a navaja y bálsamo frío calmante.',
      priceCents: 2200,
      durationMinutes: 35,
      categoryId: 'cat-barba',
      barberIds: ['barber-lucas', 'barber-mateo'],
      active: true,
      sortOrder: 10,
      images: [mkImg('img-afeitado-1', imgShave, 'Afeitado clásico en BlackBox Studio')],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-corte-barba',
      name: 'Corte + barba',
      description: 'Sesión integral que combina tu corte personalizado con diseño y perfilado de barba a navaja y toalla caliente.',
      priceCents: 3500,
      durationMinutes: 65,
      categoryId: 'cat-combinados',
      barberIds: allBarberIds,
      active: true,
      sortOrder: 11,
      images: [
        mkImg('img-comb-1', imgBeard, 'Servicio combinado Corte y Barba', true),
        { ...mkImg('img-comb-2', imgSkinFade, 'Acabado de corte degradado', false), sortOrder: 2 },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'srv-lavado-peinado',
      name: 'Lavado y peinado',
      description: 'Lavado revitalizante con masaje craneal, secado direccional y styling con ceras o polvos de textura profesional.',
      priceCents: 1400,
      durationMinutes: 20,
      categoryId: 'cat-combinados',
      barberIds: allBarberIds,
      active: true,
      sortOrder: 12,
      images: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const clients: Client[] = [
    { id: 'cli-1', firstName: 'Carlos', lastName: 'Méndez', phone: '+34 644 112 233', email: 'carlos.mendez@ejemplo.es', notes: 'Prefiere Skin Fade bajo sin marcar demasiado el remolino.', createdAt: now, updatedAt: now },
    { id: 'cli-2', firstName: 'Javier', lastName: 'Ortega', phone: '+34 655 223 344', email: 'javier.ortega@ejemplo.es', notes: 'Cliente habitual de Corte + barba los viernes.', createdAt: now, updatedAt: now },
    { id: 'cli-3', firstName: 'Sergio', lastName: 'Vargas', phone: '+34 666 334 455', email: 'sergio.vargas@ejemplo.es', notes: 'Piel sensible, usar bálsamo calmante sin alcohol.', createdAt: now, updatedAt: now },
    { id: 'cli-4', firstName: 'Pablo', lastName: 'Ríos', phone: '+34 677 445 566', email: 'pablo.rios@ejemplo.es', notes: '', createdAt: now, updatedAt: now },
  ];

  const mkAppt = (
    seq: number,
    date: string,
    startTime: string,
    client: Client,
    service: Service,
    barber: Barber,
    chair: Chair,
    status: Appointment['status'],
    notes = '',
  ): Appointment => {
    const startMinutes = parseTimeToMinutes(startTime);
    const endMinutes = startMinutes + service.durationMinutes;
    const endH = String(Math.floor(endMinutes / 60)).padStart(2, '0');
    const endM = String(endMinutes % 60).padStart(2, '0');
    const cat = categories.find((c) => c.id === service.categoryId);
    const primaryImg = service.images.find((i) => i.isPrimary) || service.images[0];
    const year = new Date().getFullYear();
    return {
      id: `apt-${seq}`,
      code: `BB-${year}-${String(seq).padStart(4, '0')}`,
      clientId: client.id,
      clientFirstName: client.firstName,
      clientLastName: client.lastName,
      clientPhone: client.phone,
      clientEmail: client.email,
      serviceId: service.id,
      serviceSnapshot: {
        name: service.name,
        description: service.description,
        priceCents: service.priceCents,
        durationMinutes: service.durationMinutes,
        imageUrl: primaryImg?.url || '',
        categoryName: cat?.name || '',
      },
      barberId: barber.id,
      barberName: barber.name,
      chairId: chair.id,
      chairName: chair.name,
      date,
      startTime,
      endTime: `${endH}:${endM}`,
      startMinutes,
      endMinutes,
      status,
      notes,
      source: 'web',
      createdAt: now,
      updatedAt: now,
      updatedByName: 'Sistema inicial',
    };
  };

  const today = offsetDate(0);
  const tomorrow = offsetDate(1);
  const yesterday = offsetDate(-1);
  const threeDaysAgo = offsetDate(-3);

  const appointments: Appointment[] = [
    mkAppt(1, threeDaysAgo, '11:00', clients[0], services[1], barbers[0], chairs[0], 'completed'),
    mkAppt(2, yesterday, '16:30', clients[1], services[10], barbers[2], chairs[2], 'completed'),
    mkAppt(3, yesterday, '18:00', clients[3], services[2], barbers[3], chairs[3], 'cancelled', 'Cancelado con antelación'),
    mkAppt(4, today, '10:00', clients[0], services[1], barbers[0], chairs[0], 'confirmed', 'Mismo degradado que la visita anterior.'),
    mkAppt(5, today, '11:30', clients[2], services[9], barbers[2], chairs[2], 'confirmed'),
    mkAppt(6, today, '13:00', clients[3], services[0], barbers[1], chairs[1], 'pending'),
    mkAppt(7, tomorrow, '10:30', clients[1], services[10], barbers[0], chairs[0], 'confirmed'),
    mkAppt(8, tomorrow, '12:00', clients[2], services[8], barbers[3], chairs[3], 'confirmed'),
  ];

  const emailTemplates: EmailTemplate[] = [
    {
      key: 'client_confirmed',
      name: 'Confirmación de reserva al cliente',
      description: 'Se envía automáticamente al cliente cuando confirma una nueva cita desde la web o administración.',
      subject: 'Reserva confirmada {{codigo}} — {{estudio}}',
      heading: 'Tu cita está confirmada, {{nombre}}',
      bodyIntro: 'Hemos reservado tu espacio en {{estudio}}. A continuación encontrarás todos los detalles de tu servicio y el identificador único de tu cita.',
      footerNote: 'Si necesitas modificar o cancelar tu reserva, contáctanos con al menos 2 horas de antelación indicando tu código {{codigo}}.',
      active: true,
      updatedAt: now,
    },
    {
      key: 'admin_new',
      name: 'Nueva reserva al administrador',
      description: 'Aviso interno para identificar rápidamente cada nueva reserva con cliente, peluquero, silla e importe.',
      subject: 'Nueva reserva {{codigo}} — {{servicio}} ({{fecha}} {{hora}})',
      heading: 'Nueva reserva recibida',
      bodyIntro: 'Se ha registrado una nueva cita para {{servicio}} asignada a {{peluquero}} en {{silla}}.',
      footerNote: 'Puedes gestionar, reasignar o cancelar esta cita desde el calendario de Super Admin.',
      active: true,
      updatedAt: now,
    },
    {
      key: 'appointment_updated',
      name: 'Cita modificada / cambio de horario o peluquero',
      description: 'Se envía cuando cambias la fecha, hora, peluquero o servicio de una cita existente.',
      subject: 'Actualización de tu cita {{codigo}} — {{estudio}}',
      heading: 'Tu cita ha sido actualizada',
      bodyIntro: 'Hola {{nombre}}, hemos actualizado los datos de tu reserva en {{estudio}}. Revisa el nuevo horario y peluquero asignado:',
      footerNote: 'Si tienes cualquier duda respecto a este cambio, responde directamente a este correo o llámanos.',
      active: true,
      updatedAt: now,
    },
    {
      key: 'appointment_cancelled',
      name: 'Cita cancelada',
      description: 'Notifica al cliente y administración cuando se cancela una reserva.',
      subject: 'Cita cancelada {{codigo}} — {{estudio}}',
      heading: 'Tu cita ha sido cancelada',
      bodyIntro: 'Hola {{nombre}}, confirmamos que la reserva {{codigo}} para {{servicio}} ha sido cancelada y el horario ha quedado liberado.',
      footerNote: 'Cuando quieras volver a visitarnos, puedes reservar de nuevo desde nuestra página web.',
      active: true,
      updatedAt: now,
    },
  ];

  const auditLog: AuditLogEntry[] = [
    {
      id: 'aud-1',
      timestamp: now,
      actorName: 'Sistema',
      actorEmail: '',
      actorRole: 'system',
      action: 'INIT',
      entityType: 'studio',
      entityId: 'blackbox',
      summary: 'Catálogo inicial de BlackBox Studio creado con 12 servicios, 4 sillas y 4 peluqueros.',
    },
  ];

  return {
    version: 1,
    appointmentSeq: 8,
    studio: {
      name: 'BlackBox Studio',
      tagline: 'Precisión arquitectónica en cada corte',
      description: 'Estudio de barbería contemporánea dedicado al corte clásico, degradados de precisión y ritual tradicional de barba con cita previa.',
      address: 'Carrer de Sant Carles, 12, Ciutat Vella',
      city: '08003 Barcelona',
      phone: '+34 930 000 000',
      whatsapp: '',
      email: 'boxstudio78@gmail.com',
      website: 'https://blackboxstudio.es',
      instagram: '@blackboxstudio',
      mapsUrl: 'https://maps.app.goo.gl/ojsTi8Khqo4fHnWv9',
      logoUrl: '',
      heroImageUrl: imgHero,
      currency: 'EUR',
      currencySymbol: '€',
      slotIntervalMinutes: 15,
      minAdvanceMinutes: 30,
      maxAdvanceDays: 60,
      cancellationPolicy: 'Las modificaciones o cancelaciones pueden solicitarse hasta 2 horas antes de la hora reservada.',
      timezone: 'Europe/Madrid',
      schedule: defaultSchedule(),
    },
    categories,
    chairs,
    barbers,
    services,
    holidays: [],
    adminUsers: [],
    clients,
    appointments,
    reviews: [],
    receiptSeq: 0,
    receiptSettings: createDefaultReceiptSettings({
      name: 'BlackBox Studio',
      address: 'Carrer de Sant Carles, 12, Ciutat Vella',
      city: '08003 Barcelona',
      phone: '+34 930 000 000',
      email: 'boxstudio78@gmail.com',
      website: 'https://blackboxstudio.es',
    }),
    receipts: [],
    tvSettings: createDefaultTvSettings(),
    smtp: {
      enabled: false,
      host: 'smtp.gmail.com',
      port: 587,
      security: 'starttls',
      requireAuth: true,
      username: 'boxstudio78@gmail.com',
      passwordEncrypted: '',
      fromEmail: 'boxstudio78@gmail.com',
      fromName: 'BlackBox Studio',
      replyTo: 'boxstudio78@gmail.com',
      adminNotifyEmail: 'boxstudio78@gmail.com',
      errorNotifyEmail: '',
      notifyOnCreate: true,
      notifyOnUpdate: true,
      notifyOnCancel: true,
      notifyOnBarberChange: true,
      notifyOnReschedule: true,
      lastTestAt: null,
      lastTestStatus: null,
      lastTestMessage: null,
      updatedAt: now,
    },
    emailTemplates,
    auditLog,
  };
}

let cachedState: DatabaseState | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function loadStateSync(): DatabaseState {
  ensureDataDirs();
  if (cachedState) return cachedState;
  if (fs.existsSync(DB_FILE)) {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseState;
    if (!Array.isArray(parsed.reviews)) {
      parsed.reviews = [];
    }
    if (typeof parsed.receiptSeq !== 'number' || !Number.isFinite(parsed.receiptSeq)) {
      parsed.receiptSeq = 0;
    }
    if (!parsed.receiptSettings || typeof parsed.receiptSettings !== 'object') {
      parsed.receiptSettings = createDefaultReceiptSettings(parsed.studio);
    } else {
      if (typeof parsed.receiptSettings.showReviewQr !== 'boolean') {
        parsed.receiptSettings.showReviewQr = true;
      }
      if (typeof parsed.receiptSettings.reviewQrLabel !== 'string') {
        parsed.receiptSettings.reviewQrLabel =
          '¿Te gustó nuestro servicio?\nDéjanos tu valoración en Google Maps';
      }
      if (typeof parsed.receiptSettings.reviewQrUrl !== 'string') {
        parsed.receiptSettings.reviewQrUrl =
          parsed.studio?.mapsUrl || 'https://maps.app.goo.gl/ojsTi8Khqo4fHnWv9';
      }
    }
    if (!Array.isArray(parsed.receipts)) {
      parsed.receipts = [];
    }
    if (!parsed.tvSettings || typeof parsed.tvSettings !== 'object' || !parsed.tvSettings.token) {
      parsed.tvSettings = createDefaultTvSettings();
    }
    cachedState = parsed;
    return cachedState;
  }
  const initial = createInitialState();
  writeStateAtomicSync(initial);
  cachedState = initial;
  return initial;
}

function writeStateAtomicSync(state: DatabaseState): void {
  ensureDataDirs();
  const tmpPath = `${DB_FILE}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_FILE);
}

export async function readDb<T>(reader: (state: DatabaseState) => T | Promise<T>): Promise<T> {
  await writeQueue;
  const state = loadStateSync();
  return reader(state);
}

/**
 * Serialized mutex transaction preventing concurrent double-booking race conditions.
 */
export async function mutateDb<T>(mutator: (state: DatabaseState) => T | Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const state = loadStateSync();
    const result = await mutator(state);
    writeStateAtomicSync(state);
    return result;
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export function appendAudit(
  state: DatabaseState,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>,
): void {
  state.auditLog.unshift({
    id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (state.auditLog.length > 500) {
    state.auditLog = state.auditLog.slice(0, 500);
  }
}

export function nextAppointmentCode(state: DatabaseState): string {
  state.appointmentSeq = (state.appointmentSeq || 0) + 1;
  const year = new Date().getFullYear();
  return `BB-${year}-${String(state.appointmentSeq).padStart(4, '0')}`;
}

export async function createLocalBackup(): Promise<BackupInfo> {
  return readDb((state) => {
    ensureDataDirs();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `blackbox-backup-${stamp}.json`;
    const filePath = path.resolve(BACKUPS_DIR, filename);
    if (!filePath.startsWith(BACKUPS_DIR + path.sep)) {
      throw new Error('Ruta de copia no válida.');
    }
    const content = JSON.stringify(state, null, 2);
    fs.writeFileSync(filePath, content, 'utf8');
    const stats = fs.statSync(filePath);
    return {
      filename,
      createdAt: stats.mtime.toISOString(),
      sizeBytes: stats.size,
      appointmentsCount: state.appointments.length,
      clientsCount: state.clients.length,
      servicesCount: state.services.length,
    };
  });
}

export function listLocalBackups(): BackupInfo[] {
  ensureDataDirs();
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => /^blackbox-backup-[a-zA-Z0-9._-]+\.json$/.test(f))
    .sort()
    .reverse();

  return files.map((filename) => {
    const filePath = path.resolve(BACKUPS_DIR, filename);
    const stats = fs.statSync(filePath);
    let appointmentsCount = 0;
    let clientsCount = 0;
    let servicesCount = 0;
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<DatabaseState>;
      appointmentsCount = Array.isArray(parsed.appointments) ? parsed.appointments.length : 0;
      clientsCount = Array.isArray(parsed.clients) ? parsed.clients.length : 0;
      servicesCount = Array.isArray(parsed.services) ? parsed.services.length : 0;
    } catch {
      // ignore malformed backup preview
    }
    return {
      filename,
      createdAt: stats.mtime.toISOString(),
      sizeBytes: stats.size,
      appointmentsCount,
      clientsCount,
      servicesCount,
    };
  });
}

export function resolveSafeBackupPath(filename: string): string | null {
  if (!filename || !/^blackbox-backup-[a-zA-Z0-9._-]+\.json$/.test(filename)) return null;
  const resolved = path.resolve(BACKUPS_DIR, path.basename(filename));
  if (!resolved.startsWith(BACKUPS_DIR + path.sep)) return null;
  return resolved;
}

export async function restoreLocalBackup(filename: string): Promise<void> {
  const filePath = resolveSafeBackupPath(filename);
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error('La copia de seguridad seleccionada no existe.');
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as DatabaseState;
  if (!parsed.studio || !Array.isArray(parsed.services) || !Array.isArray(parsed.appointments)) {
    throw new Error('El archivo de copia de seguridad no tiene una estructura válida.');
  }
  await mutateDb((state) => {
    Object.assign(state, parsed);
    cachedState = state;
  });
}
