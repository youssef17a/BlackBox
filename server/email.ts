import nodemailer, { type Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport/index.js';
import type {
  Appointment,
  EmailTemplate,
  EmailTemplateKey,
  SmtpSecurity,
  StudioSettings,
} from '../src/types.ts';

export interface StoredSmtpConfig {
  enabled: boolean;
  host: string;
  port: number;
  security: SmtpSecurity;
  requireAuth: boolean;
  username: string;
  passwordEncrypted: string;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  adminNotifyEmail: string;
  errorNotifyEmail: string;
  notifyOnCreate: boolean;
  notifyOnUpdate: boolean;
  notifyOnCancel: boolean;
  notifyOnBarberChange: boolean;
  notifyOnReschedule: boolean;
  lastTestAt: string | null;
  lastTestStatus: 'success' | 'error' | null;
  lastTestMessage: string | null;
  updatedAt: string;
}

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(cents: number, symbol: string): string {
  return `${(cents / 100).toFixed(2).replace('.', ',')} ${symbol}`;
}

export function buildTransporter(
  config: StoredSmtpConfig,
  plainPassword: string,
): Transporter<SMTPTransport.SentMessageInfo> {
  const port = Number(config.port) || (config.security === 'ssl' ? 465 : 587);
  const options: SMTPTransport.Options = {
    host: config.host.trim(),
    port,
    secure: config.security === 'ssl',
    requireTLS: config.security === 'starttls' || config.security === 'tls',
    ignoreTLS: config.security === 'none',
    connectionTimeout: 12000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  };

  if (config.requireAuth && config.username.trim()) {
    options.auth = {
      user: config.username.trim(),
      pass: plainPassword,
    };
  }

  return nodemailer.createTransport(options);
}

function interpolateText(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => vars[key] ?? '');
}

export function resolvePublicBaseUrl(studio: StudioSettings): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const siteUrl = (studio.website || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(siteUrl)) {
    return siteUrl;
  }
  if (/^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  return 'https://blackboxstudio.es';
}

