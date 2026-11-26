import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';

/** bcrypt cost; hashes made with a lower cost (10) keep verifying since the cost is stored in the hash. */
export const BCRYPT_ROUNDS = 12;
export const hashPassword = (plain: string): Promise<string> => bcrypt.hash(plain, BCRYPT_ROUNDS);
export const verifyPassword = (plain: string, hash: string): Promise<boolean> => bcrypt.compare(plain, hash);

/** No 0/O, 1/l/I: the teacher reads it out or writes it down for the student. */
const TEMP_ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A random one-time password (~57 bits) for a new account; the user must change it on first login. */
export function generateTemporaryPassword(length = 10): string {
  let out = '';
  for (let i = 0; i < length; i++) out += TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)];
  return out;
}
