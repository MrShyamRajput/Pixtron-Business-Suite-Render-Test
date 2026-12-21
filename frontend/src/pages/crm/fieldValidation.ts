export const sanitizePersonName = (value: string) =>
  value.replace(/[^\p{L}\p{M} .'-]/gu, '').slice(0, 100);

export const sanitizeCompanyName = (value: string) =>
  value.replace(/[^\p{L}\p{M} &.'()-]/gu, '').slice(0, 150);

export const sanitizeMobile = (value: string) => value.replace(/\D/g, '').slice(0, 10);
export const isValidMobile = (value: string) => !value || /^\d{10}$/.test(value);

export const sanitizeAmount = (value: string) => {
  const cleaned = value.replace(/[^\d.]/g, '');
  const [whole, ...fraction] = cleaned.split('.');
  return fraction.length ? `${whole.slice(0, 12)}.${fraction.join('').slice(0, 2)}` : whole.slice(0, 12);
};
export const isValidAmount = (value: string) => /^\d+(?:\.\d{1,2})?$/.test(value);