function resolvePublicImageUrl(imageUrl: string): string {
  if (!imageUrl) return '';
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  const baseUrl = (process.env.APP_URL || '').replace(/\/+$/, '');
  if (!baseUrl) return '';
  return `${baseUrl}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
}

function renderBlackBoxEmailShell(params: {
  studio: StudioSettings;
  heading: string;
  eyebrow: string;
  introHtml: string;
  rows: Array<{ label: string; value: string }>;
  imageUrl?: string;
  imageAlt?: string;
  cta?: { label: string; url: string; caption?: string };
  footerNote: string;
  accentLabel?: string;
}): string {
  const { studio, heading, eyebrow, introHtml, rows, imageUrl, imageAlt, cta, footerNote, accentLabel } = params;
  const resolvedImage = imageUrl ? resolvePublicImageUrl(imageUrl) : '';

  const rowsHtml = rows
    .map(
      (r) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #272730;color:#9A98A3;font-size:13px;width:40%;vertical-align:top;">${escapeHtml(r.label)}</td>
        <td style="padding:10px 0;border-bottom:1px solid #272730;color:#F4F3EF;font-size:13px;font-weight:600;text-align:right;vertical-align:top;">${escapeHtml(r.value)}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background-color:#0B0B0D;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#F4F3EF;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background-color:#151519;border:1px solid #272730;">
      <tr>
        <td style="padding:28px 32px;border-bottom:1px solid #272730;">
          <div style="font-size:20px;font-weight:700;letter-spacing:0.02em;color:#F4F3EF;">${escapeHtml(studio.name)}</div>
          <div style="margin-top:6px;font-size:12px;color:#C8A97E;letter-spacing:0.08em;text-transform:uppercase;">${escapeHtml(eyebrow)}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px;">
          ${accentLabel ? `<div style="margin-bottom:10px;font-size:12px;font-weight:600;color:#C8A97E;">${escapeHtml(accentLabel)}</div>` : ''}
          <h1 style="margin:0 0 12px 0;font-size:24px;line-height:1.25;font-weight:600;color:#F4F3EF;">${escapeHtml(heading)}</h1>
          <p style="margin:0 0 22px 0;font-size:14px;line-height:1.65;color:#C5C3CC;">${introHtml}</p>
          ${
            resolvedImage
              ? `<div style="margin:0 0 22px 0;border:1px solid #272730;overflow:hidden;">
                   <img src="${escapeHtml(resolvedImage)}" alt="${escapeHtml(imageAlt || studio.name)}" style="display:block;width:100%;max-height:240px;object-fit:cover;" />
                 </div>`
              : ''
          }
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid #272730;">
            ${rowsHtml}
          </table>
          ${
            cta
              ? `<div style="margin-top:26px;text-align:center;">
                   <a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:13px 26px;background-color:#C8A97E;color:#0E0E10;font-size:13px;font-weight:700;text-decoration:none;letter-spacing:0.02em;">${escapeHtml(cta.label)}</a>
                   ${
                     cta.caption
                       ? `<p style="margin:12px 0 0 0;font-size:11px;line-height:1.5;color:#9A98A3;word-break:break-all;">${escapeHtml(cta.caption)}<br/><a href="${escapeHtml(cta.url)}" style="color:#C8A97E;text-decoration:underline;">${escapeHtml(cta.url)}</a></p>`
                       : ''
                   }
                 </div>`
              : ''
          }
        </td>
      </tr>
      <tr>
        <td style="padding:20px 32px;background-color:#111115;border-top:1px solid #272730;font-size:12px;line-height:1.6;color:#9A98A3;">
          <p style="margin:0 0 8px 0;">${escapeHtml(footerNote)}</p>
          <p style="margin:0;color:#C5C3CC;">
            ${escapeHtml(studio.name)} · ${escapeHtml(studio.address)}${studio.city ? `, ${escapeHtml(studio.city)}` : ''}<br/>
            Tel: ${escapeHtml(studio.phone)} · Email: ${escapeHtml(studio.email)}
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export interface EmailSendResult {
  sent: boolean;
  message: string;
  skipped?: boolean;
}

export function buildAppointmentTemplateVars(
  appointment: Appointment,
  studio: StudioSettings,
  manageUrl = '',
): Record<string, string> {
  return {
    cliente: `${appointment.clientFirstName} ${appointment.clientLastName}`.trim(),
    nombre: appointment.clientFirstName,
    telefono: appointment.clientPhone,
    email: appointment.clientEmail,
    estudio: studio.name,
    servicio: appointment.serviceSnapshot.name,
    peluquero: appointment.barberName,
    silla: appointment.chairName,
    fecha: appointment.date,
    hora: appointment.startTime,
    duracion: `${appointment.serviceSnapshot.durationMinutes} min`,
    precio: formatPrice(appointment.serviceSnapshot.priceCents, studio.currencySymbol),
    codigo: appointment.code,
    enlace_gestion: manageUrl,
  };
}

export async function verifySmtpConnection(params: {
  config: StoredSmtpConfig;
  plainPassword: string;
}): Promise<EmailSendResult> {
  const { config, plainPassword } = params;
  if (!config.host.trim()) {
    return { sent: false, message: 'Debes indicar el servidor SMTP (Host) antes de probar la conexión.' };
  }
  const started = Date.now();
  try {
    const transporter = buildTransporter(config, plainPassword);
    await transporter.verify();
    const ms = Date.now() - started;
    return {
      sent: true,
      message: `Conexión SMTP correcta con ${config.host}:${config.port} (${config.security.toUpperCase()}) en ${ms} ms.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error desconocido al conectar con el servidor SMTP.';
    return {
      sent: false,
      message: `Error de conexión SMTP (${config.host}:${config.port}): ${msg}`,
    };
  }
}

