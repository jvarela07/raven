export const AccessStatus = {
  RELEASED: 'RELEASED',
  HELD: 'HELD',
} as const;

export type AccessStatus = (typeof AccessStatus)[keyof typeof AccessStatus];

export const AccessResolutionMode = {
  ANY: 'ANY',
  ALL: 'ALL',
} as const;

export type AccessResolutionMode = (typeof AccessResolutionMode)[keyof typeof AccessResolutionMode];
