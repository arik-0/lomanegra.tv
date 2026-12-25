import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { MercadoPagoConfig, Payment } from 'mercadopago';
import { supabaseAdmin } from '@/lib/supabase/admin';

let warnedMissingWebhookSecret = false;

function getMpClient(): MercadoPagoConfig {
  const token = (process.env.MP_ACCESS_TOKEN || '').trim();
  if (!token) {
    throw new Error('MP_NOT_CONFIGURED');
  }
  return new MercadoPagoConfig({ accessToken: token });
}

function verifyMercadoPagoSignature(req: Request, dataId: string, secret: string): boolean {
  const xSignature = req.headers.get('x-signature') || '';
  const xRequestId = req.headers.get('x-request-id') || '';
  if (!xSignature) return false;

  let ts = '';
  let v1 = '';
  for (const part of xSignature.split(',')) {
    const [rawKey, ...rest] = part.split('=');
    const key = rawKey?.trim();
    const val = rest.join('=').trim();
    if (key === 'ts') ts = val;
    if (key === 'v1') v1 = val;
  }

  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  try {
    const a = Buffer.from(v1, 'hex');
    const b = Buffer.from(expected, 'hex');
    return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    const mpToken = (process.env.MP_ACCESS_TOKEN || '').trim();
    if (!mpToken) {
      return NextResponse.json(
        { error: 'Mercado Pago no está configurado en el servidor.' },
        { status: 503 }
      );
    }

    const url = new URL(req.url);
    const idParam =
      url.searchParams.get('id') ||
      url.searchParams.get('data.id');

    let paymentId = idParam;

    // Si no está en URL query, verificar si viene en el cuerpo JSON
    if (!paymentId) {
      const body = await req.json().catch(() => ({}));
      if (body?.data?.id) {
        paymentId = String(body.data.id);
      } else if (body?.id) {
        paymentId = String(body.id);
      }
    }

    if (!paymentId) {
      // Retornar 200 para no bloquear la cola de notificaciones de Mercado Pago
      return NextResponse.json(
        { message: 'Notificación ignorada: sin ID de pago' },
        { status: 200 }
      );
    }

    // Validación HMAC x-signature si MP_WEBHOOK_SECRET está configurado
    const webhookSecret = (process.env.MP_WEBHOOK_SECRET || '').trim();
    if (webhookSecret) {
      if (!verifyMercadoPagoSignature(req, paymentId, webhookSecret)) {
        return NextResponse.json(
          { error: 'Firma x-signature de Mercado Pago inválida.' },
          { status: 401 }
        );
      }
    } else if (!warnedMissingWebhookSecret) {
      warnedMissingWebhookSecret = true;
      console.warn(
        '[MercadoPago Webhook] MP_WEBHOOK_SECRET no configurado; validando únicamente mediante consulta directa a API.'
      );
    }

    // 1. Consultar el pago en la API oficial de Mercado Pago para verificar autenticidad
    const mpClient = getMpClient();
    const payment = new Payment(mpClient);
    const paymentData = await payment.get({ id: paymentId });

    if (!paymentData) {
      return NextResponse.json(
        { message: 'Pago consultado no existe en Mercado Pago' },
        { status: 200 }
      );
    }

    const isValidUUID = (str?: string | null): boolean =>
      !!str && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

    let user_id = isValidUUID(paymentData.metadata?.user_id) ? paymentData.metadata.user_id : null;
    let guest_email = paymentData.metadata?.guest_email;
    let match_id = paymentData.metadata?.match_id;

    // Fallback con external_reference si metadata no vino en el webhook
    // Formato generado en checkout: match_${match.id}_${Date.now()}_${payerEmail}
    if ((!match_id || (!user_id && !guest_email)) && paymentData.external_reference) {
      const ref = String(paymentData.external_reference);
      if (ref.startsWith('match_')) {
        const parts = ref.split('_');
        if (parts.length >= 4) {
          match_id = parts[1];
          if (!guest_email && !user_id) {
            guest_email = parts.slice(3).join('_');
          }
        }
      }
    }

    const payerAccountEmail = paymentData.payer?.email?.toLowerCase()?.trim();
    if (!guest_email && payerAccountEmail) {
      guest_email = payerAccountEmail;
    }

    if (!match_id || (!user_id && !guest_email)) {
      return NextResponse.json(
        { message: 'Metadata incompleta: falta match_id o datos de comprador' },
        { status: 200 }
      );
    }

    // 2. Determinar estado de la compra
    let purchaseStatus = 'pending';
    if (paymentData.status === 'approved' || paymentData.date_approved) {
      purchaseStatus = 'approved';
    } else if (
      paymentData.status === 'rejected' ||
      paymentData.status === 'cancelled'
    ) {
      purchaseStatus = 'rejected';
    }

    // 3. Persistir o actualizar la compra usando Supabase Service Role (Bypass de RLS)
    // Recopilar todos los correos asociados a este pago (formulario y cuenta de MP)
    const emailsToProcess = new Set<string>();
    if (guest_email) emailsToProcess.add(guest_email.toLowerCase().trim());
    if (payerAccountEmail) emailsToProcess.add(payerAccountEmail);

    for (const em of Array.from(emailsToProcess)) {
      try {
        const { data: existingPurchase } = await supabaseAdmin
          .from('purchases')
          .select('id')
          .eq('match_id', match_id)
          .ilike('guest_email', em)
          .maybeSingle();

        if (existingPurchase) {
          await supabaseAdmin
            .from('purchases')
            .update({
              status: purchaseStatus,
              mp_payment_id: String(paymentData.id),
            })
            .eq('id', existingPurchase.id);
        } else {
          await supabaseAdmin
            .from('purchases')
            .insert({
              user_id: user_id || null,
              guest_email: em,
              match_id,
              status: purchaseStatus,
              mp_payment_id: String(paymentData.id),
              created_at: new Date().toISOString(),
            });
        }
      } catch (insertErr) {
        console.warn(`Error al registrar pase para email ${em}:`, insertErr);
      }
    }

    // Si además hay user_id UUID registrado, asegurar su registro
    if (user_id) {
      try {
        const { data: existingUserPurchase } = await supabaseAdmin
          .from('purchases')
          .select('id')
          .eq('match_id', match_id)
          .eq('user_id', user_id)
          .maybeSingle();

        if (existingUserPurchase) {
          await supabaseAdmin
            .from('purchases')
            .update({
              status: purchaseStatus,
              mp_payment_id: String(paymentData.id),
            })
            .eq('id', existingUserPurchase.id);
        } else {
          await supabaseAdmin
            .from('purchases')
            .insert({
              user_id,
              guest_email: guest_email?.toLowerCase()?.trim() || null,
              match_id,
              status: purchaseStatus,
              mp_payment_id: String(paymentData.id),
              created_at: new Date().toISOString(),
            });
        }
      } catch (userErr) {
        console.warn('Error al registrar compra por user_id:', userErr);
      }
    }

    return NextResponse.json(
      { success: true, status: purchaseStatus, paymentId: paymentData.id },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Error en Webhook de Mercado Pago:', error);
    const isConfigErr = error?.message === 'MP_NOT_CONFIGURED';
    return NextResponse.json(
      { error: isConfigErr ? 'Mercado Pago no está configurado en el servidor.' : (error.message || 'Error interno en webhook') },
      { status: isConfigErr ? 503 : 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { status: 'ok', message: 'Mercado Pago Webhook endpoint is active' },
    { status: 200 }
  );
}
