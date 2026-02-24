import bcrypt from 'bcryptjs';
import type { PasswordHashService } from '../../application/ports/index.js';

const COST_FACTOR = 12;

export class BcryptPasswordHashService implements PasswordHashService {
  async hash(password: string): Promise<string> {
    return bcrypt.hash(password, COST_FACTOR);
  }

  async verify(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
