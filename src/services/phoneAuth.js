export const phoneSignupEnabled = process.env.EXPO_PUBLIC_PHONE_AUTH === 'true';

export function mobileNumber(input) {
  const number = String(input).replace(/[\s()-]/g, '');
  const match = /^(?:\+?234|0)([789][01]\d{8})$/.exec(number);
  return match ? '+234' + match[1] : null;
}
