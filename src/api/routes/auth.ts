import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { validate } from '../middleware/validate.js';
import { loginSchema } from '../schemas/admin-users.js';
import { toJsonSchema } from '../schemas/openapi-helpers.js';
import { InvalidCredentialsError, SessionExpiredError } from '../../shared/errors/index.js';

export function authRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  // POST /api/auth/login
  app.post('/login', {
    schema: { tags: ['Auth'], description: 'Login with username and password', body: toJsonSchema(loginSchema) },
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    preHandler: [validate({ body: loginSchema })],
  }, async (request, reply) => {
    const { username, password } = request.body as { username: string; password: string };

    const { token, user } = await deps.adminUserService.login(
      username,
      password,
      request.ip,
      request.headers['user-agent'],
    );

    const cookieName = deps.config.session.cookieName;
    const ttlSeconds = deps.config.session.ttlHours * 3600;

    void reply
      .setCookie(cookieName, token, {
        httpOnly: true,
        secure: deps.config.session.cookieSecure,
        sameSite: 'strict',
        path: '/',
        maxAge: ttlSeconds,
      })
      .send({
        data: {
          user: {
            id: user.id,
            username: user.username,
            role: user.role,
          },
        },
      });
  });

  // POST /api/auth/logout
  app.post('/logout', {
    schema: { tags: ['Auth'], description: 'Logout and clear session' },
  }, async (request, reply) => {
    const cookieName = deps.config.session.cookieName;
    const sessionToken = request.cookies[cookieName];

    if (sessionToken) {
      await deps.adminUserService.logout(sessionToken);
    }

    void reply
      .clearCookie(cookieName, {
        httpOnly: true,
        secure: deps.config.session.cookieSecure,
        sameSite: 'strict',
        path: '/',
      })
      .send({ data: { message: 'Logged out successfully' } });
  });

  // GET /api/auth/me
  app.get('/me', {
    schema: { tags: ['Auth'], description: 'Get current authenticated user' },
  }, async (request, reply) => {
    const cookieName = deps.config.session.cookieName;
    const sessionToken = request.cookies[cookieName];

    if (!sessionToken) {
      throw new InvalidCredentialsError();
    }

    try {
      const { user } = await deps.adminUserService.validateSession(sessionToken);

      return await reply.send({
        data: {
          user: {
            id: user.id,
            username: user.username,
            role: user.role,
          },
        },
      });
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        // Clear the expired cookie
        void reply.clearCookie(cookieName, {
          httpOnly: true,
          secure: deps.config.session.cookieSecure,
          sameSite: 'strict',
          path: '/',
        });
      }
      throw error;
    }
  });
}
