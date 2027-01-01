import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import QRCode from 'qrcode';
import type {
  Appointment,
  AppointmentStatus,
  Barber,
  Category,
  Chair,
  Client,
  Holiday,
  Receipt,
  ReceiptExtraItem,
  ReceiptSettings,
  Review,
  ScheduleDay,
  Service,
  ServiceImage,
  TvBarberColumn,
  TvBoardResponse,
  TvPrivacyMode,
  TvSettings,
  TvTimelineItem,
} from './src/types.ts';
import {
  clearSessionCookie,
  hashPassword,
  requireAuth,
  requireRole,
  setSessionCookie,
  signMfaChallengeToken,
  signSessionToken,
  verifyMfaChallengeToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  buildOtpAuthUri,
  formatSecretForDisplay,
  generateRecoveryCodes,
  generateTotpSecret,
  normalizeRecoveryCode,
  verifyTotpCode,
} from './server/totp.ts';
import {
  BLOCKING_STATUSES,
  computeAvailableSlots,
  formatLocalDate,
  formatMinutesToTime,
  getBarberScheduleForDate,
  isBarberHoliday,
  isStudioHoliday,
  parseTimeToMinutes,
  validateSlotAvailability,
} from './server/availability.ts';
import {
  resolvePublicBaseUrl,
  sendAppointmentNotifications,
  sendPasswordResetEmail,
  sendTestSmtpEmail,
  verifySmtpConnection,
} from './server/email.ts';
import { getAutoBreaks, getEffectiveShifts, syncScheduleDayFromShifts } from './src/lib/format.ts';
import {
  appendAudit,
  createDefaultReceiptSettings,
  createDefaultTvSettings,
  createLocalBackup,
  decryptSecret,
  encryptSecret,
  generateTvToken,
  listLocalBackups,
  mutateDb,
  nextAppointmentCode,
  readDb,
  resolveSafeBackupPath,
  restoreLocalBackup,
  toPublicAdmin,
  toPublicSmtp,
} from './server/store.ts';
import {
  deleteLocalUploadByUrl,
  ensureUploadDirs,
  imageUploadMiddleware,
  optimizeAndSaveImage,
  resolveSafeUploadPath,
} from './server/uploads.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const timeShiftSchema = z.object({
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
});

const publicReviewSchema = z.object({
  authorName: z.string().trim().min(2, 'Introduce tu nombre.').max(80),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'Escribe al menos 5 caracteres.').max(800),
});

const adminReviewCreateSchema = z.object({
  authorName: z.string().trim().min(2).max(80),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(800),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  source: z.enum(['google', 'web']).default('google'),
  status: z.enum(['published', 'pending', 'hidden']).default('published'),
});

const adminReviewUpdateSchema = z.object({
  authorName: z.string().trim().min(2).max(80).optional(),
  rating: z.number().int().min(1).max(5).optional(),
  comment: z.string().trim().min(5).max(800).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  source: z.enum(['google', 'web']).optional(),
  status: z.enum(['published', 'pending', 'hidden']).optional(),
});

const reviewCooldownByIp = new Map<string, number>();

const receiptSettingsSchema = z.object({
  legalName: z.string().trim().min(1, 'Nombre o razón social obligatorio.').max(140),
  cif: z.string().trim().max(40).default(''),
  address: z.string().trim().max(200).default(''),
  city: z.string().trim().max(120).default(''),
  phone: z.string().trim().max(50).default(''),
  email: z.string().trim().max(160).default(''),
  website: z.string().trim().max(200).default(''),
  vatIncluded: z.boolean().default(true),
  vatRate: z.number().min(0).max(50).default(21),
  ticketPrefix: z
    .string()
    .trim()
    .min(1)
    .max(8)
    .regex(/^[A-Za-z0-9-]+$/, 'El prefijo solo puede contener letras, números o guiones.')
    .default('T'),
  paperWidth: z.enum(['80mm', '58mm']).default('80mm'),
  footerMessage: z.string().trim().max(400).default(''),
  showLogo: z.boolean().default(true),
  showReviewQr: z.boolean().default(true),
  reviewQrLabel: z
    .string()
    .trim()
    .max(220)
    .default('¿Te gustó nuestro servicio?\nDéjanos tu valoración en Google Maps'),
  reviewQrUrl: z.string().trim().max(500).default(''),
});

const tvSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  privacyMode: z.enum(['initials', 'first_name', 'full_name']).default('initials'),
  showFreeSlots: z.boolean().default(true),
  showUpcomingTomorrow: z.boolean().default(true),
  refreshSeconds: z.number().int().min(10).max(120).default(20),
});

function formatTvClientName(firstName: string, lastName: string, mode: TvPrivacyMode): string {
  const first = String(firstName || '').trim();
  const last = String(lastName || '').trim();
  if (!first && !last) return 'Cliente';
  if (mode === 'full_name') return [first, last].filter(Boolean).join(' ');
  if (mode === 'first_name' || !last) return first || last;
  return `${first} ${last[0].toUpperCase()}.`;
}

