import bcrypt from 'bcryptjs';
import { hashPassword, verifyPassword } from '../src/shared/security/password';

describe('password hashing', () => {
  it('hashes with bcrypt cost 12', async () => {
    const hash = await hashPassword('s3cret-pass');
    expect(bcrypt.getRounds(hash)).toBe(12);
    await expect(verifyPassword('s3cret-pass', hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong', hash)).resolves.toBe(false);
  });

  it('existing cost-10 hashes still verify', async () => {
    const legacy = await bcrypt.hash('demo123', 10);
    await expect(verifyPassword('demo123', legacy)).resolves.toBe(true);
  });
});
