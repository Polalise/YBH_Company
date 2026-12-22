import {calendarTime} from '../shared/observation-support.ts';
// Calendar validation adapted from the isolated PR335 candidate a65dbc0.
// Retained ISO fractions up to nanoseconds remain readable; this does not
// authenticate an occurrence time or infer receipt freshness.
export const canonicalObservationTime=(value:unknown):string|undefined=>calendarTime(value,9);
