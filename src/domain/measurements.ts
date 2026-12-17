import { getLocalDate } from './dates.ts';
import { parseKilograms } from './weight.ts';

export type BodyMeasurement = { id: string; localDate: string; weightG: number };

export type MeasurementDraft = { id?: string; localDate: string; weight: string };

export class MeasurementValidationError extends Error {}

export function parseMeasurement(draft: MeasurementDraft, now: Date) {
  const localDate = draft.localDate.trim();
  const date = new Date(`${localDate}T00:00:00Z`);
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(localDate) || !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== localDate) {
    throw new MeasurementValidationError('Podaj poprawną datę w formacie RRRR-MM-DD.');
  }
  if (localDate > getLocalDate(now)) {
    throw new MeasurementValidationError('Wybierz dzisiejszą lub wcześniejszą datę.');
  }

  const weightG = parseKilograms(draft.weight);
  if (weightG === 'too-large') {
    throw new MeasurementValidationError('Podana masa jest za duża.');
  }
  if (weightG === 'invalid' || weightG === 0) {
    throw new MeasurementValidationError('Podaj dodatnią masę w kg z maksymalnie trzema miejscami po przecinku.');
  }
  return { id: draft.id, localDate, weightG };
}
