/**
 * utils/privacy.js
 * Utility for masking sensitive PII (Personally Identifiable Information).
 */

/**
 * Masks an email address to hide sensitive information.
 * e.g., 'amrutha@gmail.com' -> 'am***@gmail.com'
 */
function maskEmail(email) {
  if (!email || typeof email !== 'string') return email;
  
  const parts = email.split('@');
  if (parts.length !== 2) return email; // not a valid email format
  
  const [localPart, domain] = parts;
  if (localPart.length <= 2) {
    return `***@${domain}`;
  }
  
  const visible = localPart.substring(0, 2);
  return `${visible}***@${domain}`;
}

/**
 * Masks a phone number to hide sensitive information.
 * e.g., '9876543210' -> '******3210'
 */
function maskPhone(phone) {
  if (!phone || typeof phone !== 'string') return phone;
  
  // Strip non-digit characters if desired, but we can just mask everything except the last 4 characters
  const visibleLength = 4;
  if (phone.length <= visibleLength) {
    return phone;
  }
  
  const maskedLength = phone.length - visibleLength;
  const maskedPart = '*'.repeat(maskedLength);
  const visiblePart = phone.substring(maskedLength);
  
  return `${maskedPart}${visiblePart}`;
}

module.exports = {
  maskEmail,
  maskPhone
};
