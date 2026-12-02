export type Role = 'COORDINATOR' | 'ANALYST';

export interface Session {
  readonly username: string;
  readonly name: string;
  readonly role: Role;
  readonly site: string;
  readonly region: string;
  readonly expiresAt: string;
}