export async function sendTestSmtpEmail(params: {
  config: StoredSmtpConfig;
  plainPassword: string;
  studio: StudioSettings;
  toEmail: string;
}): Promise<EmailSendResult> {
  const { config, plainPassword, studio, toEmail } = params;
  if (!config.host.trim()) {
    return { sent: false, message: 'Debes indicar el servidor SMTP (Host) antes de realizar la prueba.' };
  }
  if (!config.fromEmail.trim()) {
    return { sent: false, message: 'Debes indicar la dirección de correo remitente.' };
  }
  if (!toEmail.trim()) {
    return { sent: false, message: 'Indica una dirección de correo de destino para la prueba.' };
  }

  try {
    const transporter = buildTransporter(config, plainPassword);
    await transporter.verify();

    const html = renderBlackBoxEmailShell({
      studio,
      eyebrow: 'Prueba de conexión SMTP',
      heading: 'Configuración de correo operativa',
      introHtml: `Este es un mensaje de prueba enviado desde el panel Super Admin de <strong>${escapeHtml(studio.name)}</strong> para confirmar que la conexión SMTP funciona correctamente.`,
      rows: [
        { label: 'Servidor SMTP', value: `${config.host}:${config.port}` },
        { label: 'Tipo de conexión', value: config.security.toUpperCase() },
        { label: 'Autenticación', value: config.requireAuth ? 'Activada' : 'Desactivada' },
        { label: 'Remitente', value: `${config.fromName} <${config.fromEmail}>` },
        { label: 'Fecha de prueba', value: new Date().toLocaleString('es-ES') },
      ],
      footerNote: 'Si has recibido este correo, las notificaciones automáticas de reservas están listas para funcionar.',
    });

    await transporter.sendMail({
      from: config.fromName ? `"${config.fromName.replace(/"/g, '')}" <${config.fromEmail}>` : config.fromEmail,
      to: toEmail.trim(),
      replyTo: config.replyTo?.trim() || undefined,
      subject: `[Prueba SMTP] ${studio.name} — Conexión verificada`,
      html,
    });

    return {
      sent: true,
      message: `Conexión SMTP verificada y correo de prueba enviado a ${toEmail.trim()}.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error desconocido al conectar con el servidor SMTP.';
    return { sent: false, message: `No se pudo completar la prueba SMTP: ${msg}` };
  }
}

export async function sendAppointmentNotifications(params: {
  event: 'created' | 'updated' | 'cancelled' | 'reconfirmed' | 'completed' | 'barber_changed' | 'rescheduled';
  appointment: Appointment;
  studio: StudioSettings;
  config: StoredSmtpConfig;
  plainPassword: string;
  templates: EmailTemplate[];
  cancellationReason?: string;
  cancelledByStudio?: boolean;
}): Promise<string> {
  const {
    event,
    appointment,
    studio,
    config,
    plainPassword,
    templates,
    cancellationReason,
    cancelledByStudio,
  } = params;

  if (!config.enabled) return 'Notificaciones SMTP desactivadas';
  if (!config.host.trim() || !config.fromEmail.trim()) return 'SMTP incompleto (sin host o remitente)';

  if (event === 'created' && !config.notifyOnCreate) return 'Aviso de nueva cita desactivado';
  if (event === 'reconfirmed' && !config.notifyOnCreate) return 'Aviso de confirmación desactivado';
  if (event === 'updated' && !config.notifyOnUpdate) return 'Aviso de modificación desactivado';
  if (event === 'cancelled' && !config.notifyOnCancel) return 'Aviso de cancelación desactivado';
  if (event === 'barber_changed' && !config.notifyOnBarberChange) return 'Aviso de cambio de peluquero desactivado';
  if (event === 'rescheduled' && !config.notifyOnReschedule) return 'Aviso de cambio de fecha/hora desactivado';

  const baseUrl = resolvePublicBaseUrl(studio);
  const manageUrl = appointment.manageToken ? `${baseUrl}/#cita/${appointment.manageToken}` : '';
  const vars = buildAppointmentTemplateVars(appointment, studio, manageUrl);
  const priceText = vars.precio;
  const trimmedReason = (cancellationReason || '').trim();
  const fromAddress = config.fromName
    ? `"${config.fromName.replace(/"/g, '')}" <${config.fromEmail}>`
    : config.fromEmail;

  const clientTemplateKey: EmailTemplateKey =
    event === 'created' || event === 'reconfirmed'
      ? 'client_confirmed'
      : event === 'cancelled'
        ? 'appointment_cancelled'
        : 'appointment_updated';

  const clientTemplate = templates.find((t) => t.key === clientTemplateKey && t.active);
  const adminTemplate = templates.find((t) => t.key === 'admin_new' && t.active);

  const clientLabelMap: Record<typeof event, string> = {
    created: 'Reserva confirmada',
    reconfirmed: 'Reserva confirmada',
    completed: 'Gracias por tu visita',
    updated: 'Cita modificada',
    cancelled: 'Cita cancelada',
    barber_changed: 'Cambio de peluquero',
    rescheduled: 'Cambio de fecha u hora',
  };

  try {
    const transporter = buildTransporter(config, plainPassword);
    const sends: Promise<unknown>[] = [];

    const shouldSendClientEmail =
      Boolean(appointment.clientEmail) &&
      (Boolean(clientTemplate) ||
        event === 'cancelled' ||
        event === 'reconfirmed' ||
        event === 'completed');

    if (shouldSendClientEmail) {
      const isStudioCancel = event === 'cancelled' && Boolean(cancelledByStudio);
      const isReconfirmed = event === 'reconfirmed';
      const isCompleted = event === 'completed';
      const rawMapsUrl = (studio.mapsUrl || '').trim();
      const mapsReviewUrl = /^https?:\/\//i.test(rawMapsUrl)
        ? rawMapsUrl
        : 'https://maps.app.goo.gl/ojsTi8Khqo4fHnWv9';

      const heading = isStudioCancel
        ? 'Tu cita ha sido cancelada por la peluquería'
        : isReconfirmed
          ? 'Tu cita ha sido confirmada de nuevo'
          : isCompleted
            ? `¡Gracias por visitarnos, ${vars.nombre}!`
            : clientTemplate
              ? interpolateText(clientTemplate.heading, vars)
              : 'Tu cita ha sido cancelada';
      const intro = isStudioCancel
        ? escapeHtml(
            `Hola ${vars.nombre}, lamentamos informarte de que el equipo de ${studio.name} ha tenido que cancelar tu cita ${appointment.code} para ${vars.servicio} prevista el ${vars.fecha} a las ${appointment.startTime}. Disculpa las molestias.`,
          )
        : isReconfirmed
          ? escapeHtml(
              `Hola ${vars.nombre}, te confirmamos que tu cita ${appointment.code} para ${vars.servicio} con ${vars.peluquero} el ${vars.fecha} a las ${appointment.startTime} vuelve a estar confirmada en ${studio.name}. ¡Te esperamos!`,
            )
          : isCompleted
            ? escapeHtml(
                `Hola ${vars.nombre}, esperamos que hayas salido encantado con tu ${vars.servicio.toLowerCase()} con ${vars.peluquero}. Si te ha gustado el resultado y el trato, te agradeceríamos muchísimo que nos dejaras una reseña positiva en Google Maps — solo te llevará unos segundos y nos ayuda enormemente a seguir creciendo.`,
              )
            : clientTemplate
              ? escapeHtml(interpolateText(clientTemplate.bodyIntro, vars))
              : escapeHtml(
                  `Hola ${vars.nombre}, confirmamos que tu cita ${appointment.code} para ${vars.servicio} ha sido cancelada y el horario ha quedado liberado.`,
                );
      const subject = isStudioCancel
        ? `Cita cancelada por ${studio.name} — ${appointment.code}`
        : isReconfirmed
          ? `Tu cita vuelve a estar confirmada — ${appointment.code}`
          : isCompleted
            ? `¡Gracias por venir a ${studio.name}! ¿Nos dejas tu reseña?`
            : clientTemplate
              ? interpolateText(clientTemplate.subject, vars)
              : `Cita cancelada ${appointment.code} — ${studio.name}`;
      const footerNote = isStudioCancel
        ? `Puedes elegir un nuevo horario cuando te venga bien desde ${baseUrl}${studio.phone ? ` o llamarnos al ${studio.phone}` : ''}.`
        : isReconfirmed
          ? `Si necesitas cambiar la hora o cancelar de nuevo, puedes hacerlo desde el botón de arriba${studio.phone ? ` o llamando al ${studio.phone}` : ''}.`
          : isCompleted
            ? `Muchas gracias por tu confianza. Cuando quieras volver a reservar, te esperamos en ${baseUrl}.`
            : clientTemplate
              ? interpolateText(clientTemplate.footerNote, vars)
              : 'Cuando quieras volver a visitarnos, puedes reservar de nuevo desde nuestra página web.';

      const clientCta = isCompleted
        ? {
            label: 'Dejar reseña en Google Maps',
            url: mapsReviewUrl,
            caption: 'Tu opinión nos ayuda mucho. Si el botón no abre, usa este enlace:',
          }
        : event === 'cancelled'
          ? {
              label: 'Reservar una nueva cita',
              url: `${baseUrl}/`,
            }
          : manageUrl
            ? {
                label: 'Gestionar, modificar o cancelar cita',
                url: manageUrl,
                caption: 'Si el botón no funciona, copia o abre este enlace seguro:',
              }
            : undefined;

      const rows = [
        { label: 'Cliente', value: vars.cliente },
        { label: 'Servicio', value: vars.servicio },
        { label: 'Peluquero', value: vars.peluquero },
        { label: 'Fecha', value: vars.fecha },
        { label: 'Hora', value: `${appointment.startTime} – ${appointment.endTime}` },
        { label: 'Duración', value: vars.duracion },
        { label: 'Precio', value: priceText },
        ...(event === 'cancelled' && trimmedReason
          ? [{ label: 'Motivo', value: trimmedReason }]
          : []),
        { label: 'Identificador', value: appointment.code },
      ];

      const clientHtml = renderBlackBoxEmailShell({
        studio,
        eyebrow: isStudioCancel
          ? 'Cancelación por la peluquería'
          : clientLabelMap[event],
        accentLabel: isCompleted ? 'Tu opinión nos importa' : `Referencia ${appointment.code}`,
        heading,
        introHtml: intro,
        imageUrl: appointment.serviceSnapshot.imageUrl,
        imageAlt: appointment.serviceSnapshot.name,
        rows,
        cta: clientCta,
        footerNote,
      });

      sends.push(
        transporter.sendMail({
          from: fromAddress,
          to: appointment.clientEmail,
          replyTo: config.replyTo?.trim() || undefined,
          subject,
          html: clientHtml,
        }),
      );
    }

    if (
      event !== 'completed' &&
      config.adminNotifyEmail?.trim() &&
      (event === 'created' ? adminTemplate : true)
    ) {
      const adminSubject =
        event === 'created' && adminTemplate
          ? interpolateText(adminTemplate.subject, vars)
          : `[${clientLabelMap[event]}] ${appointment.code} — ${vars.cliente}`;

      const adminHtml = renderBlackBoxEmailShell({
        studio,
        eyebrow: `Aviso interno · ${clientLabelMap[event]}`,
        accentLabel: `Cita ${appointment.code}`,
        heading:
          event === 'created' && adminTemplate
            ? interpolateText(adminTemplate.heading, vars)
            : `${clientLabelMap[event]}: ${vars.cliente}`,
        introHtml:
          event === 'created' && adminTemplate
            ? escapeHtml(interpolateText(adminTemplate.bodyIntro, vars))
            : escapeHtml(`Se ha actualizado la reserva ${appointment.code} en la agenda de ${studio.name}.`),
        rows: [
          { label: 'Cliente', value: vars.cliente },
          { label: 'Teléfono', value: appointment.clientPhone },
          { label: 'Correo electrónico', value: appointment.clientEmail },
          { label: 'Servicio', value: vars.servicio },
          { label: 'Peluquero asignado', value: vars.peluquero },
          { label: 'Silla asignada', value: vars.silla },
          { label: 'Fecha y hora', value: `${vars.fecha} · ${appointment.startTime}–${appointment.endTime}` },
          { label: 'Duración', value: vars.duracion },
          { label: 'Precio', value: priceText },
          { label: 'Estado', value: appointment.status },
        ],
        footerNote: `Actualizado por: ${appointment.updatedByName}.`,
      });

      sends.push(
        transporter.sendMail({
          from: fromAddress,
          to: config.adminNotifyEmail.trim(),
          replyTo: appointment.clientEmail || config.replyTo?.trim() || undefined,
          subject: adminSubject,
          html: adminHtml,
        }),
      );
    }

    await Promise.all(sends);
    return `Enviados (${sends.length} correo${sends.length === 1 ? '' : 's'})`;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error al enviar correo';
    console.error('[SMTP]', msg);
    // Attempt optional system error alert if configured
    if (config.errorNotifyEmail?.trim()) {
      try {
        const transporter = buildTransporter(config, plainPassword);
        await transporter.sendMail({
          from: fromAddress,
          to: config.errorNotifyEmail.trim(),
          subject: `[Error SMTP] ${studio.name} — Reserva ${appointment.code}`,
          text: `Fallo al enviar notificaciones de la cita ${appointment.code}: ${msg}`,
        });
      } catch {
        // swallow secondary failure
      }
    }
    return `Error SMTP: ${msg}`;
  }
}

export async function sendPasswordResetEmail(params: {
  config: StoredSmtpConfig;
  plainPassword: string;
  studio: StudioSettings;
  toEmail: string;
  userName: string;
  resetUrl: string;
}): Promise<EmailSendResult> {
  const { config, plainPassword, studio, toEmail, userName, resetUrl } = params;
  if (!config.enabled) {
    return {
      sent: false,
      skipped: true,
      message: 'El envío SMTP está desactivado. Puedes copiar el enlace o establecer la contraseña directamente.',
    };
  }
  if (!config.host.trim() || !config.fromEmail.trim()) {
    return {
      sent: false,
      skipped: true,
      message: 'La configuración SMTP está incompleta (falta servidor o remitente).',
    };
  }
  if (!toEmail.trim()) {
    return { sent: false, message: 'El usuario no tiene una dirección de correo válida.' };
  }

  try {
    const transporter = buildTransporter(config, plainPassword);
    const fromAddress = config.fromName
      ? `"${config.fromName.replace(/"/g, '')}" <${config.fromEmail}>`
      : config.fromEmail;

    const html = renderBlackBoxEmailShell({
      studio,
      eyebrow: 'Seguridad de cuenta',
      accentLabel: 'Enlace de un solo uso',
      heading: `Restablece tu contraseña, ${userName}`,
      introHtml: `El administrador de <strong>${escapeHtml(studio.name)}</strong> ha solicitado un restablecimiento de contraseña para tu cuenta (<strong>${escapeHtml(toEmail)}</strong>). Pulsa el botón inferior para elegir tu nueva contraseña.`,
      rows: [
        { label: 'Cuenta', value: toEmail },
        { label: 'Validez del enlace', value: '60 minutos' },
        { label: 'Uso', value: 'Un solo uso' },
      ],
      cta: {
        label: 'Establecer nueva contraseña',
        url: resetUrl,
        caption: 'Si el botón no se abre, copia este enlace en tu navegador:',
      },
      footerNote: 'Si no esperabas este correo, ignóralo y tu contraseña actual seguirá siendo válida.',
    });

    await transporter.sendMail({
      from: fromAddress,
      to: toEmail.trim(),
      replyTo: config.replyTo?.trim() || undefined,
      subject: `Restablecer contraseña — ${studio.name}`,
      html,
    });

    return {
      sent: true,
      message: `Enlace de restablecimiento enviado a ${toEmail.trim()}.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error desconocido al enviar correo.';
    return {
      sent: false,
      message: `No se pudo enviar el correo de restablecimiento: ${msg}`,
    };
  }
}
