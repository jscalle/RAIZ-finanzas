import * as CapacitorCore from '@capacitor/core';

export type DeviceOS = 'android' | 'ios' | 'web';

export interface BankNotificationEvent {
  packageName: string;
  title: string;
  text: string;
  timestamp?: number;
}

export interface BankNotificationListenerPlugin {
  checkPermission(): Promise<{ granted: boolean }>;
  openSettings(): Promise<{ opened: boolean }>;
  addListener(
    eventName: 'bankNotificationReceived',
    listenerFunc: (event: BankNotificationEvent) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

let cachedNativePlugin: BankNotificationListenerPlugin | null = null;
function getNativeBankPlugin(): BankNotificationListenerPlugin | null {
  if (cachedNativePlugin) return cachedNativePlugin;
  try {
    const winCap =
      typeof window !== 'undefined'
        ? (
            window as unknown as {
              Capacitor?: {
                Plugins?: {
                  BankNotificationListener?: BankNotificationListenerPlugin;
                };
              };
            }
          ).Capacitor
        : undefined;
    if (winCap?.Plugins?.BankNotificationListener) {
      cachedNativePlugin = winCap.Plugins.BankNotificationListener;
      return cachedNativePlugin;
    }
    const reg = (
      CapacitorCore as unknown as {
        registerPlugin?: <T>(name: string) => T;
      }
    ).registerPlugin;
    if (typeof reg === 'function') {
      cachedNativePlugin = reg<BankNotificationListenerPlugin>(
        'BankNotificationListener'
      );
      return cachedNativePlugin;
    }
  } catch {
    // Ignore when @capacitor/core is partially mocked in tests
  }
  return null;
}

const { Capacitor } = CapacitorCore;

export const NOTIFICATION_LISTENER_STORAGE_KEY =
  'p_android_notification_listener_enabled';

export const IOS_SHORTCUT_STORAGE_KEY = 'p_ios_shortcut_automation_enabled';

export const SUPPORTED_BANK_PACKAGES: ReadonlyArray<{
  packageName: string;
  name: string;
  channel: 'APP_PUSH' | 'SMS';
}> = [
  {
    packageName: 'com.todo1.mobile',
    name: 'Bancolombia',
    channel: 'APP_PUSH',
  },
  {
    packageName: 'com.davivienda.daviviendaapp',
    name: 'Davivienda',
    channel: 'APP_PUSH',
  },
  {
    packageName: 'com.davivienda.daviplataapp',
    name: 'DaviPlata',
    channel: 'APP_PUSH',
  },
  {
    packageName: 'com.nequi.MobileApp',
    name: 'Nequi',
    channel: 'APP_PUSH',
  },
  {
    packageName: 'com.nu.production',
    name: 'Nu Colombia',
    channel: 'APP_PUSH',
  },
  {
    packageName: 'com.lulobank.app',
    name: 'Lulo Bank',
    channel: 'APP_PUSH',
  },
  {
    packageName: 'com.google.android.apps.messaging',
    name: 'Mensajes SMS Bancarios',
    channel: 'SMS',
  },
];

/**
 * Detects whether the current client is running on Android, iOS, or desktop/other Web.
 */
export function detectDeviceOS(overrideUserAgent?: string): DeviceOS {
  try {
    const capPlatform =
      typeof Capacitor?.getPlatform === 'function'
        ? Capacitor.getPlatform()
        : undefined;
    if (capPlatform === 'android') return 'android';
    if (capPlatform === 'ios') return 'ios';
  } catch {
    // Fallback to userAgent inspection
  }

  const ua =
    overrideUserAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');

  if (/android/i.test(ua)) return 'android';
  if (/iPad|iPhone|iPod/i.test(ua)) return 'ios';
  return 'web';
}

export function isAndroidNotificationEnabledInStorage(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(NOTIFICATION_LISTENER_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAndroidNotificationEnabledInStorage(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (enabled) {
      localStorage.setItem(NOTIFICATION_LISTENER_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(NOTIFICATION_LISTENER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Checks whether the Android NotificationListenerService permission is currently granted.
 * On native Android, queries the Capacitor plugin; otherwise falls back to stored state.
 */
export async function checkAndroidNotificationPermission(): Promise<boolean> {
  try {
    const plugin = getNativeBankPlugin();
    if (
      plugin &&
      typeof Capacitor?.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform() &&
      detectDeviceOS() === 'android'
    ) {
      const res = await plugin.checkPermission();
      setAndroidNotificationEnabledInStorage(!!res.granted);
      return !!res.granted;
    }
  } catch {
    // Fallback to persisted toggle if native plugin is not yet linked
  }
  return isAndroidNotificationEnabledInStorage();
}

/**
 * Opens Android's ACTION_NOTIFICATION_LISTENER_SETTINGS screen on native Android,
 * or enables the listener bridge so incoming bank notifications are auto-ingested.
 */
export async function connectAndroidNotificationListener(): Promise<{
  connected: boolean;
  openedNativeSettings: boolean;
}> {
  try {
    const plugin = getNativeBankPlugin();
    if (
      plugin &&
      typeof Capacitor?.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform() &&
      detectDeviceOS() === 'android'
    ) {
      await plugin.openSettings();
      setAndroidNotificationEnabledInStorage(true);
      return { connected: true, openedNativeSettings: true };
    }
  } catch {
    // If native bridge is not registered in this build, still activate the web/hybrid listener state
  }

  setAndroidNotificationEnabledInStorage(true);
  return { connected: true, openedNativeSettings: false };
}

export function disconnectAndroidNotificationListener(): void {
  setAndroidNotificationEnabledInStorage(false);
}

export function isIosShortcutEnabledInStorage(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(IOS_SHORTCUT_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setIosShortcutEnabledInStorage(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (enabled) {
      localStorage.setItem(IOS_SHORTCUT_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(IOS_SHORTCUT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function buildIosMagicIngestUrl(
  spaceCode?: string,
  origin?: string
): string {
  const baseOrigin = (
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://raiz.app')
  ).replace(/\/$/, '');
  const cleanCode = (spaceCode || 'ESP-SECURE').trim();
  return `${baseOrigin}/api/automation/ios-shortcut?code=${encodeURIComponent(cleanCode)}&text=`;
}

export function buildIosWebhookApiUrl(
  spaceCode?: string,
  origin?: string
): string {
  return buildIosMagicIngestUrl(spaceCode, origin);
}

export function connectIosShortcutAutomation(
  spaceCode?: string,
  origin?: string
): {
  connected: boolean;
  magicUrl: string;
  webhookApiUrl: string;
  shortcutDeepLink: string;
} {
  setIosShortcutEnabledInStorage(true);
  return {
    connected: true,
    magicUrl: buildIosMagicIngestUrl(spaceCode, origin),
    webhookApiUrl: buildIosWebhookApiUrl(spaceCode, origin),
    shortcutDeepLink: 'shortcuts://',
  };
}

export function disconnectIosShortcutAutomation(): void {
  setIosShortcutEnabledInStorage(false);
}

/**
 * Fast local filter to ensure only financial notifications (from allowed bank apps or
 * SMS containing currency/transaction keywords) are processed.
 */
export function isFinancialNotification(event: BankNotificationEvent): boolean {
  const combined = `${event.title || ''} ${event.text || ''}`.trim();
  if (!combined) return false;

  const isKnownBankApp = SUPPORTED_BANK_PACKAGES.some(
    (pkg) =>
      pkg.channel === 'APP_PUSH' && pkg.packageName === event.packageName
  );

  const hasFinancialKeyword =
    /(\$|cop|compra|compraste|transferencia|transferiste|recibiste|abono|pago|pagaste|retiro|bancolombia|davivienda|nequi|daviplata|nubank|lulo)/i.test(
      combined
    );

  if (isKnownBankApp) return hasFinancialKeyword;
  return hasFinancialKeyword;
}

/**
 * Parses monetary tokens from both Colombian format (`1.189.258,00`, `62.900`, `1.250,50`)
 * and US / Bancolombia-transfer format (`139,000`, `190,868.00`, `250,000.00`, `400,654.69`)
 * so thousands separated by commas (e.g. `$139,000`) are never truncated to `139`.
 */
export function parseColombianCurrencyAmount(rawToken: string): number {
  const cleaned = rawToken.trim().replace(/[^0-9.,]/g, '');
  if (!cleaned) return 0;

  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  const dotCount = (cleaned.match(/\./g) || []).length;
  const commaCount = (cleaned.match(/,/g) || []).length;

  let normalized: string;

  if (lastDot !== -1 && lastComma !== -1) {
    // Both separators present: the rightmost separator is decimal iff it has 1-2 trailing digits.
    if (lastComma > lastDot) {
      const decimals = cleaned.slice(lastComma + 1);
      normalized =
        decimals.length <= 2
          ? cleaned.replace(/\./g, '').replace(',', '.')
          : cleaned.replace(/[.,]/g, '');
    } else {
      const decimals = cleaned.slice(lastDot + 1);
      normalized =
        decimals.length <= 2
          ? cleaned.replace(/,/g, '')
          : cleaned.replace(/[.,]/g, '');
    }
  } else if (commaCount > 0) {
    const decimals = cleaned.slice(lastComma + 1);
    // Multiple commas (1,250,000) or single comma followed by 3 digits (139,000) -> thousands separator.
    if (commaCount > 1 || decimals.length === 3) {
      normalized = cleaned.replace(/,/g, '');
    } else if (decimals.length <= 2) {
      normalized = cleaned.replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (dotCount > 0) {
    const decimals = cleaned.slice(lastDot + 1);
    // Multiple dots (1.250.000) or single dot followed by 3 digits (62.900) -> thousands separator.
    if (dotCount > 1 || decimals.length === 3) {
      normalized = cleaned.replace(/\./g, '');
    } else if (decimals.length <= 2) {
      normalized = cleaned;
    } else {
      normalized = cleaned.replace(/\./g, '');
    }
  } else {
    normalized = cleaned;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.round(parsed * 100) / 100;
}

/**
 * Deterministic fallback parser for Colombian bank SMS / Push notifications when offline
 * or when AI returns no amount.
 */
export function parseBankNotificationFallback(rawText: string): {
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  paymentMethod: 'DEBITO' | 'CREDITO';
  description: string;
  merchant?: string;
  date?: string;
  cardLast4?: string;
} | null {
  const text = rawText.trim();
  if (!text) return null;

  const hasCurrencyOrTxVerb =
    /(?:\$|COP|compra(?:ste)?|pag(?:o|aste)|transfer(?:encia|iste)|recibiste|retir(?:o|aste)|abono|consignaci[oó]n|dep[oó]sito|gast[oó]|ingres[oó])/i.test(
      text
    );
  if (!hasCurrencyOrTxVerb) return null;

  const cardMatch = text.match(
    /(?:\*+|terminada\s+en\s+|producto\s*\*?|t\.?\s*(?:d[eé]b(?:ito)?|cr[eé]d(?:ito)?)\s*\*?)\s*(\d{3,4})\b/i
  );
  const cardLast4 = cardMatch ? cardMatch[1] : undefined;

  // Extract date if present in SMS (e.g., "el 08/11/2026", "el 08/11/26", or "2026-11-08")
  let extractedDate: string | undefined;
  const dmyMatch = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-]((?:20)?\d{2})\b/);
  const ymdMatch = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (dmyMatch) {
    const [, dd, mm, rawYear] = dmyMatch;
    const yyyy = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    extractedDate = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  } else if (ymdMatch) {
    extractedDate = ymdMatch[0];
  }

  // Strip card/account endings, phone numbers, key IDs, and dates/times so they are never mistaken for amounts
  const textWithoutCardDigits = text
    .replace(
      /(?:\*+|terminada\s+en\s+|cta\.?\s*\*?|cuenta\s*\*?|producto\s*\*?|llave\s*\*?|t\.?\s*(?:d[eé]b(?:ito)?|cr[eé]d(?:ito)?)\s*\*?)\s*\d{3,16}\b/gi,
      ' '
    )
    .replace(/\b018000\d{5,7}\b/g, ' ')
    .replace(/\b60\d{8}\b/g, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}[/-](?:20)?\d{2}\b/g, ' ')
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ');

  // Match Colombian and US-formatted currency tokens across all Bancolombia/Nequi/Davivienda/Bre-b variants
  const explicitCurrencyMatch = textWithoutCardDigits.match(
    /(?:\$|COP\s*\$?)\s*(\d+(?:[.,]\d+)*)/i
  );
  const verbAmountMatch = textWithoutCardDigits.match(
    /(?:por|valor|monto|compra|compraste|pagaste|transferiste|recibiste|retiraste|abono|retiro)\s+(?:de\s+|por\s+)?(?:\$|COP\s*\$?)?\s*(\d+(?:[.,]\d+)*|\d{4,9})/i
  );
  const formattedThousandsMatch = textWithoutCardDigits.match(
    /\b(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?)\b/
  );
  const bareAmountMatch = textWithoutCardDigits.match(/\b(\d{4,9})\b/);

  const rawToken =
    explicitCurrencyMatch?.[1] ??
    verbAmountMatch?.[1] ??
    formattedThousandsMatch?.[1] ??
    bareAmountMatch?.[1];

  if (!rawToken) return null;

  const amount = parseColombianCurrencyAmount(rawToken);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  // Reject bare 4-digit calendar years (e.g. "antes de terminar 2026") when there is no $ / COP marker
  if (!explicitCurrencyMatch && amount >= 2020 && amount <= 2039 && /^\d{4}$/.test(rawToken.trim())) {
    return null;
  }

  const isIncome =
    /(recibiste|abono\s+a\s+tu\s+cuenta|consignaci[oó]n|n[oó]mina|te enviaron|transferencia recibida|dep[oó]sito)/i.test(
      text
    );

  const isCreditCardBillPayment =
    /(?:abono|pago)\s+(?:a\s+|de\s+)?(?:tu\s+)?(?:t\.?\s*cr[eé]d(?:ito)?|tarjeta\s+(?:de\s+)?cr[eé]d(?:ito)?|\btc\b)/i.test(
      text
    );

  // Match Bancolombia "T.Cred", "T. Cred", "T.Crédito", "Tarjeta de Crédito", "TC", "Crédito"
  const isCredit =
    !isCreditCardBillPayment &&
    /(?:\bt\.?\s*cr[eé]d(?:ito)?\b|tarjeta\s+(?:de\s+)?cr[eé]d(?:ito)?|\btc\b|\bcr[eé]dito\b)/i.test(
      text
    );

  // Try to extract merchant after "en " or "comercio " or "a " (skipping time filler "a las")
  const textForMerchant = text.replace(/\ba\s+las\b/gi, ' ');
  const merchantMatch = textForMerchant.match(
    /\b(?:en|comercio|a)\s+([A-Z0-9ÁÉÍÓÚÑ][A-Za-z0-9ÁÉÍÓÚÑáéíóúñ\s._*&-]{2,36}?)(?:\s+(?:el|por|con|desde|de\s+tu|hora|\d{2}[/:])|[.,;]|$)/i
  );
  const bankMatch = text.match(
    /\b(Bancolombia|Davivienda|Nequi|DaviPlata|Nu|Lulo\s*Bank|BBVA)\b/i
  );

  const bankPrefix = bankMatch ? `${bankMatch[1]}: ` : '';
  const merchant = merchantMatch
    ? merchantMatch[1].replace(/\s+/g, ' ').trim()
    : 'Movimiento automático';

  return {
    type: isIncome ? 'INCOME' : 'EXPENSE',
    amount,
    paymentMethod: isCredit ? 'CREDITO' : 'DEBITO',
    description: `${bankPrefix}${merchant}`,
    merchant,
    date: extractedDate,
    cardLast4,
  };
}

/**
 * Subscribes to native Android bank notifications and custom DOM events (`raiz:bank-notification`)
 * so both real Android status-bar notifications and in-app simulated tests flow through the exact
 * same automatic ingestion pipeline.
 */
export function subscribeToAndroidBankNotifications(
  onNotification: (event: BankNotificationEvent) => void
): () => void {
  let pluginSub: { remove: () => Promise<void> } | null = null;

  const plugin = getNativeBankPlugin();
  if (
    plugin &&
    typeof Capacitor?.isNativePlatform === 'function' &&
    Capacitor.isNativePlatform() &&
    detectDeviceOS() === 'android'
  ) {
    plugin
      .addListener('bankNotificationReceived', (event) => {
        if (isFinancialNotification(event)) {
          onNotification(event);
        }
      })
      .then((handle) => {
        pluginSub = handle;
      })
      .catch(() => {
        // Ignore if native plugin is not attached
      });
  }

  const domHandler = (e: Event) => {
    const custom = e as CustomEvent<BankNotificationEvent>;
    if (custom.detail && isFinancialNotification(custom.detail)) {
      onNotification(custom.detail);
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('raiz:bank-notification', domHandler);
  }

  return () => {
    if (pluginSub) {
      void pluginSub.remove();
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('raiz:bank-notification', domHandler);
    }
  };
}