function verifyTvTokenSafe(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const receiptItemSchema = z.object({
  id: z.string().trim().min(1).max(60).optional(),
  label: z.string().trim().min(1, 'Concepto obligatorio.').max(120),
  quantity: z.number().int().min(1).max(99),
  unitPriceCents: z.number().int().min(0).max(10_000_000),
});

const receiptCreateSchema = z.object({
  appointmentId: z.string().trim().min(1).max(120),
  paymentMethod: z.enum(['efectivo', 'tarjeta', 'bizum']),
  items: z.array(receiptItemSchema).min(1, 'Añade al menos un concepto.').max(50),
  notes: z.string().trim().max(300).optional().default(''),
});

const receiptRectifySchema = z.object({
  paymentMethod: z.enum(['efectivo', 'tarjeta', 'bizum']),
  items: z.array(receiptItemSchema).min(1).max(50),
  notes: z.string().trim().max(300).optional().default(''),
});

function computeReceiptTotals(
  items: ReceiptExtraItem[],
  vatRate: number,
  vatIncluded: boolean,
): { subtotalCents: number; vatCents: number; totalCents: number } {
  const sumCents = items.reduce((acc, item) => acc + item.quantity * item.unitPriceCents, 0);
  const safeRate = Math.max(0, Math.min(50, Number(vatRate) || 0));
  if (vatIncluded) {
    const subtotalCents = safeRate > 0 ? Math.round(sumCents / (1 + safeRate / 100)) : sumCents;
    const vatCents = sumCents - subtotalCents;
    return { subtotalCents, vatCents, totalCents: sumCents };
  }
  const vatCents = Math.round(sumCents * (safeRate / 100));
  return { subtotalCents: sumCents, vatCents, totalCents: sumCents + vatCents };
}

function sortReviewsNewestFirst(reviews: Review[]): Review[] {
  return [...reviews].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

const translationLocaleKeys = ['ca', 'en', 'fr', 'it', 'de', 'ar'] as const;

function buildTranslationMapSchema<T extends z.ZodTypeAny>(entrySchema: T) {
  return z
    .object({
      ca: entrySchema.optional(),
      en: entrySchema.optional(),
      fr: entrySchema.optional(),
      it: entrySchema.optional(),
      de: entrySchema.optional(),
      ar: entrySchema.optional(),
    })
    .optional();
}

const studioTranslationsSchema = buildTranslationMapSchema(
  z.object({
    tagline: z.string().trim().max(200).optional(),
    description: z.string().trim().max(1000).optional(),
    cancellationPolicy: z.string().trim().max(800).optional(),
  }),
);

const categoryTranslationsSchema = buildTranslationMapSchema(
  z.object({
    name: z.string().trim().max(100).optional(),
    description: z.string().trim().max(400).optional(),
  }),
);

const serviceTranslationsSchema = buildTranslationMapSchema(
  z.object({
    name: z.string().trim().max(120).optional(),
    description: z.string().trim().max(2000).optional(),
  }),
);

const barberTranslationsSchema = buildTranslationMapSchema(
  z.object({
    specialty: z.string().trim().max(160).optional(),
    bio: z.string().trim().max(800).optional(),
  }),
);

function sanitizeTranslations<T extends Record<string, string | undefined>>(
  input?: Partial<Record<(typeof translationLocaleKeys)[number], T>>,
): Partial<Record<(typeof translationLocaleKeys)[number], T>> | undefined {
  if (!input) return undefined;
  const result: Partial<Record<(typeof translationLocaleKeys)[number], T>> = {};
  for (const loc of translationLocaleKeys) {
    const entry = input[loc];
    if (!entry) continue;
    const clean: Record<string, string> = {};
    for (const [key, value] of Object.entries(entry)) {
      if (typeof value === 'string' && value.trim()) {
        clean[key] = value.trim();
      }
    }
    if (Object.keys(clean).length > 0) {
      result[loc] = clean as T;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

const scheduleDaySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  enabled: z.boolean(),
  openTime: z.string().regex(/^\d{2}:\d{2}$/).default('09:30'),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/).default('20:00'),
  breakStart: z.string().default(''),
  breakEnd: z.string().default(''),
  shifts: z.array(timeShiftSchema).max(6).optional(),
});

function normalizeScheduleDays(days: ScheduleDay[]): ScheduleDay[] {
  return days.map((d) => {
    const effective = d.shifts && d.shifts.length > 0 ? d.shifts : getEffectiveShifts(d);
    return syncScheduleDayFromShifts(d, effective);
  });
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function safeHashEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

const publicBookingSchema = z.object({
  serviceId: z.string().min(1),
  barberId: z.string().min(1), // 'auto' or barber id
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(6).max(40),
  email: z.string().trim().email().max(160),
  notes: z.string().trim().max(500).optional().default(''),
  gdprAccepted: z.boolean().refine((v) => v === true, {
    message: 'Debes aceptar la Política de privacidad (RGPD) para confirmar tu cita.',
  }),
  gdprVersion: z.string().trim().max(32).optional().default('2.0'),
  locale: z.enum(['es', 'ca', 'en', 'fr', 'it', 'de', 'ar']).optional().default('es'),
});

const bootstrapSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(128),
  rememberMe: z.boolean().optional().default(true),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional().default(true),
});

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

function getActor(req: AuthenticatedRequest) {
  return {
    actorName: req.adminUser?.name || 'Administrador',
    actorEmail: req.adminUser?.email || '',
    actorRole: req.adminUser?.role || 'admin',
  };
}

function sanitizeImageUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/api/uploads/') || trimmed.startsWith('/src/assets/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

function sanitizeExternalUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

async function startServer(): Promise<void> {
  ensureUploadDirs();
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // =========================================================================
  // LOCAL SERVER UPLOADS SERVING (No external cloud dependency)
  // =========================================================================
  app.get('/api/uploads/:filename', (req, res) => {
    const safePath = resolveSafeUploadPath(req.params.filename);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Imagen no encontrada en el servidor.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.sendFile(safePath);
  });

  // =========================================================================
  // PUBLIC CATALOG & BOOKING ENDPOINTS
  // =========================================================================
  app.get(
    '/api/public/catalog',
    asyncHandler(async (_req, res) => {
      const data = await readDb((state) => ({
        studio: state.studio,
        categories: state.categories
          .filter((c) => c.active)
          .sort((a, b) => a.sortOrder - b.sortOrder),
        services: state.services
          .filter((s) => s.active)
          .sort((a, b) => a.sortOrder - b.sortOrder),
        barbers: state.barbers
          .filter((b) => b.active)
          .sort((a, b) => a.sortOrder - b.sortOrder),
        chairs: state.chairs
          .filter((c) => c.active)
          .sort((a, b) => a.sortOrder - b.sortOrder),
        holidays: state.holidays,
        reviews: sortReviewsNewestFirst(
          (state.reviews || []).filter((r) => r.status === 'published'),
        ),
        legalInfo: {
          legalName: state.receiptSettings?.legalName || state.studio.name,
          cif: state.receiptSettings?.cif || '',
          vatIncluded: state.receiptSettings?.vatIncluded ?? true,
          vatRate: state.receiptSettings?.vatRate ?? 21,
        },
      }));
      res.json(data);
    }),
  );

  app.get(
    '/api/public/reviews',
    asyncHandler(async (_req, res) => {
      const reviews = await readDb((state) =>
        sortReviewsNewestFirst((state.reviews || []).filter((r) => r.status === 'published')),
      );
      res.json({ reviews });
    }),
  );

  app.post(
    '/api/public/reviews',
    asyncHandler(async (req, res) => {
      const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local')
        .split(',')[0]
        .trim();
      const nowMs = Date.now();
      const lastSubmitMs = reviewCooldownByIp.get(clientIp) || 0;
      if (nowMs - lastSubmitMs < 30_000) {
        res.status(429).json({
          error: 'Espera unos segundos antes de enviar otra reseña.',
        });
        return;
      }

      const parsed = publicReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        const firstMsg = parsed.error.issues[0]?.message || 'Revisa los datos de la reseña.';
        res.status(400).json({ error: firstMsg });
        return;
      }

      const nowIso = new Date().toISOString();
      const review: Review = {
        id: `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        authorName: parsed.data.authorName,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        date: formatLocalDate(new Date()),
        source: 'web',
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await mutateDb((state) => {
        if (!Array.isArray(state.reviews)) state.reviews = [];
        state.reviews.unshift(review);
        appendAudit(state, {
          actorName: review.authorName,
          actorEmail: 'public-web',
          actorRole: 'client',
          action: 'REVIEW_SUBMITTED',
          entityType: 'review',
          entityId: review.id,
          summary: `Nueva reseña pendiente de moderación (${review.rating}★) de ${review.authorName}.`,
        });
      });

      reviewCooldownByIp.set(clientIp, nowMs);
      res.status(201).json({
        review,
        message: 'Reseña enviada. Se publicará tras la revisión del equipo.',
      });
    }),
  );

  app.get(
    '/api/public/availability',
    asyncHandler(async (req, res) => {
      const serviceId = String(req.query.serviceId || '');
      const barberId = String(req.query.barberId || 'auto');
      const date = String(req.query.date || '');
      const ignoreAdvance = req.query.admin === '1';
      const excludeAppointmentId = req.query.excludeAppointmentId
        ? String(req.query.excludeAppointmentId)
        : undefined;

      if (!serviceId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        res.status(400).json({ error: 'Servicio y fecha válidos son obligatorios.' });
        return;
      }

      const result = await readDb((state) => {
        const service = state.services.find((s) => s.id === serviceId && (ignoreAdvance || s.active));
        if (!service) return null;
        return computeAvailableSlots({
          date,
          service,
          barberId,
          studio: state.studio,
          barbers: state.barbers,
          chairs: state.chairs,
          holidays: state.holidays,
          appointments: state.appointments,
          ignoreAdvanceWindow: ignoreAdvance,
          excludeAppointmentId,
        });
      });

      if (!result) {
        res.status(404).json({ error: 'Servicio no disponible.' });
        return;
      }
      res.json({ slots: result });
    }),
  );

  app.post(
    '/api/public/bookings',
    asyncHandler(async (req, res) => {
      const parsed = publicBookingSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Revisa los datos del formulario de reserva.',
          details: parsed.error.flatten().fieldErrors,
        });
        return;
      }
      const input = parsed.data;
      const startMinutes = parseTimeToMinutes(input.time);
      if (startMinutes < 0) {
        res.status(400).json({ error: 'La hora seleccionada no es válida.' });
        return;
      }

      // Mutex-serialized creation prevents simultaneous double booking on barber OR chair
      const txResult = await mutateDb((state) => {
        const service = state.services.find((s) => s.id === input.serviceId && s.active);
        if (!service) {
          return { error: 'El servicio seleccionado ya no está disponible.', status: 404 as const };
        }

        const candidateBarbers = state.barbers
          .filter((b) => b.active)
          .filter((b) => service.barberIds.length === 0 || service.barberIds.includes(b.id))
          .filter((b) => input.barberId === 'auto' || b.id === input.barberId)
          .sort((a, b) => a.sortOrder - b.sortOrder);

        if (candidateBarbers.length === 0) {
          return { error: 'No hay peluqueros disponibles para este servicio.', status: 409 as const };
        }

        let chosenBarber: Barber | null = null;
        let chosenChair: Chair | null = null;
        let lastReason = 'Ese horario acaba de ser ocupado. Elige otra hora disponible.';

        for (const barber of candidateBarbers) {
          const check = validateSlotAvailability({
            date: input.date,
            startMinutes,
            durationMinutes: service.durationMinutes,
            barber,
            service,
            studio: state.studio,
            chairs: state.chairs,
            holidays: state.holidays,
            appointments: state.appointments,
          });
          if (check.ok && check.assignedChair) {
            chosenBarber = barber;
            chosenChair = check.assignedChair;
            break;
          } else if (check.reason) {
            lastReason = check.reason;
          }
        }

        if (!chosenBarber || !chosenChair) {
          return { error: lastReason, status: 409 as const };
        }

        const now = new Date().toISOString();
        const normalizedEmail = input.email.toLowerCase();
        let client = state.clients.find(
          (c) => c.email.toLowerCase() === normalizedEmail,
        );
        if (client) {
          client.firstName = input.firstName;
          client.lastName = input.lastName;
          client.phone = input.phone;
          client.updatedAt = now;
        } else {
          client = {
            id: `cli-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            firstName: input.firstName,
            lastName: input.lastName,
            phone: input.phone,
            email: normalizedEmail,
            notes: '',
            createdAt: now,
            updatedAt: now,
          };
          state.clients.push(client);
        }

        const category = state.categories.find((c) => c.id === service.categoryId);
        const primaryImg = service.images.find((i) => i.isPrimary) || service.images[0];
        const endMinutes = startMinutes + service.durationMinutes;

        const appointment: Appointment = {
          id: `apt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          code: nextAppointmentCode(state),
          clientId: client.id,
          clientFirstName: input.firstName,
          clientLastName: input.lastName,
          clientPhone: input.phone,
          clientEmail: normalizedEmail,
          serviceId: service.id,
          serviceSnapshot: {
            name: service.name,
            description: service.description,
            priceCents: service.priceCents,
            durationMinutes: service.durationMinutes,
            imageUrl: primaryImg?.url || '',
            categoryName: category?.name || '',
          },
          barberId: chosenBarber.id,
          barberName: chosenBarber.name,
          chairId: chosenChair.id,
          chairName: chosenChair.name,
          date: input.date,
          startTime: formatMinutesToTime(startMinutes),
          endTime: formatMinutesToTime(endMinutes),
          startMinutes,
          endMinutes,
          status: 'confirmed',
          notes: input.notes,
          source: 'web',
          manageToken: crypto.randomBytes(24).toString('hex'),
          gdprAcceptedAt: now,
          gdprVersion: input.gdprVersion || '1.0',
          locale: input.locale || 'es',
          createdAt: now,
          updatedAt: now,
          updatedByName: 'Reserva web',
        };

        state.appointments.push(appointment);
        appendAudit(state, {
          actorName: `${input.firstName} ${input.lastName}`,
          actorEmail: normalizedEmail,
          actorRole: 'client',
          action: 'APPOINTMENT_CREATED',
          entityType: 'appointment',
          entityId: appointment.id,
          summary: `Nueva reserva web ${appointment.code}: ${service.name} con ${chosenBarber.name} (${appointment.date} ${appointment.startTime}) · RGPD v${appointment.gdprVersion} aceptado.`,
        });

        return {
          status: 201 as const,
          appointment,
          studio: state.studio,
          smtp: { ...state.smtp },
          emailTemplates: state.emailTemplates.map((t) => ({ ...t })),
        };
      });

      if ('error' in txResult) {
        res.status(txResult.status).json({ error: txResult.error });
        return;
      }

      const plainPassword = decryptSecret(txResult.smtp.passwordEncrypted);
      const emailStatus = await sendAppointmentNotifications({
        event: 'created',
        appointment: txResult.appointment,
        studio: txResult.studio,
        config: txResult.smtp,
        plainPassword,
        templates: txResult.emailTemplates,
      });

      await mutateDb((state) => {
        const stored = state.appointments.find((a) => a.id === txResult.appointment.id);
        if (stored) stored.emailStatus = emailStatus;
      });

      res.status(201).json({
        appointment: { ...txResult.appointment, emailStatus },
        emailStatus,
      });
    }),
  );

  // =========================================================================
  // PUBLIC SELF-SERVICE BOOKING MANAGEMENT (MODIFY / CANCEL VIA EMAIL LINK)
  // =========================================================================
  app.get(
    '/api/public/manage/:token',
    asyncHandler(async (req, res) => {
      const token = String(req.params.token || '').trim();
      if (!/^[a-f0-9]{24,64}$/i.test(token)) {
        res.status(404).json({ error: 'Enlace de gestión de cita no válido.' });
        return;
      }

      const data = await readDb((state) => {
        const appt = state.appointments.find((a) => a.manageToken && a.manageToken === token);
        if (!appt) return null;
        const service = state.services.find((s) => s.id === appt.serviceId) || null;
        const eligibleBarbers = state.barbers
          .filter((b) => b.active)
          .filter((b) => !service || service.barberIds.length === 0 || service.barberIds.includes(b.id))
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((b) => ({
            id: b.id,
            name: b.name,
            specialty: b.specialty,
            avatarUrl: b.avatarUrl,
          }));
        return {
          appointment: {
            id: appt.id,
            code: appt.code,
            clientFirstName: appt.clientFirstName,
            clientLastName: appt.clientLastName,
            clientPhone: appt.clientPhone,
            clientEmail: appt.clientEmail,
            serviceId: appt.serviceId,
            serviceSnapshot: appt.serviceSnapshot,
            barberId: appt.barberId,
            barberName: appt.barberName,
            chairName: appt.chairName,
            date: appt.date,
            startTime: appt.startTime,
            endTime: appt.endTime,
            status: appt.status,
            notes: appt.notes,
          },
          studio: {
            name: state.studio.name,
            address: state.studio.address,
            city: state.studio.city,
            phone: state.studio.phone,
            email: state.studio.email,
            currencySymbol: state.studio.currencySymbol,
            cancellationPolicy: state.studio.cancellationPolicy,
            mapsUrl: state.studio.mapsUrl || '',
            logoUrl: state.studio.logoUrl || '',
          },
          barbers: eligibleBarbers,
        };
      });

      if (!data) {
        res.status(404).json({ error: 'No se encontró ninguna reserva asociada a este enlace.' });
        return;
      }
      res.json(data);
    }),
  );

  app.put(
    '/api/public/manage/:token',
    asyncHandler(async (req, res) => {
      const token = String(req.params.token || '').trim();
      if (!/^[a-f0-9]{24,64}$/i.test(token)) {
        res.status(404).json({ error: 'Enlace de gestión de cita no válido.' });
        return;
      }

      const schema = z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        time: z.string().regex(/^\d{2}:\d{2}$/),
        barberId: z.string().min(1),
        notes: z.string().trim().max(500).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Selecciona una fecha, hora y peluquero válidos.' });
        return;
      }
      const input = parsed.data;
      const startMinutes = parseTimeToMinutes(input.time);
      if (startMinutes < 0) {
        res.status(400).json({ error: 'La hora seleccionada no es válida.' });
        return;
      }

      const txResult = await mutateDb((state) => {
        const appt = state.appointments.find((a) => a.manageToken && a.manageToken === token);
        if (!appt) return { error: 'Reserva no encontrada.', status: 404 as const };
        if (appt.status === 'cancelled' || appt.status === 'completed' || appt.status === 'no_show') {
          return {
            error: 'Esta reserva ya no puede modificarse porque está cancelada o finalizada.',
            status: 409 as const,
          };
        }

        const effectiveService: Service = state.services.find((s) => s.id === appt.serviceId) || {
          id: appt.serviceId,
          name: appt.serviceSnapshot.name,
          description: appt.serviceSnapshot.description,
          priceCents: appt.serviceSnapshot.priceCents,
          durationMinutes: appt.serviceSnapshot.durationMinutes,
          categoryId: '',
          barberIds: [],
          active: true,
          sortOrder: 0,
          images: [],
          createdAt: appt.createdAt,
          updatedAt: appt.updatedAt,
        };

        const candidateBarbers = state.barbers
          .filter((b) => b.active)
          .filter((b) => effectiveService.barberIds.length === 0 || effectiveService.barberIds.includes(b.id))
          .filter((b) => input.barberId === 'auto' || b.id === input.barberId)
          .sort((a, b) => a.sortOrder - b.sortOrder);

        if (candidateBarbers.length === 0) {
          return { error: 'El peluquero seleccionado no está disponible.', status: 409 as const };
        }

        let chosenBarber: Barber | null = null;
        let chosenChair: Chair | null = null;
        let lastReason = 'Ese horario no está disponible. Elige otro turno.';

        for (const barber of candidateBarbers) {
          const check = validateSlotAvailability({
            date: input.date,
            startMinutes,
            durationMinutes: appt.serviceSnapshot.durationMinutes,
            barber,
            service: effectiveService,
            studio: state.studio,
            chairs: state.chairs,
            holidays: state.holidays,
            appointments: state.appointments,
            excludeAppointmentId: appt.id,
          });
          if (check.ok && check.assignedChair) {
            chosenBarber = barber;
            chosenChair = check.assignedChair;
            break;
          } else if (check.reason) {
            lastReason = check.reason;
          }
        }

        if (!chosenBarber || !chosenChair) {
          return { error: lastReason, status: 409 as const };
        }

        const prevDate = appt.date;
        const prevTime = appt.startTime;
        const prevBarberId = appt.barberId;
        const endMinutes = startMinutes + appt.serviceSnapshot.durationMinutes;

        appt.date = input.date;
        appt.startTime = formatMinutesToTime(startMinutes);
        appt.endTime = formatMinutesToTime(endMinutes);
        appt.startMinutes = startMinutes;
        appt.endMinutes = endMinutes;
        appt.barberId = chosenBarber.id;
        appt.barberName = chosenBarber.name;
        appt.chairId = chosenChair.id;
        appt.chairName = chosenChair.name;
        if (typeof input.notes === 'string') {
          appt.notes = input.notes;
        }
        appt.updatedAt = new Date().toISOString();
        appt.updatedByName = 'Cliente (enlace web)';

        const event: 'barber_changed' | 'rescheduled' | 'updated' =
          prevBarberId !== chosenBarber.id
            ? 'barber_changed'
            : prevDate !== appt.date || prevTime !== appt.startTime
              ? 'rescheduled'
              : 'updated';

        appendAudit(state, {
          actorName: `${appt.clientFirstName} ${appt.clientLastName}`.trim(),
          actorEmail: appt.clientEmail,
          actorRole: 'client',
          action: 'APPOINTMENT_SELF_UPDATED',
          entityType: 'appointment',
          entityId: appt.id,
          summary: `Reserva ${appt.code} modificada por el cliente (${prevDate} ${prevTime} → ${appt.date} ${appt.startTime}, ${appt.barberName}).`,
        });

        return {
          appointment: { ...appt },
          event,
          studio: state.studio,
          smtp: { ...state.smtp },
          emailTemplates: state.emailTemplates.map((t) => ({ ...t })),
        };
      });

      if ('error' in txResult) {
        res.status(txResult.status ?? 400).json({ error: txResult.error });
        return;
      }

      const emailStatus = await sendAppointmentNotifications({
        event: txResult.event,
        appointment: txResult.appointment,
        studio: txResult.studio,
        config: txResult.smtp,
        plainPassword: decryptSecret(txResult.smtp.passwordEncrypted),
        templates: txResult.emailTemplates,
      });

      await mutateDb((state) => {
        const stored = state.appointments.find((a) => a.id === txResult.appointment.id);
        if (stored) stored.emailStatus = emailStatus;
      });

      res.json({
        appointment: {
          id: txResult.appointment.id,
          code: txResult.appointment.code,
          clientFirstName: txResult.appointment.clientFirstName,
          clientLastName: txResult.appointment.clientLastName,
          clientPhone: txResult.appointment.clientPhone,
          clientEmail: txResult.appointment.clientEmail,
          serviceId: txResult.appointment.serviceId,
          serviceSnapshot: txResult.appointment.serviceSnapshot,
          barberId: txResult.appointment.barberId,
          barberName: txResult.appointment.barberName,
          chairName: txResult.appointment.chairName,
          date: txResult.appointment.date,
          startTime: txResult.appointment.startTime,
          endTime: txResult.appointment.endTime,
          status: txResult.appointment.status,
          notes: txResult.appointment.notes,
        },
        emailStatus,
      });
    }),
  );

  app.post(
    '/api/public/manage/:token/cancel',
    asyncHandler(async (req, res) => {
      const token = String(req.params.token || '').trim();
      if (!/^[a-f0-9]{24,64}$/i.test(token)) {
        res.status(404).json({ error: 'Enlace de gestión de cita no válido.' });
        return;
      }

      const txResult = await mutateDb((state) => {
        const appt = state.appointments.find((a) => a.manageToken && a.manageToken === token);
        if (!appt) return { error: 'Reserva no encontrada.', status: 404 as const };
        if (appt.status === 'cancelled') {
          return { error: 'Esta reserva ya estaba cancelada.', status: 409 as const };
        }
        if (appt.status === 'completed') {
          return { error: 'No se puede cancelar una cita ya finalizada.', status: 409 as const };
        }

        appt.status = 'cancelled';
        appt.updatedAt = new Date().toISOString();
        appt.updatedByName = 'Cliente (enlace web)';

        appendAudit(state, {
          actorName: `${appt.clientFirstName} ${appt.clientLastName}`.trim(),
          actorEmail: appt.clientEmail,
          actorRole: 'client',
          action: 'APPOINTMENT_SELF_CANCELLED',
          entityType: 'appointment',
          entityId: appt.id,
          summary: `Reserva ${appt.code} cancelada por el cliente desde su enlace de gestión (${appt.date} ${appt.startTime}).`,
        });

        return {
          appointment: { ...appt },
          studio: state.studio,
          smtp: { ...state.smtp },
          emailTemplates: state.emailTemplates.map((t) => ({ ...t })),
        };
      });

      if ('error' in txResult) {
        res.status(txResult.status ?? 400).json({ error: txResult.error });
        return;
      }

      const emailStatus = await sendAppointmentNotifications({
        event: 'cancelled',
        appointment: txResult.appointment,
        studio: txResult.studio,
        config: txResult.smtp,
        plainPassword: decryptSecret(txResult.smtp.passwordEncrypted),
        templates: txResult.emailTemplates,
      });

      await mutateDb((state) => {
        const stored = state.appointments.find((a) => a.id === txResult.appointment.id);
        if (stored) stored.emailStatus = emailStatus;
      });

      res.json({
        appointment: {
          id: txResult.appointment.id,
          code: txResult.appointment.code,
          status: 'cancelled',
        },
        emailStatus,
      });
    }),
  );

  // =========================================================================
  // PUBLIC PASSWORD RESET CONFIRMATION (VIA EMAILED SINGLE-USE LINK)
  // =========================================================================
  app.post(
    '/api/public/reset-password',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        token: z.string().trim().min(20).max(200),
        newPassword: z.string().min(6, 'Mínimo 6 caracteres.').max(128),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Introduce un enlace válido y una contraseña de al menos 6 caracteres.' });
        return;
      }

      const tokenHash = hashResetToken(parsed.data.token);
      const nowMs = Date.now();

      const result = await mutateDb((state) => {
        const user = state.adminUsers.find(
          (u) => u.passwordResetTokenHash && safeHashEqual(u.passwordResetTokenHash, tokenHash),
        );
        if (!user || !user.active || !user.passwordResetExpiresAt) {
          return { error: 'El enlace de restablecimiento no es válido o ya ha sido utilizado.', status: 400 as const };
        }
        const expiresMs = Date.parse(user.passwordResetExpiresAt);
        if (Number.isNaN(expiresMs) || expiresMs < nowMs) {
          user.passwordResetTokenHash = '';
          user.passwordResetExpiresAt = '';
          return { error: 'El enlace ha caducado. Solicita uno nuevo al administrador.', status: 400 as const };
        }

        user.passwordHash = hashPassword(parsed.data.newPassword);
        user.passwordResetTokenHash = '';
        user.passwordResetExpiresAt = '';

        appendAudit(state, {
          actorName: user.name,
          actorEmail: user.email,
          actorRole: user.role,
          action: 'USER_PASSWORD_RESET_SELF',
          entityType: 'user',
          entityId: user.id,
          summary: `Contraseña restablecida mediante enlace de correo (${user.email}).`,
        });

        return { ok: true, email: user.email };
      });

      if ('error' in result) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }

      res.json({ ok: true, email: result.email });
    }),
  );

  // =========================================================================
  // AUTH & FIRST-RUN SUPER ADMIN SETUP
  // =========================================================================
  app.get(
    '/api/admin/bootstrap-status',
    asyncHandler(async (_req, res) => {
      const data = await readDb((state) => ({
        needsSetup: state.adminUsers.length === 0,
        studioName: state.studio.name,
        logoUrl: state.studio.logoUrl,
      }));
      res.json(data);
    }),
  );

  app.post(
    '/api/admin/bootstrap',
    asyncHandler(async (req, res) => {
      const schema = bootstrapSchema.extend({
        enableMfa: z.boolean().optional().default(true),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Completa nombre, correo válido y contraseña (mínimo 6 caracteres).' });
        return;
      }
      const { name, email, password, enableMfa, rememberMe } = parsed.data;
      const pendingSecret = enableMfa ? generateTotpSecret() : '';

      const result = await mutateDb((state) => {
        if (state.adminUsers.length > 0) {
          return { error: 'La cuenta Super Admin inicial ya ha sido configurada.', status: 403 as const };
        }
        const now = new Date().toISOString();
        const user = {
          id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          name,
          email: email.toLowerCase(),
          passwordHash: hashPassword(password),
          role: 'super_admin' as const,
          active: true,
          barberId: null,
          mfaEnabled: false,
          mfaSecretEncrypted: '',
          mfaPendingSecretEncrypted: pendingSecret ? encryptSecret(pendingSecret) : '',
          mfaRecoveryCodeHashes: [],
          createdAt: now,
          lastLoginAt: now,
        };
        state.adminUsers.push(user);
        appendAudit(state, {
          actorName: name,
          actorEmail: user.email,
          actorRole: 'super_admin',
          action: 'SUPER_ADMIN_SETUP',
          entityType: 'user',
          entityId: user.id,
          summary: `Cuenta Super Admin inicial registrada (${user.email}).`,
        });
        return { user, studioName: state.studio.name };
      });

      if ('error' in result) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }

      const token = signSessionToken(result.user, rememberMe);
      setSessionCookie(res, token, rememberMe);
      if (enableMfa && pendingSecret) {
        const otpAuthUri = buildOtpAuthUri({
          secret: pendingSecret,
          accountEmail: result.user.email,
          issuer: result.studioName || 'BlackBox Studio',
        });
        const qrDataUrl = await QRCode.toDataURL(otpAuthUri, {
          width: 240,
          margin: 1,
          color: { dark: '#0E0E10', light: '#FFFFFF' },
        });
        res.status(201).json({
          token,
          user: toPublicAdmin(result.user),
          mfaSetup: {
            qrDataUrl,
            manualKey: formatSecretForDisplay(pendingSecret),
            otpAuthUri,
          },
        });
        return;
      }

      res.status(201).json({
        token,
        user: toPublicAdmin(result.user),
      });
    }),
  );

  app.post(
    '/api/admin/login',
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Introduce tu correo y contraseña.' });
        return;
      }
      const { email, password, rememberMe } = parsed.data;
      const result = await mutateDb((state) => {
        const user = state.adminUsers.find(
          (u) => u.email.toLowerCase() === email.toLowerCase(),
        );
        if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
          return { error: 'Credenciales incorrectas o usuario desactivado.' };
        }
        if (user.mfaEnabled && user.mfaSecretEncrypted) {
          return { mfaRequired: true as const, user };
        }
        user.lastLoginAt = new Date().toISOString();
        appendAudit(state, {
          actorName: user.name,
          actorEmail: user.email,
          actorRole: user.role,
          action: 'LOGIN',
          entityType: 'user',
          entityId: user.id,
          summary: `Inicio de sesión en el panel de administración.`,
        });
        return { mfaRequired: false as const, user };
      });

      if ('error' in result) {
        res.status(401).json({ error: result.error });
        return;
      }

      if (result.mfaRequired) {
        const mfaToken = signMfaChallengeToken(result.user, rememberMe);
        res.json({
          mfaRequired: true,
          mfaToken,
          email: result.user.email,
        });
        return;
      }

      const token = signSessionToken(result.user, rememberMe);
      setSessionCookie(res, token, rememberMe);
      res.json({
        mfaRequired: false,
        token,
        user: toPublicAdmin(result.user),
      });
    }),
  );

  app.post(
    '/api/admin/login/verify-mfa',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        mfaToken: z.string().min(10),
        code: z.string().trim().min(6).max(20),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Introduce el código de 6 dígitos o un código de recuperación.' });
        return;
      }
      const challenge = verifyMfaChallengeToken(parsed.data.mfaToken);
      if (!challenge) {
        res.status(401).json({ error: 'El reto de verificación ha expirado. Vuelve a iniciar sesión.' });
        return;
      }

      const result = await mutateDb((state) => {
        const user = state.adminUsers.find((u) => u.id === challenge.sub);
        if (!user || !user.active || !user.mfaEnabled || !user.mfaSecretEncrypted) {
          return { error: 'Cuenta no disponible para verificación MFA.' };
        }
        const secret = decryptSecret(user.mfaSecretEncrypted);
        const totpValid = verifyTotpCode(secret, parsed.data.code);
        let usedRecovery = false;

        if (!totpValid) {
          const normalized = normalizeRecoveryCode(parsed.data.code);
          const hashes = user.mfaRecoveryCodeHashes || [];
          const matchIdx = hashes.findIndex((h) => verifyPassword(normalized, h));
          if (matchIdx === -1) {
            return { error: 'Código de verificación incorrecto o ya utilizado.' };
          }
          usedRecovery = true;
          hashes.splice(matchIdx, 1);
          user.mfaRecoveryCodeHashes = hashes;
        }

        user.lastLoginAt = new Date().toISOString();
        appendAudit(state, {
          actorName: user.name,
          actorEmail: user.email,
          actorRole: user.role,
          action: usedRecovery ? 'LOGIN_MFA_RECOVERY' : 'LOGIN_MFA',
          entityType: 'user',
          entityId: user.id,
          summary: usedRecovery
            ? 'Inicio de sesión con código de recuperación MFA.'
            : 'Inicio de sesión verificado con MFA (TOTP).',
        });
        return { user, usedRecovery, remainingRecoveryCodes: (user.mfaRecoveryCodeHashes || []).length };
      });

      if ('error' in result) {
        res.status(401).json({ error: result.error });
        return;
      }

      const rememberMe = Boolean(challenge.rememberMe);
      const token = signSessionToken(result.user, rememberMe);
      setSessionCookie(res, token, rememberMe);
      res.json({
        token,
        user: toPublicAdmin(result.user),
        usedRecovery: result.usedRecovery,
        remainingRecoveryCodes: result.remainingRecoveryCodes,
      });
    }),
  );

  // Authenticated MFA enrollment & management
  app.get(
    '/api/admin/mfa/status',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const info = await readDb((state) => {
        const user = state.adminUsers.find((u) => u.id === req.adminUser?.sub);
        if (!user) return null;
        return {
          mfaEnabled: Boolean(user.mfaEnabled),
          recoveryCodesRemaining: (user.mfaRecoveryCodeHashes || []).length,
        };
      });
      if (!info) {
        res.status(404).json({ error: 'Usuario no encontrado.' });
        return;
      }
      res.json(info);
    }),
  );

  app.post(
    '/api/admin/mfa/setup',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const secret = generateTotpSecret();
      const result = await mutateDb((state) => {
        const user = state.adminUsers.find((u) => u.id === req.adminUser?.sub);
        if (!user || !user.active) return null;
        user.mfaPendingSecretEncrypted = encryptSecret(secret);
        return { email: user.email, studioName: state.studio.name };
      });
      if (!result) {
        res.status(404).json({ error: 'Usuario no encontrado.' });
        return;
      }
      const otpAuthUri = buildOtpAuthUri({
        secret,
        accountEmail: result.email,
        issuer: result.studioName || 'BlackBox Studio',
      });
      const qrDataUrl = await QRCode.toDataURL(otpAuthUri, {
        width: 240,
        margin: 1,
        color: { dark: '#0E0E10', light: '#FFFFFF' },
      });
      res.json({
        qrDataUrl,
        manualKey: formatSecretForDisplay(secret),
        otpAuthUri,
      });
    }),
  );

  app.post(
    '/api/admin/mfa/confirm',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        code: z.string().trim().min(6).max(10),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Introduce el código de 6 dígitos de tu app de autenticación.' });
        return;
      }
      const recoveryCodes = generateRecoveryCodes(8);
      const result = await mutateDb((state) => {
        const user = state.adminUsers.find((u) => u.id === req.adminUser?.sub);
        if (!user || !user.active) return { error: 'Usuario no encontrado.', status: 404 as const };
        if (!user.mfaPendingSecretEncrypted) {
          return { error: 'No hay una configuración MFA pendiente. Genera un nuevo código QR.', status: 400 as const };
        }
        const pendingSecret = decryptSecret(user.mfaPendingSecretEncrypted);
        if (!verifyTotpCode(pendingSecret, parsed.data.code)) {
          return { error: 'El código de 6 dígitos no coincide. Revisa la hora de tu móvil e inténtalo de nuevo.', status: 400 as const };
        }
        user.mfaEnabled = true;
        user.mfaSecretEncrypted = user.mfaPendingSecretEncrypted;
        user.mfaPendingSecretEncrypted = '';
        user.mfaRecoveryCodeHashes = recoveryCodes.map((c) => hashPassword(normalizeRecoveryCode(c)));
        appendAudit(state, {
          actorName: user.name,
          actorEmail: user.email,
          actorRole: user.role,
          action: 'MFA_ENABLED',
          entityType: 'user',
          entityId: user.id,
          summary: 'Autenticación en dos pasos (MFA TOTP) activada.',
        });
        return { user: toPublicAdmin(user) };
      });
      if ('error' in result) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      res.json({
        user: result.user,
        recoveryCodes,
      });
    }),
  );

  app.post(
    '/api/admin/mfa/disable',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        password: z.string().min(1),
        code: z.string().trim().min(6).max(20),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Introduce tu contraseña y un código MFA válido para desactivar MFA.' });
        return;
      }
      const result = await mutateDb((state) => {
        const user = state.adminUsers.find((u) => u.id === req.adminUser?.sub);
        if (!user || !user.active) return { error: 'Usuario no encontrado.', status: 404 as const };
        if (!verifyPassword(parsed.data.password, user.passwordHash)) {
          return { error: 'Contraseña incorrecta.', status: 401 as const };
        }
        const secret = decryptSecret(user.mfaSecretEncrypted || '');
        const totpOk = secret && verifyTotpCode(secret, parsed.data.code);
        const normalized = normalizeRecoveryCode(parsed.data.code);
        const recOk = (user.mfaRecoveryCodeHashes || []).some((h) => verifyPassword(normalized, h));
        if (!totpOk && !recOk) {
          return { error: 'Código MFA o de recuperación incorrecto.', status: 401 as const };
        }
        user.mfaEnabled = false;
        user.mfaSecretEncrypted = '';
        user.mfaPendingSecretEncrypted = '';
        user.mfaRecoveryCodeHashes = [];
        appendAudit(state, {
          actorName: user.name,
          actorEmail: user.email,
          actorRole: user.role,
          action: 'MFA_DISABLED',
          entityType: 'user',
          entityId: user.id,
          summary: 'Autenticación en dos pasos (MFA TOTP) desactivada.',
        });
        return { user: toPublicAdmin(user) };
      });
      if ('error' in result) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      res.json({ user: result.user });
    }),
  );

  app.get(
    '/api/admin/me',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = await readDb((state) => {
        const found = state.adminUsers.find((u) => u.id === req.adminUser?.sub);
        return found && found.active ? toPublicAdmin(found) : null;
      });
      if (!user) {
        clearSessionCookie(res);
        res.status(401).json({ error: 'Usuario no encontrado o inactivo.' });
        return;
      }
      res.json({ user });
    }),
  );

  app.post('/api/admin/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // =========================================================================
  // PROTECTED ADMIN: STATS & DASHBOARD
  // =========================================================================
  app.get(
    '/api/admin/stats',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const isSuperAdmin = req.adminUser?.role === 'super_admin';
      const stats = await readDb((state) => {
        const today = formatLocalDate(new Date());
        const monthPrefix = today.slice(0, 7);

        const todayAppointments = state.appointments.filter(
          (a) => a.date === today && a.status !== 'cancelled',
        ).length;

        const upcomingAppointments = state.appointments.filter(
          (a) => a.date >= today && (a.status === 'confirmed' || a.status === 'pending'),
        ).length;

        const monthAppts = state.appointments.filter((a) => a.date.startsWith(monthPrefix));
        const completedMonth = monthAppts.filter((a) => a.status === 'completed').length;
        const cancelledMonth = monthAppts.filter((a) => a.status === 'cancelled').length;
        const noShowMonth = monthAppts.filter((a) => a.status === 'no_show').length;

        const estimatedRevenueMonthCents = monthAppts
          .filter((a) => a.status === 'completed' || a.status === 'confirmed')
          .reduce((sum, a) => sum + a.serviceSnapshot.priceCents, 0);

        const serviceAgg = new Map<string, { name: string; count: number; revenueCents: number }>();
        for (const a of state.appointments) {
          if (a.status === 'cancelled') continue;
          const prev = serviceAgg.get(a.serviceSnapshot.name) || {
            name: a.serviceSnapshot.name,
            count: 0,
            revenueCents: 0,
          };
          prev.count += 1;
          prev.revenueCents += a.serviceSnapshot.priceCents;
          serviceAgg.set(a.serviceSnapshot.name, prev);
        }

        const barberAgg = new Map<string, { barberId: string; barberName: string; count: number }>();
        for (const b of state.barbers.filter((x) => x.active)) {
          barberAgg.set(b.id, { barberId: b.id, barberName: b.name, count: 0 });
        }
        for (const a of state.appointments) {
          if (a.status === 'cancelled') continue;
          const entry = barberAgg.get(a.barberId);
          if (entry) entry.count += 1;
        }

        const nextAppointments = state.appointments
          .filter((a) => a.date >= today && (a.status === 'confirmed' || a.status === 'pending'))
          .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
          .slice(0, 8);

        return {
          todayAppointments,
          upcomingAppointments,
          completedMonth,
          cancelledMonth,
          noShowMonth,
          estimatedRevenueMonthCents,
          totalClients: state.clients.length,
          activeServices: state.services.filter((s) => s.active).length,
          activeBarbers: state.barbers.filter((b) => b.active).length,
          activeChairs: state.chairs.filter((c) => c.active).length,
          recentAudit: isSuperAdmin ? state.auditLog.slice(0, 10) : [],
          nextAppointments,
          topServices: Array.from(serviceAgg.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 5),
          barberLoad: Array.from(barberAgg.values()).sort((a, b) => b.count - a.count),
        };
      });
      res.json(stats);
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: LOCAL IMAGE UPLOADS (sharp WebP optimization)
  // =========================================================================
  app.post(
    '/api/admin/uploads/image',
    requireAuth,
    (req, res, next) => {
      imageUploadMiddleware.single('file')(req, res, (err: unknown) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Error al subir la imagen.' });
          return;
        }
        next();
      });
    },
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      if (!req.file) {
        res.status(400).json({ error: 'No se recibió ningún archivo de imagen.' });
        return;
      }
      const rawPrefix = String(req.body?.kind || 'service');
      const prefix =
        rawPrefix === 'logo' || rawPrefix === 'barber' || rawPrefix === 'hero'
          ? rawPrefix
          : 'service';
      const saved = await optimizeAndSaveImage(req.file.buffer, prefix);
      res.status(201).json(saved);
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: STUDIO GENERAL SETTINGS
  // =========================================================================
  app.get(
    '/api/admin/studio',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const studio = await readDb((state) => state.studio);
      res.json({ studio });
    }),
  );

  app.put(
    '/api/admin/studio',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        name: z.string().trim().min(1).max(120),
        tagline: z.string().trim().max(200).default(''),
        description: z.string().trim().max(1000).default(''),
        address: z.string().trim().max(200).default(''),
        city: z.string().trim().max(120).default(''),
        phone: z.string().trim().max(50).default(''),
        whatsapp: z.string().trim().max(200).optional().default(''),
        email: z.string().trim().max(160).default(''),
        website: z.string().trim().max(200).default(''),
        instagram: z.string().trim().max(300).default(''),
        mapsUrl: z.string().trim().max(500).optional().default(''),
        logoUrl: z.string().trim().max(400).default(''),
        heroImageUrl: z.string().trim().max(400).default(''),
        currency: z.string().trim().max(10).default('EUR'),
        currencySymbol: z.string().trim().max(5).default('€'),
        slotIntervalMinutes: z.number().int().min(5).max(120).default(15),
        minAdvanceMinutes: z.number().int().min(0).max(10080).default(30),
        maxAdvanceDays: z.number().int().min(1).max(365).default(60),
        cancellationPolicy: z.string().trim().max(800).default(''),
        timezone: z.string().trim().max(80).default('Europe/Madrid'),
        schedule: z.array(scheduleDaySchema).min(7).max(7),
        translations: studioTranslationsSchema,
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de configuración del estudio no válidos.' });
        return;
      }

      const studio = await mutateDb((state) => {
        state.studio = {
          ...parsed.data,
          mapsUrl: sanitizeExternalUrl(parsed.data.mapsUrl),
          logoUrl: sanitizeImageUrl(parsed.data.logoUrl),
          heroImageUrl: sanitizeImageUrl(parsed.data.heroImageUrl) || state.studio.heroImageUrl,
          schedule: normalizeScheduleDays(parsed.data.schedule as ScheduleDay[]),
          translations:
            parsed.data.translations !== undefined
              ? sanitizeTranslations(parsed.data.translations)
              : state.studio.translations,
        };
        appendAudit(state, {
          ...getActor(req),
          action: 'STUDIO_UPDATED',
          entityType: 'studio',
          entityId: 'studio',
          summary: `Configuración general y horarios de ${state.studio.name} actualizados.`,
        });
        return state.studio;
      });
      res.json({ studio });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: CATEGORIES
  // =========================================================================
  app.get(
    '/api/admin/categories',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const categories = await readDb((state) =>
        [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder),
      );
      res.json({ categories });
    }),
  );

  app.post(
    '/api/admin/categories',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        name: z.string().trim().min(1).max(100),
        description: z.string().trim().max(400).default(''),
        sortOrder: z.number().int().default(0),
        active: z.boolean().default(true),
        translations: categoryTranslationsSchema,
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Nombre de categoría obligatorio.' });
        return;
      }
      const category = await mutateDb((state) => {
        const created: Category = {
          id: `cat-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          ...parsed.data,
          translations: sanitizeTranslations(parsed.data.translations),
        };
        state.categories.push(created);
        appendAudit(state, {
          ...getActor(req),
          action: 'CATEGORY_CREATED',
          entityType: 'category',
          entityId: created.id,
          summary: `Categoría creada: ${created.name}.`,
        });
        return created;
      });
      res.status(201).json({ category });
    }),
  );

  app.put(
    '/api/admin/categories/:id',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        name: z.string().trim().min(1).max(100),
        description: z.string().trim().max(400).default(''),
        sortOrder: z.number().int().default(0),
        active: z.boolean().default(true),
        translations: categoryTranslationsSchema,
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de categoría no válidos.' });
        return;
      }
      const category = await mutateDb((state) => {
        const found = state.categories.find((c) => c.id === req.params.id);
        if (!found) return null;
        Object.assign(found, parsed.data, {
          translations:
            parsed.data.translations !== undefined
              ? sanitizeTranslations(parsed.data.translations)
              : found.translations,
        });
        appendAudit(state, {
          ...getActor(req),
          action: 'CATEGORY_UPDATED',
          entityType: 'category',
          entityId: found.id,
          summary: `Categoría actualizada: ${found.name}.`,
        });
        return found;
      });
      if (!category) {
        res.status(404).json({ error: 'Categoría no encontrada.' });
        return;
      }
      res.json({ category });
    }),
  );

  app.delete(
    '/api/admin/categories/:id',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await mutateDb((state) => {
        const idx = state.categories.findIndex((c) => c.id === req.params.id);
        if (idx < 0) return null;
        const [item] = state.categories.splice(idx, 1);
        appendAudit(state, {
          ...getActor(req),
          action: 'CATEGORY_DELETED',
          entityType: 'category',
          entityId: item.id,
          summary: `Categoría eliminada: ${item.name}.`,
        });
        return item;
      });
      if (!removed) {
        res.status(404).json({ error: 'Categoría no encontrada.' });
        return;
      }
      res.json({ ok: true });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: SERVICES & PHOTOS
  // =========================================================================
  const serviceImageSchema = z.object({
    id: z.string().min(1),
    url: z.string().min(1),
    thumbnailUrl: z.string().min(1),
    alt: z.string().default(''),
    isPrimary: z.boolean().default(false),
    sortOrder: z.number().int().default(0),
    sizeBytes: z.number().optional(),
    uploadedAt: z.string().default(() => new Date().toISOString()),
  });

  const serviceBodySchema = z.object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000).default(''),
    priceCents: z.number().int().min(0),
    durationMinutes: z.number().int().min(5).max(480),
    categoryId: z.string().default(''),
    barberIds: z.array(z.string()).default([]),
    active: z.boolean().default(true),
    sortOrder: z.number().int().default(0),
    images: z.array(serviceImageSchema).default([]),
    translations: serviceTranslationsSchema,
  });

  function normalizeServiceImages(images: ServiceImage[]): ServiceImage[] {
    const clean = images
      .map((img, i) => ({
        ...img,
        url: sanitizeImageUrl(img.url),
        thumbnailUrl: sanitizeImageUrl(img.thumbnailUrl) || sanitizeImageUrl(img.url),
        sortOrder: img.sortOrder ?? i + 1,
      }))
      .filter((img) => Boolean(img.url));
    if (clean.length > 0 && !clean.some((i) => i.isPrimary)) {
      clean[0].isPrimary = true;
    }
    return clean;
  }

  app.get(
    '/api/admin/services',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const services = await readDb((state) =>
        [...state.services].sort((a, b) => a.sortOrder - b.sortOrder),
      );
      res.json({ services });
    }),
  );

  app.post(
    '/api/admin/services',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = serviceBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Revisa los datos del servicio (nombre, precio y duración).' });
        return;
      }
      const now = new Date().toISOString();
      const service = await mutateDb((state) => {
        const created: Service = {
          id: `srv-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          ...parsed.data,
          images: normalizeServiceImages(parsed.data.images),
          translations: sanitizeTranslations(parsed.data.translations),
          createdAt: now,
          updatedAt: now,
        };
        state.services.push(created);
        appendAudit(state, {
          ...getActor(req),
          action: 'SERVICE_CREATED',
          entityType: 'service',
          entityId: created.id,
          summary: `Servicio creado: ${created.name} (${(created.priceCents / 100).toFixed(2)} €, ${created.durationMinutes} min).`,
        });
        return created;
      });
      res.status(201).json({ service });
    }),
  );

  app.put(
    '/api/admin/services/:id',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = serviceBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de servicio no válidos.' });
        return;
      }
      const updated = await mutateDb((state) => {
        const found = state.services.find((s) => s.id === req.params.id);
        if (!found) return null;
        const oldUrls = new Set(found.images.flatMap((i) => [i.url, i.thumbnailUrl]));
        const nextImages = normalizeServiceImages(parsed.data.images);
        const nextUrls = new Set(nextImages.flatMap((i) => [i.url, i.thumbnailUrl]));

        // Delete removed local uploaded images from Ubuntu disk
        for (const u of oldUrls) {
          if (!nextUrls.has(u) && u.startsWith('/api/uploads/')) {
            const referencedElsewhere = state.services.some(
              (s) => s.id !== found.id && s.images.some((img) => img.url === u || img.thumbnailUrl === u),
            );
            if (!referencedElsewhere) deleteLocalUploadByUrl(u);
          }
        }

        Object.assign(found, parsed.data, {
          images: nextImages,
          translations:
            parsed.data.translations !== undefined
              ? sanitizeTranslations(parsed.data.translations)
              : found.translations,
          updatedAt: new Date().toISOString(),
        });
        appendAudit(state, {
          ...getActor(req),
          action: 'SERVICE_UPDATED',
          entityType: 'service',
          entityId: found.id,
          summary: `Servicio editado: ${found.name} (${found.active ? 'activo' : 'inactivo'}).`,
        });
        return found;
      });
      if (!updated) {
        res.status(404).json({ error: 'Servicio no encontrado.' });
        return;
      }
      res.json({ service: updated });
    }),
  );

  app.delete(
    '/api/admin/services/:id',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await mutateDb((state) => {
        const idx = state.services.findIndex((s) => s.id === req.params.id);
        if (idx < 0) return null;
        const [item] = state.services.splice(idx, 1);
        for (const img of item.images) {
          deleteLocalUploadByUrl(img.url);
          deleteLocalUploadByUrl(img.thumbnailUrl);
        }
        appendAudit(state, {
          ...getActor(req),
          action: 'SERVICE_DELETED',
          entityType: 'service',
          entityId: item.id,
          summary: `Servicio eliminado: ${item.name}.`,
        });
        return item;
      });
      if (!removed) {
        res.status(404).json({ error: 'Servicio no encontrado.' });
        return;
      }
      res.json({ ok: true });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: CHAIRS
  // =========================================================================
  const chairSchema = z.object({
    code: z.string().trim().min(1).max(20),
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(400).default(''),
    active: z.boolean().default(true),
    sortOrder: z.number().int().default(0),
  });

  app.get(
    '/api/admin/chairs',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const chairs = await readDb((state) =>
        [...state.chairs].sort((a, b) => a.sortOrder - b.sortOrder),
      );
      res.json({ chairs });
    }),
  );

  app.post(
    '/api/admin/chairs',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = chairSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de silla no válidos.' });
        return;
      }
      const chair = await mutateDb((state) => {
        const created: Chair = {
          id: `chair-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          ...parsed.data,
        };
        state.chairs.push(created);
        appendAudit(state, {
          ...getActor(req),
          action: 'CHAIR_CREATED',
          entityType: 'chair',
          entityId: created.id,
          summary: `Silla creada: ${created.name} (${created.code}).`,
        });
        return created;
      });
      res.status(201).json({ chair });
    }),
  );

  app.put(
    '/api/admin/chairs/:id',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = chairSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de silla no válidos.' });
        return;
      }
      const chair = await mutateDb((state) => {
        const found = state.chairs.find((c) => c.id === req.params.id);
        if (!found) return null;
        Object.assign(found, parsed.data);
        appendAudit(state, {
          ...getActor(req),
          action: 'CHAIR_UPDATED',
          entityType: 'chair',
          entityId: found.id,
          summary: `Silla actualizada: ${found.name}.`,
        });
        return found;
      });
      if (!chair) {
        res.status(404).json({ error: 'Silla no encontrada.' });
        return;
      }
      res.json({ chair });
    }),
  );

  app.delete(
    '/api/admin/chairs/:id',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await mutateDb((state) => {
        const idx = state.chairs.findIndex((c) => c.id === req.params.id);
        if (idx < 0) return null;
        const [item] = state.chairs.splice(idx, 1);
        for (const b of state.barbers) {
          if (b.chairId === item.id) b.chairId = null;
        }
        appendAudit(state, {
          ...getActor(req),
          action: 'CHAIR_DELETED',
          entityType: 'chair',
          entityId: item.id,
          summary: `Silla eliminada: ${item.name}.`,
        });
        return item;
      });
      if (!removed) {
        res.status(404).json({ error: 'Silla no encontrada.' });
        return;
      }
      res.json({ ok: true });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: BARBERS
  // =========================================================================
  const barberSchema = z.object({
    name: z.string().trim().min(1).max(120),
    specialty: z.string().trim().max(160).default(''),
    bio: z.string().trim().max(800).default(''),
    phone: z.string().trim().max(50).default(''),
    email: z.string().trim().max(160).default(''),
    avatarUrl: z.string().trim().max(400).default(''),
    chairId: z.string().nullable().default(null),
    active: z.boolean().default(true),
    sortOrder: z.number().int().default(0),
    useCustomSchedule: z.boolean().default(false),
    schedule: z.array(scheduleDaySchema).default([]),
    translations: barberTranslationsSchema,
  });

  app.get(
    '/api/admin/barbers',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const barbers = await readDb((state) =>
        [...state.barbers].sort((a, b) => a.sortOrder - b.sortOrder),
      );
      res.json({ barbers });
    }),
  );

  app.post(
    '/api/admin/barbers',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = barberSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de peluquero no válidos.' });
        return;
      }
      const barber = await mutateDb((state) => {
        const created: Barber = {
          id: `barber-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          ...parsed.data,
          avatarUrl: sanitizeImageUrl(parsed.data.avatarUrl),
          translations: sanitizeTranslations(parsed.data.translations),
          schedule:
            parsed.data.schedule.length === 7
              ? normalizeScheduleDays(parsed.data.schedule as ScheduleDay[])
              : normalizeScheduleDays((state.studio.schedule as ScheduleDay[]).map((d) => ({ ...d }))),
        };
        state.barbers.push(created);
        appendAudit(state, {
          ...getActor(req),
          action: 'BARBER_CREATED',
          entityType: 'barber',
          entityId: created.id,
          summary: `Peluquero añadido: ${created.name}.`,
        });
        return created;
      });
      res.status(201).json({ barber });
    }),
  );

  app.put(
    '/api/admin/barbers/:id',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = barberSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de peluquero no válidos.' });
        return;
      }
      const barber = await mutateDb((state) => {
        const found = state.barbers.find((b) => b.id === req.params.id);
        if (!found) return null;
        Object.assign(found, parsed.data, {
          avatarUrl: sanitizeImageUrl(parsed.data.avatarUrl),
          translations:
            parsed.data.translations !== undefined
              ? sanitizeTranslations(parsed.data.translations)
              : found.translations,
          schedule:
            parsed.data.schedule.length === 7
              ? normalizeScheduleDays(parsed.data.schedule as ScheduleDay[])
              : found.schedule,
        });
        appendAudit(state, {
          ...getActor(req),
          action: 'BARBER_UPDATED',
          entityType: 'barber',
          entityId: found.id,
          summary: `Peluquero actualizado: ${found.name}.`,
        });
        return found;
      });
      if (!barber) {
        res.status(404).json({ error: 'Peluquero no encontrado.' });
        return;
      }
      res.json({ barber });
    }),
  );

  app.delete(
    '/api/admin/barbers/:id',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await mutateDb((state) => {
        const idx = state.barbers.findIndex((b) => b.id === req.params.id);
        if (idx < 0) return null;
        const [item] = state.barbers.splice(idx, 1);
        for (const s of state.services) {
          s.barberIds = s.barberIds.filter((id) => id !== item.id);
        }
        appendAudit(state, {
          ...getActor(req),
          action: 'BARBER_DELETED',
          entityType: 'barber',
          entityId: item.id,
          summary: `Peluquero eliminado: ${item.name}.`,
        });
        return item;
      });
      if (!removed) {
        res.status(404).json({ error: 'Peluquero no encontrado.' });
        return;
      }
      res.json({ ok: true });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: HOLIDAYS & VACATIONS
  // =========================================================================
  const holidaySchema = z.object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    label: z.string().trim().min(1).max(160),
    scope: z.enum(['studio', 'barber']),
    barberId: z.string().nullable().default(null),
  });

  app.get(
    '/api/admin/holidays',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const holidays = await readDb((state) =>
        [...state.holidays].sort((a, b) => a.startDate.localeCompare(b.startDate)),
      );
      res.json({ holidays });
    }),
  );

  app.post(
    '/api/admin/holidays',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = holidaySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Introduce fechas y descripción válidas.' });
        return;
      }
      if (parsed.data.endDate < parsed.data.startDate) {
        res.status(400).json({ error: 'La fecha final no puede ser anterior a la inicial.' });
        return;
      }
      const holiday = await mutateDb((state) => {
        const created: Holiday = {
          id: `hol-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          ...parsed.data,
          createdAt: new Date().toISOString(),
        };
        state.holidays.push(created);
        appendAudit(state, {
          ...getActor(req),
          action: 'HOLIDAY_CREATED',
          entityType: 'holiday',
          entityId: created.id,
          summary: `${created.scope === 'studio' ? 'Festivo del estudio' : 'Vacaciones'}: ${created.label} (${created.startDate} al ${created.endDate}).`,
        });
        return created;
      });
      res.status(201).json({ holiday });
    }),
  );

  app.delete(
    '/api/admin/holidays/:id',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const removed = await mutateDb((state) => {
        const idx = state.holidays.findIndex((h) => h.id === req.params.id);
        if (idx < 0) return null;
        const [item] = state.holidays.splice(idx, 1);
        appendAudit(state, {
          ...getActor(req),
          action: 'HOLIDAY_DELETED',
          entityType: 'holiday',
          entityId: item.id,
          summary: `Ausencia/festivo eliminado: ${item.label}.`,
        });
        return item;
      });
      if (!removed) {
        res.status(404).json({ error: 'Registro no encontrado.' });
        return;
      }
      res.json({ ok: true });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: USERS (SUPER ADMIN ONLY)
  // =========================================================================
  app.get(
    '/api/admin/users',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (_req, res) => {
      const users = await readDb((state) => state.adminUsers.map(toPublicAdmin));
      res.json({ users });
    }),
  );

  app.post(
    '/api/admin/users',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        name: z.string().trim().min(2).max(100),
        email: z.string().trim().email().max(160),
        password: z.string().min(6).max(128),
        role: z.enum(['super_admin', 'manager', 'barber']),
        active: z.boolean().default(true),
        barberId: z.string().nullable().default(null),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Completa nombre, correo válido y contraseña (mínimo 6 caracteres).' });
        return;
      }
      const result = await mutateDb((state) => {
        const lower = parsed.data.email.toLowerCase();
        if (state.adminUsers.some((u) => u.email.toLowerCase() === lower)) {
          return { error: 'Ya existe un usuario con ese correo electrónico.' };
        }
        const created = {
          id: `usr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          name: parsed.data.name,
          email: lower,
          passwordHash: hashPassword(parsed.data.password),
          role: parsed.data.role,
          active: parsed.data.active,
          barberId: parsed.data.barberId,
          mfaEnabled: false,
          mfaSecretEncrypted: '',
          mfaPendingSecretEncrypted: '',
          mfaRecoveryCodeHashes: [],
          createdAt: new Date().toISOString(),
          lastLoginAt: null,
        };
        state.adminUsers.push(created);
        appendAudit(state, {
          ...getActor(req),
          action: 'USER_CREATED',
          entityType: 'user',
          entityId: created.id,
          summary: `Usuario administrador creado: ${created.name} (${created.role}).`,
        });
        return { user: toPublicAdmin(created) };
      });
      if ('error' in result) {
        res.status(409).json({ error: result.error });
        return;
      }
      res.status(201).json(result);
    }),
  );

  app.put(
    '/api/admin/users/:id',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        name: z.string().trim().min(2).max(100),
        role: z.enum(['super_admin', 'manager', 'barber']),
        active: z.boolean(),
        barberId: z.string().nullable().default(null),
        newPassword: z.string().min(6).max(128).optional().or(z.literal('')),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de usuario no válidos.' });
        return;
      }
      const result = await mutateDb((state) => {
        const found = state.adminUsers.find((u) => u.id === req.params.id);
        if (!found) return { error: 'Usuario no encontrado.', status: 404 as const };
        found.name = parsed.data.name;
        found.role = parsed.data.role;
        found.active = parsed.data.active;
        found.barberId = parsed.data.barberId;
        if (parsed.data.newPassword) {
          found.passwordHash = hashPassword(parsed.data.newPassword);
        }
        appendAudit(state, {
          ...getActor(req),
          action: 'USER_UPDATED',
          entityType: 'user',
          entityId: found.id,
          summary: `Usuario actualizado: ${found.name} (${found.role}, ${found.active ? 'activo' : 'inactivo'}).`,
        });
        return { user: toPublicAdmin(found) };
      });
      if ('error' in result) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      res.json(result);
    }),
  );

  app.post(
    '/api/admin/users/:id/reset-password',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        newPassword: z.string().min(6, 'Mínimo 6 caracteres.').max(128),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
        return;
      }
      const result = await mutateDb((state) => {
        const found = state.adminUsers.find((u) => u.id === req.params.id);
        if (!found) return { error: 'Usuario no encontrado.', status: 404 as const };
        found.passwordHash = hashPassword(parsed.data.newPassword);
        appendAudit(state, {
          ...getActor(req),
          action: 'USER_PASSWORD_RESET',
          entityType: 'user',
          entityId: found.id,
          summary: `Contraseña restablecida por Super Admin para ${found.name} (${found.email}).`,
        });
        return { user: toPublicAdmin(found) };
      });
      if ('error' in result) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      res.json(result);
    }),
  );

  app.post(
    '/api/admin/users/:id/send-reset-email',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashResetToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

      const txResult = await mutateDb((state) => {
        const found = state.adminUsers.find((u) => u.id === req.params.id);
        if (!found) return { error: 'Usuario no encontrado.', status: 404 as const };
        if (!found.active) {
          return { error: 'El usuario está desactivado.', status: 400 as const };
        }
        found.passwordResetTokenHash = tokenHash;
        found.passwordResetExpiresAt = expiresAt;
        const baseUrl = resolvePublicBaseUrl(state.studio);
        const resetUrl = `${baseUrl}/#restablecer/${rawToken}`;

        appendAudit(state, {
          ...getActor(req),
          action: 'USER_PASSWORD_RESET_SENT',
          entityType: 'user',
          entityId: found.id,
          summary: `Enlace de restablecimiento de contraseña generado para ${found.name} (${found.email}).`,
        });

        return {
          user: toPublicAdmin(found),
          studio: state.studio,
          smtp: { ...state.smtp },
          resetUrl,
        };
      });

      if ('error' in txResult) {
        res.status(txResult.status ?? 400).json({ error: txResult.error });
        return;
      }

      const sendResult = await sendPasswordResetEmail({
        config: txResult.smtp,
        plainPassword: decryptSecret(txResult.smtp.passwordEncrypted),
        studio: txResult.studio,
        toEmail: txResult.user.email,
        userName: txResult.user.name,
        resetUrl: txResult.resetUrl,
      });

      res.json({
        sent: sendResult.sent,
        skipped: Boolean(sendResult.skipped),
        message: sendResult.message,
        resetUrl: txResult.resetUrl,
        expiresAt,
      });
    }),
  );

  app.delete(
    '/api/admin/users/:id',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      if (req.params.id === req.adminUser?.sub) {
        res.status(400).json({ error: 'No puedes eliminar tu propia cuenta activa.' });
        return;
      }
      const removed = await mutateDb((state) => {
        const idx = state.adminUsers.findIndex((u) => u.id === req.params.id);
        if (idx < 0) return null;
        const [item] = state.adminUsers.splice(idx, 1);
        appendAudit(state, {
          ...getActor(req),
          action: 'USER_DELETED',
          entityType: 'user',
          entityId: item.id,
          summary: `Usuario eliminado: ${item.name}.`,
        });
        return item;
      });
      if (!removed) {
        res.status(404).json({ error: 'Usuario no encontrado.' });
        return;
      }
      res.json({ ok: true });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: CLIENTS & HISTORY
  // =========================================================================
  const clientSchema = z.object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(100),
    phone: z.string().trim().min(4).max(40),
    email: z.string().trim().email().max(160),
    notes: z.string().trim().max(1000).default(''),
  });

  app.get(
    '/api/admin/clients',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const clients = await readDb((state) => {
        return state.clients
          .map((c) => {
            const appts = state.appointments.filter((a) => a.clientId === c.id);
            return {
              ...c,
              totalAppointments: appts.length,
              cancelledCount: appts.filter((a) => a.status === 'cancelled').length,
              lastVisitDate:
                appts
                  .filter((a) => a.status === 'completed')
                  .map((a) => a.date)
                  .sort()
                  .pop() || null,
            };
          })
          .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
      });
      res.json({ clients });
    }),
  );

  app.post(
    '/api/admin/clients',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = clientSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Revisa los datos del cliente.' });
        return;
      }
      const now = new Date().toISOString();
      const client = await mutateDb((state) => {
        const created: Client = {
          id: `cli-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          ...parsed.data,
          email: parsed.data.email.toLowerCase(),
          createdAt: now,
          updatedAt: now,
        };
        state.clients.push(created);
        appendAudit(state, {
          ...getActor(req),
          action: 'CLIENT_CREATED',
          entityType: 'client',
          entityId: created.id,
          summary: `Cliente registrado: ${created.firstName} ${created.lastName}.`,
        });
        return created;
      });
      res.status(201).json({ client });
    }),
  );

  app.put(
    '/api/admin/clients/:id',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = clientSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de cliente no válidos.' });
        return;
      }
      const client = await mutateDb((state) => {
        const found = state.clients.find((c) => c.id === req.params.id);
        if (!found) return null;
        Object.assign(found, parsed.data, {
          email: parsed.data.email.toLowerCase(),
          updatedAt: new Date().toISOString(),
        });
        appendAudit(state, {
          ...getActor(req),
          action: 'CLIENT_UPDATED',
          entityType: 'client',
          entityId: found.id,
          summary: `Ficha de cliente actualizada: ${found.firstName} ${found.lastName}.`,
        });
        return found;
      });
      if (!client) {
        res.status(404).json({ error: 'Cliente no encontrado.' });
        return;
      }
      res.json({ client });
    }),
  );

  app.get(
    '/api/admin/clients/:id/history',
    requireAuth,
    asyncHandler(async (req, res) => {
      const result = await readDb((state) => {
        const client = state.clients.find((c) => c.id === req.params.id);
        if (!client) return null;
        const today = formatLocalDate(new Date());
        const all = state.appointments
          .filter((a) => a.clientId === client.id)
          .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
        return {
          client,
          upcoming: all.filter((a) => a.date >= today && a.status !== 'cancelled' && a.status !== 'completed'),
          past: all.filter((a) => a.date < today || a.status === 'completed'),
          cancelled: all.filter((a) => a.status === 'cancelled'),
          appointments: all,
        };
      });
      if (!result) {
        res.status(404).json({ error: 'Cliente no encontrado.' });
        return;
      }
      res.json(result);
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: APPOINTMENTS (CALENDAR, MANUAL CREATE, FULL EDIT)
  // =========================================================================
  app.get(
    '/api/admin/appointments',
    requireAuth,
    asyncHandler(async (req, res) => {
      const from = String(req.query.from || '');
      const to = String(req.query.to || '');
      const appointments = await readDb((state) => {
        return state.appointments
          .filter((a) => (!from || a.date >= from) && (!to || a.date <= to))
          .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
      });
      res.json({ appointments });
    }),
  );

  const adminCreateApptSchema = z.object({
    clientId: z.string().optional(),
    clientFirstName: z.string().trim().min(1).max(80),
    clientLastName: z.string().trim().min(1).max(100),
    clientPhone: z.string().trim().min(4).max(40),
    clientEmail: z.string().trim().email().max(160),
    serviceId: z.string().min(1),
    barberId: z.string().min(1),
    chairId: z.string().nullable().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    status: z.enum(['confirmed', 'pending', 'completed', 'cancelled', 'no_show']).default('confirmed'),
    notes: z.string().trim().max(500).default(''),
    sendEmail: z.boolean().default(true),
  });

  app.post(
    '/api/admin/appointments',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = adminCreateApptSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Revisa los datos de la cita manual.' });
        return;
      }
      const input = parsed.data;
      const startMinutes = parseTimeToMinutes(input.startTime);
      if (startMinutes < 0) {
        res.status(400).json({ error: 'Hora de inicio no válida.' });
        return;
      }

      const txResult = await mutateDb((state) => {
        const service = state.services.find((s) => s.id === input.serviceId);
        if (!service) return { error: 'Servicio no encontrado.', status: 404 as const };
        const barber = state.barbers.find((b) => b.id === input.barberId);
        if (!barber) return { error: 'Peluquero no encontrado.', status: 404 as const };

        const check = validateSlotAvailability({
          date: input.date,
          startMinutes,
          durationMinutes: service.durationMinutes,
          barber,
          service,
          studio: state.studio,
          chairs: state.chairs,
          holidays: state.holidays,
          appointments: state.appointments,
          ignoreAdvanceWindow: true,
          requestedChairId: input.chairId || null,
        });
        if (!check.ok || !check.assignedChair) {
          return { error: check.reason || 'El horario no está disponible.', status: 409 as const };
        }

        const now = new Date().toISOString();
        const lowerEmail = input.clientEmail.toLowerCase();
        let client =
          (input.clientId && state.clients.find((c) => c.id === input.clientId)) ||
          state.clients.find((c) => c.email.toLowerCase() === lowerEmail);

        if (!client) {
          client = {
            id: `cli-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            firstName: input.clientFirstName,
            lastName: input.clientLastName,
            phone: input.clientPhone,
            email: lowerEmail,
            notes: '',
            createdAt: now,
            updatedAt: now,
          };
          state.clients.push(client);
        }

        const category = state.categories.find((c) => c.id === service.categoryId);
        const primaryImg = service.images.find((i) => i.isPrimary) || service.images[0];
        const endMinutes = startMinutes + service.durationMinutes;
        const actor = getActor(req);

        const appointment: Appointment = {
          id: `apt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          code: nextAppointmentCode(state),
          clientId: client.id,
          clientFirstName: input.clientFirstName,
          clientLastName: input.clientLastName,
          clientPhone: input.clientPhone,
          clientEmail: lowerEmail,
          serviceId: service.id,
          serviceSnapshot: {
            name: service.name,
            description: service.description,
            priceCents: service.priceCents,
            durationMinutes: service.durationMinutes,
            imageUrl: primaryImg?.url || '',
            categoryName: category?.name || '',
          },
          barberId: barber.id,
          barberName: barber.name,
          chairId: check.assignedChair.id,
          chairName: check.assignedChair.name,
          date: input.date,
          startTime: formatMinutesToTime(startMinutes),
          endTime: formatMinutesToTime(endMinutes),
          startMinutes,
          endMinutes,
          status: input.status,
          notes: input.notes,
          source: 'admin',
          manageToken: crypto.randomBytes(24).toString('hex'),
          createdAt: now,
          updatedAt: now,
          updatedByName: actor.actorName,
        };
        state.appointments.push(appointment);
        appendAudit(state, {
          ...actor,
          action: 'APPOINTMENT_CREATED_MANUAL',
          entityType: 'appointment',
          entityId: appointment.id,
          summary: `Cita manual ${appointment.code}: ${appointment.clientFirstName} ${appointment.clientLastName} · ${service.name} (${appointment.date} ${appointment.startTime}).`,
        });

        return {
          appointment,
          studio: state.studio,
          smtp: { ...state.smtp },
          emailTemplates: state.emailTemplates.map((t) => ({ ...t })),
        };
      });

      if ('error' in txResult) {
        res.status(txResult.status ?? 400).json({ error: txResult.error });
        return;
      }

      let emailStatus = 'Envío omitido';
      if (input.sendEmail) {
        emailStatus = await sendAppointmentNotifications({
          event: 'created',
          appointment: txResult.appointment,
          studio: txResult.studio,
          config: txResult.smtp,
          plainPassword: decryptSecret(txResult.smtp.passwordEncrypted),
          templates: txResult.emailTemplates,
        });
      }

      res.status(201).json({ appointment: { ...txResult.appointment, emailStatus }, emailStatus });
    }),
  );

  const adminUpdateApptSchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    barberId: z.string().min(1),
    chairId: z.string().nullable().optional(),
    serviceId: z.string().min(1),
    clientId: z.string().optional(),
    clientFirstName: z.string().trim().min(1).max(80),
    clientLastName: z.string().trim().min(1).max(100),
    clientPhone: z.string().trim().min(4).max(40),
    clientEmail: z.string().trim().email().max(160),
    status: z.enum(['confirmed', 'pending', 'completed', 'cancelled', 'no_show']),
    notes: z.string().trim().max(500).default(''),
    sendEmail: z.boolean().default(true),
    cancellationReason: z.string().trim().max(300).optional().default(''),
  });

  app.put(
    '/api/admin/appointments/:id',
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = adminUpdateApptSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Revisa los datos actualizados de la cita.' });
        return;
      }
      const input = parsed.data;
      const startMinutes = parseTimeToMinutes(input.startTime);
      if (startMinutes < 0) {
        res.status(400).json({ error: 'Hora de inicio no válida.' });
        return;
      }

      const txResult = await mutateDb((state) => {
        const appt = state.appointments.find((a) => a.id === req.params.id);
        if (!appt) return { error: 'Cita no encontrada.', status: 404 as const };

        const service = state.services.find((s) => s.id === input.serviceId);
        const barber = state.barbers.find((b) => b.id === input.barberId);
        if (!barber) return { error: 'Peluquero no encontrado.', status: 404 as const };

        // Preserve original snapshot if same service, otherwise update snapshot to new service
        const serviceChanged = input.serviceId !== appt.serviceId;
        const durationMinutes = serviceChanged && service ? service.durationMinutes : appt.serviceSnapshot.durationMinutes;

        let assignedChair: Chair | undefined = state.chairs.find((c) => c.id === (input.chairId || appt.chairId));

        if (BLOCKING_STATUSES.has(input.status)) {
          const effectiveService: Service = service || {
            id: appt.serviceId,
            name: appt.serviceSnapshot.name,
            description: appt.serviceSnapshot.description,
            priceCents: appt.serviceSnapshot.priceCents,
            durationMinutes: appt.serviceSnapshot.durationMinutes,
            categoryId: '',
            barberIds: [],
            active: true,
            sortOrder: 0,
            images: [],
            createdAt: appt.createdAt,
            updatedAt: appt.updatedAt,
          };

          const check = validateSlotAvailability({
            date: input.date,
            startMinutes,
            durationMinutes,
            barber,
            service: effectiveService,
            studio: state.studio,
            chairs: state.chairs,
            holidays: state.holidays,
            appointments: state.appointments,
            excludeAppointmentId: appt.id,
            ignoreAdvanceWindow: true,
            requestedChairId: input.chairId || null,
          });
          if (!check.ok || !check.assignedChair) {
            return { error: check.reason || 'El nuevo intervalo horario no está disponible.', status: 409 as const };
          }
          assignedChair = check.assignedChair;
        }

        const prevStatus: AppointmentStatus = appt.status;
        const prevDate = appt.date;
        const prevTime = appt.startTime;
        const prevBarberId = appt.barberId;

        const actor = getActor(req);
        const endMinutes = startMinutes + durationMinutes;

        if (serviceChanged && service) {
          const cat = state.categories.find((c) => c.id === service.categoryId);
          const primaryImg = service.images.find((i) => i.isPrimary) || service.images[0];
          appt.serviceId = service.id;
          appt.serviceSnapshot = {
            name: service.name,
            description: service.description,
            priceCents: service.priceCents,
            durationMinutes: service.durationMinutes,
            imageUrl: primaryImg?.url || '',
            categoryName: cat?.name || '',
          };
        }

        if (input.clientId && state.clients.some((c) => c.id === input.clientId)) {
          appt.clientId = input.clientId;
        }
        appt.clientFirstName = input.clientFirstName;
        appt.clientLastName = input.clientLastName;
        appt.clientPhone = input.clientPhone;
        appt.clientEmail = input.clientEmail.toLowerCase();
        appt.barberId = barber.id;
        appt.barberName = barber.name;
        if (assignedChair) {
          appt.chairId = assignedChair.id;
          appt.chairName = assignedChair.name;
        }
        appt.date = input.date;
        appt.startTime = formatMinutesToTime(startMinutes);
        appt.endTime = formatMinutesToTime(endMinutes);
        appt.startMinutes = startMinutes;
        appt.endMinutes = endMinutes;
        appt.status = input.status;
        appt.notes = input.notes;
        if (!appt.manageToken) {
          appt.manageToken = crypto.randomBytes(24).toString('hex');
        }
        appt.updatedAt = new Date().toISOString();
        appt.updatedByName = actor.actorName;

        let event: 'updated' | 'cancelled' | 'reconfirmed' | 'completed' | 'barber_changed' | 'rescheduled' = 'updated';
        if (input.status === 'cancelled' && prevStatus !== 'cancelled') {
          event = 'cancelled';
        } else if (input.status === 'completed' && prevStatus !== 'completed') {
          event = 'completed';
        } else if (
          input.status === 'confirmed' &&
          (prevStatus === 'cancelled' || prevStatus === 'pending')
        ) {
          event = 'reconfirmed';
        } else if (prevBarberId !== barber.id) {
          event = 'barber_changed';
        } else if (prevDate !== appt.date || prevTime !== appt.startTime) {
          event = 'rescheduled';
        }

        const changes: string[] = [];
        if (prevStatus !== appt.status) changes.push(`estado ${prevStatus} → ${appt.status}`);
        if (prevDate !== appt.date || prevTime !== appt.startTime) changes.push(`horario ${prevDate} ${prevTime} → ${appt.date} ${appt.startTime}`);
        if (prevBarberId !== appt.barberId) changes.push(`peluquero → ${appt.barberName}`);
        if (serviceChanged) changes.push(`servicio → ${appt.serviceSnapshot.name}`);

        appendAudit(state, {
          ...actor,
          action:
            event === 'cancelled'
              ? 'APPOINTMENT_CANCELLED'
              : event === 'completed'
                ? 'APPOINTMENT_COMPLETED'
                : event === 'reconfirmed'
                  ? 'APPOINTMENT_RECONFIRMED'
                  : 'APPOINTMENT_UPDATED',
          entityType: 'appointment',
          entityId: appt.id,
          summary: `Cita ${appt.code} modificada${changes.length ? ` (${changes.join(', ')})` : ''}${event === 'cancelled' && input.cancellationReason ? ` · Motivo: ${input.cancellationReason}` : ''}.`,
        });

        return {
          appointment: { ...appt },
          event,
          studio: state.studio,
          smtp: { ...state.smtp },
          emailTemplates: state.emailTemplates.map((t) => ({ ...t })),
        };
      });

      if ('error' in txResult) {
        res.status(txResult.status ?? 400).json({ error: txResult.error });
        return;
      }

      const isStudioCancellation = txResult.event === 'cancelled';
      const isReconfirmation = txResult.event === 'reconfirmed';
      const isCompleted = txResult.event === 'completed';
      const shouldSendEmail =
        input.sendEmail || isStudioCancellation || isReconfirmation || isCompleted;
      let emailStatus = 'Envío omitido';
      if (shouldSendEmail) {
        emailStatus = await sendAppointmentNotifications({
          event: txResult.event,
          appointment: txResult.appointment,
          studio: txResult.studio,
          config: txResult.smtp,
          plainPassword: decryptSecret(txResult.smtp.passwordEncrypted),
          templates: txResult.emailTemplates,
          cancellationReason: isStudioCancellation ? input.cancellationReason : undefined,
          cancelledByStudio: isStudioCancellation,
        });
        await mutateDb((state) => {
          const stored = state.appointments.find((a) => a.id === txResult.appointment.id);
          if (stored) stored.emailStatus = emailStatus;
        });
      }

      res.json({ appointment: { ...txResult.appointment, emailStatus }, emailStatus });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: SMTP CONFIGURATION (SUPER ADMIN ONLY)
  // =========================================================================
  app.get(
    '/api/admin/smtp',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (_req, res) => {
      const smtp = await readDb((state) => toPublicSmtp(state.smtp));
      res.json({ smtp });
    }),
  );

  app.put(
    '/api/admin/smtp',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        enabled: z.boolean(),
        host: z.string().trim().max(255),
        port: z.number().int().min(1).max(65535),
        security: z.enum(['ssl', 'starttls', 'tls', 'none']),
        requireAuth: z.boolean(),
        username: z.string().trim().max(255),
        password: z.string().max(500).optional(), // write-only: leave blank to keep existing
        clearPassword: z.boolean().optional(),
        fromEmail: z.string().trim().max(255),
        fromName: z.string().trim().max(160),
        replyTo: z.string().trim().max(255),
        adminNotifyEmail: z.string().trim().max(255),
        errorNotifyEmail: z.string().trim().max(255),
        notifyOnCreate: z.boolean(),
        notifyOnUpdate: z.boolean(),
        notifyOnCancel: z.boolean(),
        notifyOnBarberChange: z.boolean(),
        notifyOnReschedule: z.boolean(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Revisa los parámetros de configuración SMTP.' });
        return;
      }

      const smtp = await mutateDb((state) => {
        const next = parsed.data;
        let passwordEncrypted = state.smtp.passwordEncrypted;
        if (next.clearPassword) {
          passwordEncrypted = '';
        } else if (typeof next.password === 'string' && next.password.length > 0) {
          passwordEncrypted = encryptSecret(next.password);
        }

        state.smtp = {
          enabled: next.enabled,
          host: next.host,
          port: next.port,
          security: next.security,
          requireAuth: next.requireAuth,
          username: next.username,
          passwordEncrypted,
          fromEmail: next.fromEmail,
          fromName: next.fromName,
          replyTo: next.replyTo,
          adminNotifyEmail: next.adminNotifyEmail,
          errorNotifyEmail: next.errorNotifyEmail,
          notifyOnCreate: next.notifyOnCreate,
          notifyOnUpdate: next.notifyOnUpdate,
          notifyOnCancel: next.notifyOnCancel,
          notifyOnBarberChange: next.notifyOnBarberChange,
          notifyOnReschedule: next.notifyOnReschedule,
          lastTestAt: state.smtp.lastTestAt,
          lastTestStatus: state.smtp.lastTestStatus,
          lastTestMessage: state.smtp.lastTestMessage,
          updatedAt: new Date().toISOString(),
        };

        appendAudit(state, {
          ...getActor(req),
          action: 'SMTP_UPDATED',
          entityType: 'smtp',
          entityId: 'smtp',
          summary: `Configuración SMTP actualizada (${next.host || 'sin host'}, puerto ${next.port}, ${next.security.toUpperCase()}).`,
        });

        return toPublicSmtp(state.smtp);
      });

      res.json({ smtp });
    }),
  );

  const smtpOverrideSchema = z
    .object({
      host: z.string().trim().max(255).optional(),
      port: z.number().int().min(1).max(65535).optional(),
      security: z.enum(['ssl', 'starttls', 'tls', 'none']).optional(),
      requireAuth: z.boolean().optional(),
      username: z.string().trim().max(255).optional(),
      password: z.string().max(500).optional(),
      fromEmail: z.string().trim().max(255).optional(),
      fromName: z.string().trim().max(160).optional(),
      replyTo: z.string().trim().max(255).optional(),
    })
    .optional();

  app.post(
    '/api/admin/smtp/verify',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({ override: smtpOverrideSchema });
      const parsed = schema.safeParse(req.body || {});
      const override = parsed.success ? parsed.data.override : undefined;

      const snapshot = await readDb((state) => ({
        smtp: { ...state.smtp },
      }));

      const effectiveConfig = {
        ...snapshot.smtp,
        host: override?.host ?? snapshot.smtp.host,
        port: override?.port ?? snapshot.smtp.port,
        security: override?.security ?? snapshot.smtp.security,
        requireAuth: override?.requireAuth ?? snapshot.smtp.requireAuth,
        username: override?.username ?? snapshot.smtp.username,
        fromEmail: override?.fromEmail ?? snapshot.smtp.fromEmail,
        fromName: override?.fromName ?? snapshot.smtp.fromName,
        replyTo: override?.replyTo ?? snapshot.smtp.replyTo,
      };
      const plainPassword =
        override?.password && override.password.length > 0
          ? override.password
          : decryptSecret(snapshot.smtp.passwordEncrypted);

      const result = await verifySmtpConnection({
        config: effectiveConfig,
        plainPassword,
      });

      await mutateDb((state) => {
        state.smtp.lastTestAt = new Date().toISOString();
        state.smtp.lastTestStatus = result.sent ? 'success' : 'error';
        state.smtp.lastTestMessage = result.message;
        appendAudit(state, {
          ...getActor(req),
          action: result.sent ? 'SMTP_VERIFY_OK' : 'SMTP_VERIFY_FAIL',
          entityType: 'smtp',
          entityId: 'smtp',
          summary: result.message,
        });
      });

      res.status(result.sent ? 200 : 400).json(result);
    }),
  );

  app.post(
    '/api/admin/smtp/test',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        toEmail: z.string().trim().email(),
        override: smtpOverrideSchema,
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Introduce un correo electrónico de destino válido.' });
        return;
      }

      const snapshot = await readDb((state) => ({
        smtp: { ...state.smtp },
        studio: { ...state.studio },
      }));

      const override = parsed.data.override;
      const effectiveConfig = {
        ...snapshot.smtp,
        host: override?.host ?? snapshot.smtp.host,
        port: override?.port ?? snapshot.smtp.port,
        security: override?.security ?? snapshot.smtp.security,
        requireAuth: override?.requireAuth ?? snapshot.smtp.requireAuth,
        username: override?.username ?? snapshot.smtp.username,
        fromEmail: override?.fromEmail ?? snapshot.smtp.fromEmail,
        fromName: override?.fromName ?? snapshot.smtp.fromName,
        replyTo: override?.replyTo ?? snapshot.smtp.replyTo,
      };
      const plainPassword =
        override?.password && override.password.length > 0
          ? override.password
          : decryptSecret(snapshot.smtp.passwordEncrypted);

      const result = await sendTestSmtpEmail({
        config: effectiveConfig,
        plainPassword,
        studio: snapshot.studio,
        toEmail: parsed.data.toEmail,
      });

      await mutateDb((state) => {
        state.smtp.lastTestAt = new Date().toISOString();
        state.smtp.lastTestStatus = result.sent ? 'success' : 'error';
        state.smtp.lastTestMessage = result.message;
        appendAudit(state, {
          ...getActor(req),
          action: result.sent ? 'SMTP_TEST_OK' : 'SMTP_TEST_FAIL',
          entityType: 'smtp',
          entityId: 'smtp',
          summary: result.message,
        });
      });

      res.status(result.sent ? 200 : 400).json(result);
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: EMAIL TEMPLATES
  // =========================================================================
  app.get(
    '/api/admin/email-templates',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (_req, res) => {
      const templates = await readDb((state) => state.emailTemplates);
      res.json({ templates });
    }),
  );

  app.put(
    '/api/admin/email-templates/:key',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const schema = z.object({
        subject: z.string().trim().min(1).max(200),
        heading: z.string().trim().min(1).max(200),
        bodyIntro: z.string().trim().min(1).max(1500),
        footerNote: z.string().trim().max(800),
        active: z.boolean(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Completa asunto, título y contenido de la plantilla.' });
        return;
      }
      const template = await mutateDb((state) => {
        const found = state.emailTemplates.find((t) => t.key === req.params.key);
        if (!found) return null;
        Object.assign(found, parsed.data, { updatedAt: new Date().toISOString() });
        appendAudit(state, {
          ...getActor(req),
          action: 'EMAIL_TEMPLATE_UPDATED',
          entityType: 'email_template',
          entityId: found.key,
          summary: `Plantilla de correo actualizada: ${found.name}.`,
        });
        return found;
      });
      if (!template) {
        res.status(404).json({ error: 'Plantilla no encontrada.' });
        return;
      }
      res.json({ template });
    }),
  );

  // =========================================================================
  // LIVE WALL TV BOARD (Token-protected, zero contact PII) & ADMIN SETTINGS
  // =========================================================================
  app.get(
    '/api/tv/board',
    asyncHandler(async (req, res) => {
      const providedToken = String(req.query.k || '').trim();
      const result = await readDb((state) => {
        const tv = state.tvSettings || createDefaultTvSettings();
        if (!tv.enabled || !verifyTvTokenSafe(providedToken, tv.token)) {
          return null;
        }

        const now = new Date();
        const todayStr = formatLocalDate(now);
        const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12, 0, 0);
        const tomorrowStr = formatLocalDate(tomorrowDate);
        const nowMinutes = now.getHours() * 60 + now.getMinutes();
        const minFreeGap = Math.max(15, state.studio.slotIntervalMinutes || 15);
        const chairById = new Map(state.chairs.map((c) => [c.id, c.name]));

        const studioHol = isStudioHoliday(todayStr, state.holidays);
        const activeBarbers = state.barbers
          .filter((b) => b.active)
          .sort((a, b) => a.sortOrder - b.sortOrder);

        let totalToday = 0;
        let completedToday = 0;
        let remainingToday = 0;
        let busyNow = 0;
        let freeGapsCount = 0;
        let nextFreeOverall: TvBoardResponse['summary']['nextFreeOverall'] = null;

        const barberColumns: TvBarberColumn[] = activeBarbers.map((barber) => {
          const chairName = (barber.chairId && chairById.get(barber.chairId)) || '';
          const todayAppts = state.appointments
            .filter(
              (a) =>
                a.date === todayStr &&
                a.barberId === barber.id &&
                a.status !== 'cancelled' &&
                a.status !== 'no_show',
            )
            .sort((a, b) => a.startMinutes - b.startMinutes);

          const completedCount = todayAppts.filter((a) => a.status === 'completed').length;
          const todayCount = todayAppts.length;
          totalToday += todayCount;
          completedToday += completedCount;

          if (studioHol) {
            return {
              id: barber.id,
              name: barber.name,
              specialty: barber.specialty,
              avatarUrl: barber.avatarUrl,
              chairName,
              workingToday: false,
              holidayLabel: studioHol.label,
              state: 'off',
              current: null,
              nextAppointment: null,
              nextFree: null,
              todayCount,
              completedCount,
              freeMinutesLeft: 0,
              items: [],
            };
          }

          const bHol = isBarberHoliday(todayStr, barber.id, state.holidays);
          if (bHol) {
            return {
              id: barber.id,
              name: barber.name,
              specialty: barber.specialty,
              avatarUrl: barber.avatarUrl,
              chairName,
              workingToday: false,
              holidayLabel: bHol.label,
              state: 'off',
              current: null,
              nextAppointment: null,
              nextFree: null,
              todayCount,
              completedCount,
              freeMinutesLeft: 0,
              items: [],
            };
          }

          const schedule = getBarberScheduleForDate(barber, todayStr, state.studio);
          const shifts = schedule && schedule.enabled ? getEffectiveShifts(schedule) : [];
          if (!schedule || !schedule.enabled || shifts.length === 0) {
            return {
              id: barber.id,
              name: barber.name,
              specialty: barber.specialty,
              avatarUrl: barber.avatarUrl,
              chairName,
              workingToday: false,
              state: 'off',
              current: null,
              nextAppointment: null,
              nextFree: null,
              todayCount,
              completedCount,
              freeMinutesLeft: 0,
              items: [],
            };
          }

          const parsedShifts = shifts
            .map((s) => ({
              start: parseTimeToMinutes(s.start),
              end: parseTimeToMinutes(s.end),
            }))
            .filter((s) => s.start >= 0 && s.end > s.start)
            .sort((a, b) => a.start - b.start);

          const openAppts = todayAppts.filter(
            (a) => (a.status === 'confirmed' || a.status === 'pending') && a.endMinutes > nowMinutes,
          );
          remainingToday += openAppts.length;

          const toItem = (a: Appointment, kind: 'current' | 'appointment'): TvTimelineItem => ({
            id: a.id,
            kind,
            startTime: a.startTime,
            endTime: a.endTime,
            startMinutes: a.startMinutes,
            endMinutes: a.endMinutes,
            durationMinutes: a.serviceSnapshot?.durationMinutes || Math.max(0, a.endMinutes - a.startMinutes),
            label: formatTvClientName(a.clientFirstName, a.clientLastName, tv.privacyMode),
            serviceName: a.serviceSnapshot?.name || '',
            status: a.status,
            chairName: (a.chairId && chairById.get(a.chairId)) || chairName,
          });

          const currentAppt =
            openAppts.find((a) => a.startMinutes <= nowMinutes && nowMinutes < a.endMinutes) || null;
          const current = currentAppt ? toItem(currentAppt, 'current') : null;
          if (current) busyNow += 1;

          const futureAppts = openAppts
            .filter((a) => a.id !== currentAppt?.id)
            .map((a) => toItem(a, 'appointment'));

          const timeline: TvTimelineItem[] = [...futureAppts];
          let freeMinutesLeft = 0;
          const freeItems: TvTimelineItem[] = [];

          if (tv.showFreeSlots) {
            const busyIntervals = todayAppts
              .filter((a) => a.status === 'confirmed' || a.status === 'pending' || a.status === 'completed')
              .map((a) => ({ start: a.startMinutes, end: a.endMinutes }))
              .sort((a, b) => a.start - b.start);

            for (const shift of parsedShifts) {
              const effStart = Math.max(shift.start, nowMinutes);
              if (effStart >= shift.end) continue;

              let cursor = effStart;
              for (const b of busyIntervals) {
                if (b.end <= cursor) continue;
                if (b.start >= shift.end) break;
                if (b.start > cursor) {
                  const dur = b.start - cursor;
                  if (dur >= minFreeGap) {
                    freeMinutesLeft += dur;
                    const item: TvTimelineItem = {
                      id: `free-${barber.id}-${cursor}`,
                      kind: 'free',
                      startTime: formatMinutesToTime(cursor),
                      endTime: formatMinutesToTime(b.start),
                      startMinutes: cursor,
                      endMinutes: b.start,
                      durationMinutes: dur,
                    };
                    freeItems.push(item);
                    timeline.push(item);
                  }
                }
                cursor = Math.max(cursor, b.end);
                if (cursor >= shift.end) break;
              }
              if (cursor < shift.end) {
                const dur = shift.end - cursor;
                if (dur >= minFreeGap) {
                  freeMinutesLeft += dur;
                  const item: TvTimelineItem = {
                    id: `free-${barber.id}-${cursor}`,
                    kind: 'free',
                    startTime: formatMinutesToTime(cursor),
                    endTime: formatMinutesToTime(shift.end),
                    startMinutes: cursor,
                    endMinutes: shift.end,
                    durationMinutes: dur,
                  };
                  freeItems.push(item);
                  timeline.push(item);
                }
              }
            }

            const autoBreaks = getAutoBreaks(shifts);
            for (const br of autoBreaks) {
              const bStart = parseTimeToMinutes(br.start);
              const bEnd = parseTimeToMinutes(br.end);
              if (bEnd > nowMinutes && bEnd > bStart) {
                timeline.push({
                  id: `brk-${barber.id}-${bStart}`,
                  kind: 'break',
                  startTime: br.start,
                  endTime: br.end,
                  startMinutes: bStart,
                  endMinutes: bEnd,
                  durationMinutes: bEnd - bStart,
                  label: 'Descanso',
                });
              }
            }
          }

          timeline.sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);
          freeItems.sort((a, b) => a.startMinutes - b.startMinutes);
          freeGapsCount += freeItems.length;

          const nextFree = freeItems[0] || null;
          if (
            nextFree &&
            (!nextFreeOverall || nextFree.startMinutes < parseTimeToMinutes(nextFreeOverall.time))
          ) {
            nextFreeOverall = {
              time: nextFree.startTime,
              endTime: nextFree.endTime,
              barberName: barber.name,
              durationMinutes: nextFree.durationMinutes,
            };
          }

          const inShiftNow = parsedShifts.some((s) => nowMinutes >= s.start && nowMinutes < s.end);
          const inBreakNow = getAutoBreaks(shifts).some((br) => {
            const bStart = parseTimeToMinutes(br.start);
            const bEnd = parseTimeToMinutes(br.end);
            return nowMinutes >= bStart && nowMinutes < bEnd;
          });
          const lastShiftEnd = parsedShifts[parsedShifts.length - 1]?.end ?? 0;

          let barberState: TvBarberColumn['state'] = 'off';
          if (current) barberState = 'busy';
          else if (inShiftNow) barberState = 'free';
          else if (inBreakNow) barberState = 'break';
          else if (nowMinutes < lastShiftEnd) barberState = 'off';

          return {
            id: barber.id,
            name: barber.name,
            specialty: barber.specialty,
            avatarUrl: barber.avatarUrl,
            chairName,
            workingToday: true,
            state: barberState,
            current,
            nextAppointment: futureAppts[0] || null,
            nextFree,
            todayCount,
            completedCount,
            freeMinutesLeft,
            items: timeline,
          };
        });

        const anyWorking = barberColumns.some((b) => b.workingToday);
        const barberNameMap = new Map(state.barbers.map((b) => [b.id, b.name]));
        const tomorrowPreview = tv.showUpcomingTomorrow
          ? state.appointments
              .filter(
                (a) =>
                  a.date === tomorrowStr &&
                  (a.status === 'confirmed' || a.status === 'pending'),
              )
              .sort((a, b) => a.startMinutes - b.startMinutes)
              .slice(0, 6)
              .map((a) => ({
                startTime: a.startTime,
                endTime: a.endTime,
                clientLabel: formatTvClientName(a.clientFirstName, a.clientLastName, tv.privacyMode),
                serviceName: a.serviceSnapshot?.name || '',
                barberName: barberNameMap.get(a.barberId) || a.barberName,
              }))
          : [];

        const payload: TvBoardResponse = {
          studio: {
            name: state.studio.name,
            logoUrl: state.studio.logoUrl,
            website: state.studio.website || 'https://blackboxstudio.es',
          },
          serverTimeIso: now.toISOString(),
          date: todayStr,
          nowMinutes,
          closedToday: Boolean(studioHol) || !anyWorking,
          closedReason: studioHol?.label || (!anyWorking ? 'Día cerrado' : undefined),
          refreshSeconds: tv.refreshSeconds || 20,
          summary: {
            totalToday,
            completedToday,
            remainingToday,
            busyNow,
            freeGapsCount,
            nextFreeOverall,
          },
          barbers: barberColumns,
          tomorrowPreview,
        };
        return payload;
      });

      if (!result) {
        res.status(403).json({
          error: 'Enlace de pantalla TV no válido o desactivado.',
        });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json(result);
    }),
  );

  app.get(
    '/api/admin/tv-settings',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const settings = await mutateDb((state) => {
        if (!state.tvSettings || !state.tvSettings.token) {
          state.tvSettings = createDefaultTvSettings();
        }
        return state.tvSettings;
      });
      res.json({ settings });
    }),
  );

  app.put(
    '/api/admin/tv-settings',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = tvSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Ajustes de TV no válidos.' });
        return;
      }
      const settings = await mutateDb((state) => {
        const current = state.tvSettings?.token ? state.tvSettings : createDefaultTvSettings();
        const next: TvSettings = {
          ...current,
          ...parsed.data,
          token: current.token,
          updatedAt: new Date().toISOString(),
        };
        state.tvSettings = next;
        appendAudit(state, {
          ...getActor(req),
          action: 'TV_SETTINGS_UPDATED',
          entityType: 'tv_settings',
          entityId: 'tv_settings',
          summary: `Configuración de pantalla TV actualizada (${next.enabled ? 'activa' : 'pausada'}, privacidad: ${next.privacyMode}).`,
        });
        return next;
      });
      res.json({ settings });
    }),
  );

  app.post(
    '/api/admin/tv-settings/regenerate',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const settings = await mutateDb((state) => {
        const current = state.tvSettings?.token ? state.tvSettings : createDefaultTvSettings();
        const next: TvSettings = {
          ...current,
          token: generateTvToken(),
          updatedAt: new Date().toISOString(),
        };
        state.tvSettings = next;
        appendAudit(state, {
          ...getActor(req),
          action: 'TV_TOKEN_REGENERATED',
          entityType: 'tv_settings',
          entityId: 'tv_settings',
          summary: 'Enlace secreto de la pantalla TV regenerado.',
        });
        return next;
      });
      res.json({ settings });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: THERMAL RECEIPTS & FISCAL SETTINGS
  // =========================================================================
  app.get(
    '/api/admin/receipt-settings',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const settings = await readDb(
        (state) => state.receiptSettings || createDefaultReceiptSettings(state.studio),
      );
      res.json({ settings });
    }),
  );

  app.put(
    '/api/admin/receipt-settings',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = receiptSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        const msg = parsed.error.issues[0]?.message || 'Datos fiscales del tiquet no válidos.';
        res.status(400).json({ error: msg });
        return;
      }
      const settings = await mutateDb((state) => {
        const next: ReceiptSettings = {
          ...parsed.data,
          reviewQrUrl: sanitizeExternalUrl(parsed.data.reviewQrUrl),
          ticketPrefix: parsed.data.ticketPrefix.toUpperCase(),
          updatedAt: new Date().toISOString(),
        };
        state.receiptSettings = next;
        appendAudit(state, {
          ...getActor(req),
          action: 'RECEIPT_SETTINGS_UPDATED',
          entityType: 'receipt_settings',
          entityId: 'receipt_settings',
          summary: `Datos fiscales e impresora de tiquets actualizados (${next.legalName}${next.cif ? ` · CIF ${next.cif}` : ''}, ${next.paperWidth}).`,
        });
        return next;
      });
      res.json({ settings });
    }),
  );

  app.get(
    '/api/admin/receipts',
    requireAuth,
    asyncHandler(async (req, res) => {
      const appointmentId = String(req.query.appointmentId || '').trim();
      const receipts = await readDb((state) => {
        const list = Array.isArray(state.receipts) ? state.receipts : [];
        const filtered = appointmentId ? list.filter((r) => r.appointmentId === appointmentId) : list;
        return [...filtered].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
      });
      res.json({ receipts });
    }),
  );

  app.post(
    '/api/admin/receipts',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = receiptCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        const msg = parsed.error.issues[0]?.message || 'Revisa los conceptos y el método de pago.';
        res.status(400).json({ error: msg });
        return;
      }
      const actor = getActor(req);
      const tx = await mutateDb((state) => {
        const appt = state.appointments.find((a) => a.id === parsed.data.appointmentId);
        if (!appt) return { error: 'Cita no encontrada.', status: 404 as const };
        if (!state.receiptSettings) {
          state.receiptSettings = createDefaultReceiptSettings(state.studio);
        }
        if (!Array.isArray(state.receipts)) state.receipts = [];
        if (typeof state.receiptSeq !== 'number') state.receiptSeq = 0;

        state.receiptSeq += 1;
        const year = new Date().getFullYear();
        const prefix = (state.receiptSettings.ticketPrefix || 'T').toUpperCase();
        const ticketNumber = `${prefix}-${year}-${String(state.receiptSeq).padStart(4, '0')}`;

        const items: ReceiptExtraItem[] = parsed.data.items.map((item, idx) => ({
          id: item.id || `itm-${Date.now()}-${idx}`,
          label: item.label,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
        }));
        const totals = computeReceiptTotals(
          items,
          state.receiptSettings.vatRate,
          state.receiptSettings.vatIncluded,
        );

        const receipt: Receipt = {
          id: `rcp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          ticketNumber,
          appointmentId: appt.id,
          appointmentCode: appt.code,
          issuedAt: new Date().toISOString(),
          barberName: appt.barberName,
          clientName: `${appt.clientFirstName} ${appt.clientLastName}`.trim(),
          paymentMethod: parsed.data.paymentMethod,
          items,
          ...totals,
          vatRate: state.receiptSettings.vatRate,
          notes: parsed.data.notes || undefined,
          issuedByName: actor.actorName,
          issuerSnapshot: { ...state.receiptSettings },
        };
        state.receipts.unshift(receipt);
        appendAudit(state, {
          ...actor,
          action: 'RECEIPT_ISSUED',
          entityType: 'receipt',
          entityId: receipt.id,
          summary: `Tiquet ${receipt.ticketNumber} emitido (${(receipt.totalCents / 100).toFixed(2)} € · ${receipt.paymentMethod}) para ${receipt.clientName}.`,
        });
        return { receipt };
      });
      if ('error' in tx) {
        res.status(tx.status ?? 400).json({ error: tx.error });
        return;
      }
      res.status(201).json({ receipt: tx.receipt });
    }),
  );

  app.put(
    '/api/admin/receipts/:id',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = receiptRectifySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de rectificación no válidos.' });
        return;
      }
      const actor = getActor(req);
      const updated = await mutateDb((state) => {
        if (!Array.isArray(state.receipts)) state.receipts = [];
        const existing = state.receipts.find((r) => r.id === req.params.id);
        if (!existing) return null;
        const items: ReceiptExtraItem[] = parsed.data.items.map((item, idx) => ({
          id: item.id || `itm-${Date.now()}-${idx}`,
          label: item.label,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
        }));
        const totals = computeReceiptTotals(
          items,
          existing.issuerSnapshot.vatRate,
          existing.issuerSnapshot.vatIncluded,
        );
        existing.paymentMethod = parsed.data.paymentMethod;
        existing.items = items;
        existing.subtotalCents = totals.subtotalCents;
        existing.vatCents = totals.vatCents;
        existing.totalCents = totals.totalCents;
        existing.notes = parsed.data.notes || undefined;
        existing.rectifiedAt = new Date().toISOString();
        existing.rectifiedByName = actor.actorName;
        appendAudit(state, {
          ...actor,
          action: 'RECEIPT_RECTIFIED',
          entityType: 'receipt',
          entityId: existing.id,
          summary: `Tiquet ${existing.ticketNumber} rectificado (${(existing.totalCents / 100).toFixed(2)} € · ${existing.paymentMethod}).`,
        });
        return existing;
      });
      if (!updated) {
        res.status(404).json({ error: 'Tiquet no encontrado.' });
        return;
      }
      res.json({ receipt: updated });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: REVIEWS MODERATION & MANAGEMENT
  // =========================================================================
  app.get(
    '/api/admin/reviews',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (_req, res) => {
      const reviews = await readDb((state) => sortReviewsNewestFirst(state.reviews || []));
      res.json({ reviews });
    }),
  );

  app.post(
    '/api/admin/reviews',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = adminReviewCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de reseña no válidos.' });
        return;
      }
      const nowIso = new Date().toISOString();
      const review: Review = {
        id: `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        authorName: parsed.data.authorName,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        date: parsed.data.date || formatLocalDate(new Date()),
        source: parsed.data.source,
        status: parsed.data.status,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await mutateDb((state) => {
        if (!Array.isArray(state.reviews)) state.reviews = [];
        state.reviews.unshift(review);
        appendAudit(state, {
          ...getActor(req),
          action: 'REVIEW_CREATED',
          entityType: 'review',
          entityId: review.id,
          summary: `Reseña añadida (${review.rating}★, ${review.source}) de ${review.authorName}.`,
        });
      });
      res.status(201).json({ review });
    }),
  );

  app.put(
    '/api/admin/reviews/:id',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const parsed = adminReviewUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Datos de actualización no válidos.' });
        return;
      }
      const id = req.params.id;
      const updated = await mutateDb((state) => {
        if (!Array.isArray(state.reviews)) state.reviews = [];
        const existing = state.reviews.find((r) => r.id === id);
        if (!existing) return null;
        if (parsed.data.authorName !== undefined) existing.authorName = parsed.data.authorName;
        if (parsed.data.rating !== undefined) existing.rating = parsed.data.rating;
        if (parsed.data.comment !== undefined) existing.comment = parsed.data.comment;
        if (parsed.data.date !== undefined) existing.date = parsed.data.date;
        if (parsed.data.source !== undefined) existing.source = parsed.data.source;
        if (parsed.data.status !== undefined) existing.status = parsed.data.status;
        existing.updatedAt = new Date().toISOString();
        appendAudit(state, {
          ...getActor(req),
          action: 'REVIEW_UPDATED',
          entityType: 'review',
          entityId: existing.id,
          summary: `Reseña actualizada (${existing.status}) de ${existing.authorName}.`,
        });
        return existing;
      });
      if (!updated) {
        res.status(404).json({ error: 'Reseña no encontrada.' });
        return;
      }
      res.json({ review: updated });
    }),
  );

  app.delete(
    '/api/admin/reviews/:id',
    requireAuth,
    requireRole(['super_admin', 'manager']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const id = req.params.id;
      const removed = await mutateDb((state) => {
        if (!Array.isArray(state.reviews)) state.reviews = [];
        const idx = state.reviews.findIndex((r) => r.id === id);
        if (idx === -1) return null;
        const [deleted] = state.reviews.splice(idx, 1);
        appendAudit(state, {
          ...getActor(req),
          action: 'REVIEW_DELETED',
          entityType: 'review',
          entityId: deleted.id,
          summary: `Reseña eliminada de ${deleted.authorName}.`,
        });
        return deleted;
      });
      if (!removed) {
        res.status(404).json({ error: 'Reseña no encontrada.' });
        return;
      }
      res.json({ ok: true });
    }),
  );

  // =========================================================================
  // PROTECTED ADMIN: AUDIT LOG & LOCAL BACKUPS
  // =========================================================================
  app.get(
    '/api/admin/audit',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (_req, res) => {
      const logs = await readDb((state) => state.auditLog);
      res.json({ logs });
    }),
  );

  app.get(
    '/api/admin/backups',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (_req, res) => {
      res.json({ backups: listLocalBackups() });
    }),
  );

  app.post(
    '/api/admin/backups',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const backup = await createLocalBackup();
      await mutateDb((state) => {
        appendAudit(state, {
          ...getActor(req),
          action: 'BACKUP_CREATED',
          entityType: 'backup',
          entityId: backup.filename,
          summary: `Copia de seguridad local generada: ${backup.filename}.`,
        });
      });
      res.status(201).json({ backup, backups: listLocalBackups() });
    }),
  );

  app.get(
    '/api/admin/backups/:filename/download',
    requireAuth,
    requireRole(['super_admin']),
    (req, res) => {
      const safePath = resolveSafeBackupPath(req.params.filename);
      if (!safePath || !fs.existsSync(safePath)) {
        res.status(404).json({ error: 'Copia de seguridad no encontrada.' });
        return;
      }
      res.download(safePath, path.basename(safePath));
    },
  );

  app.post(
    '/api/admin/backups/:filename/restore',
    requireAuth,
    requireRole(['super_admin']),
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      await restoreLocalBackup(req.params.filename);
      await mutateDb((state) => {
        appendAudit(state, {
          ...getActor(req),
          action: 'BACKUP_RESTORED',
          entityType: 'backup',
          entityId: req.params.filename,
          summary: `Copia de seguridad restaurada: ${req.params.filename}.`,
        });
      });
      res.json({ ok: true });
    }),
  );

  // Error handler for API routes
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: 'Se produjo un error interno en el servidor.' });
  });

  // =========================================================================
  // SEO: DYNAMIC ROBOTS.TXT, SITEMAP.XML & PRIVATE ROUTE NOINDEX HEADERS
  // =========================================================================
  app.use(['/tv', '/api/tv'], (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  app.get(
    '/robots.txt',
    asyncHandler(async (_req, res) => {
      const studio = await readDb((state) => state.studio);
      const base =
        studio.website && /^https?:\/\//i.test(studio.website)
          ? studio.website.replace(/\/+$/, '')
          : resolvePublicBaseUrl(studio).replace(/\/+$/, '') || 'https://blackboxstudio.es';
      const body = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /tv',
        '',
        `Sitemap: ${base}/sitemap.xml`,
        '',
      ].join('\n');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(body);
    }),
  );

  app.get(
    '/sitemap.xml',
    asyncHandler(async (_req, res) => {
      const studio = await readDb((state) => state.studio);
      const base = (
        studio.website && /^https?:\/\//i.test(studio.website)
          ? studio.website.replace(/\/+$/, '')
          : resolvePublicBaseUrl(studio).replace(/\/+$/, '') || 'https://blackboxstudio.es'
      ).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const lastmod = formatLocalDate(new Date());
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${base}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(xml);
    }),
  );

  // =========================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC DIST
  // =========================================================================
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 injects transport.connect(...) in /@vite/client even when hmr/ws are false
    // in Express middlewareMode, which causes a spurious WebSocket error on port 24678.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* WebSocket HMR disabled in middlewareMode */ transport.send = async () => {}; transport.invoke = async () => undefined;',
        );
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BlackBox Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
