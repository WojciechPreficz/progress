export function parseKilograms(value: string): number | 'invalid' | 'too-large' {
  const kilograms = value.trim();
  if (!/^(?:\d+(?:[.,]\d{1,3})?|[.,]\d{1,3})$/.test(kilograms)) {
    return 'invalid';
  }
  const [whole, fraction = ''] = kilograms.split(/[.,]/);
  const grams = Number(whole + fraction.padEnd(3, '0'));
  return Number.isSafeInteger(grams) ? grams : 'too-large';
}

export function formatKilograms(weightG: number): string {
  const grams = weightG % 1000;
  const fraction = String(grams).padStart(3, '0').replace(/0+$/, '');
  return `${(weightG - grams) / 1000}${fraction ? `,${fraction}` : ''}`;
}
