export async function authenticateUser({ email, password }, { findUserByEmail, verifyPassword, createSession }) {
  const normalizedEmail = (email || '').toLowerCase();
  const user = await findUserByEmail(normalizedEmail);

  if (!user || !(await verifyPassword(password || '', user.password))) {
    return { ok: false, status: 401, body: { message: 'Invalid credentials' } };
  }

  return { ok: true, status: 200, body: await createSession(user) };
}
