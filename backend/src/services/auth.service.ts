import crypto from 'crypto';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { hashPassword, comparePassword } from '../utils/password';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  getRefreshExpiryDate,
} from '../utils/jwt';
import { sanitizeUser } from '../utils/helpers';
import { sendEmail } from '../utils/email';
import { env } from '../config/env';

export class AuthService {
  async register(input: {
    email: string;
    username: string;
    password: string;
    fullName: string;
  }) {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: input.email.toLowerCase() }, { username: input.username.toLowerCase() }],
      },
    });

    if (existing) {
      throw new AppError('Email or username already in use', 409);
    }

    const password = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        username: input.username.toLowerCase(),
        password,
        fullName: input.fullName,
      },
    });

    const tokens = await this.issueTokens(user.id, user.email);
    return { user: sanitizeUser(user), ...tokens };
  }

  async login(
    email: string,
    password: string,
    meta?: { userAgent?: string; ipAddress?: string }
  ) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user || !(await comparePassword(password, user.password))) {
      throw new AppError('Invalid email or password', 401);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { isOnline: true, lastSeen: new Date() },
    });

    const tokens = await this.issueTokens(user.id, user.email, meta);
    return { user: sanitizeUser(user), ...tokens };
  }

  async refresh(refreshToken: string) {
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new AppError('Invalid refresh token', 401);
    }

    const stored = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
    });

    if (!stored || stored.expiresAt < new Date() || stored.userId !== payload.userId) {
      throw new AppError('Refresh token expired or revoked', 401);
    }

    await prisma.refreshToken.delete({ where: { id: stored.id } });

    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user) throw new AppError('User not found', 401);

    const tokens = await this.issueTokens(user.id, user.email, {
      userAgent: stored.userAgent ?? undefined,
      ipAddress: stored.ipAddress ?? undefined,
    });

    return { user: sanitizeUser(user), ...tokens };
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await prisma.refreshToken.deleteMany({
        where: { userId, token: refreshToken },
      });
    } else {
      await prisma.refreshToken.deleteMany({ where: { userId } });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { isOnline: false, lastSeen: new Date() },
    });
  }

  async forgotPassword(email: string) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    // Always return success to avoid email enumeration
    if (!user) return { message: 'If that email exists, a reset link was sent' };

    const token = crypto.randomBytes(32).toString('hex');
    const hashed = crypto.createHash('sha256').update(token).digest('hex');

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: hashed,
        resetPasswordExpires: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${token}`;
    await sendEmail(
      user.email,
      'Reset your password',
      `<p>Click <a href="${resetUrl}">here</a> to reset your password. Link expires in 1 hour.</p>`
    );

    return { message: 'If that email exists, a reset link was sent' };
  }

  async resetPassword(token: string, password: string) {
    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await prisma.user.findFirst({
      where: {
        resetPasswordToken: hashed,
        resetPasswordExpires: { gt: new Date() },
      },
    });

    if (!user) throw new AppError('Invalid or expired reset token', 400);

    const hashedPassword = await hashPassword(password);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    });
    await prisma.refreshToken.deleteMany({ where: { userId: user.id } });

    return { message: 'Password reset successful' };
  }

  private async issueTokens(
    userId: string,
    email: string,
    meta?: { userAgent?: string; ipAddress?: string }
  ) {
    const accessToken = signAccessToken({ userId, email });
    const refreshToken = signRefreshToken({ userId, email });

    await prisma.refreshToken.create({
      data: {
        userId,
        token: refreshToken,
        expiresAt: getRefreshExpiryDate(),
        userAgent: meta?.userAgent,
        ipAddress: meta?.ipAddress,
      },
    });

    return { accessToken, refreshToken };
  }
}

export const authService = new AuthService();
