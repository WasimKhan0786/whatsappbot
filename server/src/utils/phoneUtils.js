/**
 * E.164 Phone Number & WhatsApp JID Normalization Utilities
 */

/**
 * Normalizes a WhatsApp JID (e.g. "917004636112:12@s.whatsapp.net", "917004636112@lid")
 * or raw phone number string into E.164 format (e.g. "+917004636112").
 *
 * @param {string} input - Raw phone number or WhatsApp JID
 * @param {string} [defaultCountryCode='91'] - Default country code for 10-digit local numbers
 * @returns {string} E.164 formatted phone number (e.g. "+917004636112") or ""
 */
function normalizeToE164(input, defaultCountryCode = '91') {
  if (!input || typeof input !== 'string') return '';

  const raw = input.trim();
  // Never treat WhatsApp internal @lid identifiers as E.164 phone numbers
  if (/@lid$/i.test(raw)) return '';

  // Strip JID domain (@s.whatsapp.net, @c.us, etc.) and multi-device suffix (:12)
  const localPart = raw.split('@')[0].split(':')[0];
  let digits = localPart.replace(/\D/g, '');

  if (!digits || digits.length < 7) return '';

  // Strip leading international call prefix "00"
  if (digits.startsWith('00') && digits.length > 9) {
    digits = digits.slice(2);
  }

  // Strip single leading trunk "0" on 11-digit local numbers (e.g. 07004636112)
  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }

  // Prepend default country code for 10-digit local numbers (e.g. 7004636112 -> 917004636112)
  if (digits.length === 10 && defaultCountryCode) {
    digits = `${defaultCountryCode}${digits}`;
  }

  // Guard against overly long non-E.164 identifiers (> 15 digits per ITU-T E.164)
  if (digits.length > 15) {
    digits = digits.slice(-15);
  }

  return `+${digits}`;
}

/**
 * Checks whether two phone numbers / WhatsApp JIDs represent the same contact.
 *
 * @param {string} a - First phone/JID
 * @param {string} b - Second phone/JID
 * @returns {boolean}
 */
function isPhoneMatch(a, b) {
  const e164A = normalizeToE164(a);
  const e164B = normalizeToE164(b);
  if (!e164A || !e164B) return false;
  if (e164A === e164B) return true;

  const digitsA = e164A.replace(/\D/g, '');
  const digitsB = e164B.replace(/\D/g, '');
  if (digitsA === digitsB) return true;

  // Match last 10 digits for legacy entries saved without country code (e.g. +7004636112 vs +917004636112)
  if (digitsA.length >= 10 && digitsB.length >= 10 && digitsA.slice(-10) === digitsB.slice(-10)) {
    return true;
  }

  return false;
}

/**
 * Finds the best matching WhitelistContact for an incoming WhatsApp JID or phone number.
 * Priority: Personal AI enabled > Exact E.164 match > Auto-Reply enabled > First match.
 *
 * @param {Array<object>} contacts - WhitelistContact list
 * @param {string} senderJidOrPhone - Incoming WhatsApp JID or phone number
 * @returns {object|null}
 */
function findMatchingWhitelistContact(contacts, senderJidOrPhone) {
  if (!Array.isArray(contacts) || contacts.length === 0 || !senderJidOrPhone) return null;

  const normalizedSender = normalizeToE164(senderJidOrPhone);
  if (!normalizedSender) return null;

  const matches = contacts.filter((c) => isPhoneMatch(c?.phoneNumber, normalizedSender));
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];

  return (
    matches.find((c) => c.personalAi?.enabled && normalizeToE164(c.phoneNumber) === normalizedSender) ||
    matches.find((c) => c.personalAi?.enabled) ||
    matches.find((c) => normalizeToE164(c.phoneNumber) === normalizedSender) ||
    matches.find((c) => c.autoReplyEnabled !== false) ||
    matches[0]
  );
}

module.exports = {
  normalizeToE164,
  isPhoneMatch,
  findMatchingWhitelistContact,
};
