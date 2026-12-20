import crypto from 'crypto';
import { config, paystackConfigured } from './config.js';
import { AppError } from './errors.js';

export function computePaystackSignature(rawBody: Buffer, secretKey: string): string {
  return crypto.createHmac('sha512', secretKey).update(rawBody).digest('hex');
}

export interface InitializeTransactionResult {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
}

export interface VerifyTransactionResult {
  status: 'success' | 'failed' | 'abandoned' | 'pending';
  amountMinor: number;
  currency: string;
  paidAt?: string;
  raw: unknown;
}

async function paystackRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (!paystackConfigured()) {
    throw new AppError(
      'PAYSTACK_NOT_CONFIGURED',
      'Paystack credentials are not configured on the server.',
      503,
    );
  }

  let response: Response;
  try {
    response = await fetch(`${config.paystackBaseUrl}${path}`, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: {
        Authorization: `Bearer ${config.paystackSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err: any) {
    throw new AppError(
      'PROVIDER_UNREACHABLE',
      `Paystack request failed: ${err?.message ?? 'network error'}`,
      502,
    );
  }

  const payload = (await response.json().catch(() => null)) as {
    status: boolean;
    message?: string;
    data?: T;
  } | null;

  if (!response.ok || !payload?.status) {
    throw new AppError('PROVIDER_ERROR', 'The payment provider could not complete the request.', 502);
  }

  return payload.data as T;
}

export const PaystackClient = {
  createRefund(transaction: string, amount: number, reference: string) {
    return paystackRequest<unknown>('POST', '/refund', { transaction, amount, currency: 'NGN', reference });
  },
  findRefund(reference: string) {
    return paystackRequest<unknown>('GET', '/refund?reference=' + encodeURIComponent(reference));
  },
  listBanks() {
    return paystackRequest<unknown>('GET', '/bank?country=nigeria&currency=NGN&perPage=100');
  },
  resolveBank(account: string, code: string) {
    return paystackRequest<unknown>(
      'GET',
      '/bank/resolve?' + new URLSearchParams({ account_number: account, bank_code: code }),
    );
  },
  createRecipient(account: string, code: string, name: string) {
    return paystackRequest<unknown>('POST', '/transferrecipient', {
      type: 'nuban',
      name,
      account_number: account,
      bank_code: code,
      currency: 'NGN',
    });
  },
  initializeTransaction(input: {
    reference: string;
    amountMinor: number;
    email: string;
    callbackUrl?: string;
    metadata?: Record<string, unknown>;
  }): Promise<InitializeTransactionResult> {
    return paystackRequest<any>('POST', '/transaction/initialize', {
      reference: input.reference,
      amount: input.amountMinor,
      email: input.email,
      currency: config.pricing.currency,
      channels: ['card', 'bank_transfer'],
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    }).then((data) => ({
      authorizationUrl: data.authorization_url,
      accessCode: data.access_code,
      reference: input.reference,
    }));
  },

  verifyTransaction(reference: string): Promise<VerifyTransactionResult> {
    return paystackRequest<any>('GET', `/transaction/verify/${encodeURIComponent(reference)}`).then(
      (data) => {
        if (data?.reference !== reference)
          throw new AppError('PROVIDER_MISMATCH', 'Payment reference mismatch.', 502);
        return {
          status: (['success', 'failed', 'abandoned'].includes(data.status)
            ? data.status
            : 'pending') as VerifyTransactionResult['status'],
          amountMinor: Number(data.amount),
          currency: String(data.currency),
          paidAt: data.paid_at,
          raw: data,
        };
      },
    );
  },

  createTransfer(input: {
    amountMinor: number;
    recipientCode: string;
    reference: string;
    reason: string;
  }): Promise<{ transferCode: string; status: string }> {
    return paystackRequest<any>('POST', '/transfer', {
      source: 'balance',
      amount: input.amountMinor,
      recipient: input.recipientCode,
      reference: input.reference,
      reason: input.reason,
      currency: config.pricing.currency,
    }).then((data) => {
      if (
        data?.reference !== input.reference ||
        data.amount !== input.amountMinor ||
        data.currency !== 'NGN' ||
        !data.transfer_code
      ) {
        throw new AppError('TRANSFER_MISMATCH', 'Check the transfer in reconciliation.', 502);
      }
      return { transferCode: data.transfer_code, status: data.status };
    });
  },

  verifyTransfer(reference: string): Promise<{ transferCode?: string; status: string; raw: unknown }> {
    return paystackRequest<any>('GET', `/transfer/verify/${encodeURIComponent(reference)}`).then((data) => ({
      transferCode: data.transfer_code,
      status: String(data.status),
      raw: data,
    }));
  },

  verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
    if (!signature || !paystackConfigured()) return false;
    const hash = computePaystackSignature(rawBody, config.paystackSecretKey);
    const expected = Buffer.from(hash);
    const received = Buffer.from(signature);
    return expected.length === received.length && crypto.timingSafeEqual(expected, received);
  },
};
