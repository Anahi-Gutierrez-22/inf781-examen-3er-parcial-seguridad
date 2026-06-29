import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { User } from './entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { RegisterDto } from './dtos/register.dto';
import { LoginDto } from './dtos/login.dto';
import type { Request } from 'express';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private usersRepo: Repository<User>,
    @InjectRepository(RefreshToken) private refreshTokensRepo: Repository<RefreshToken>,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(dto: RegisterDto, req: Request): Promise<{ accessToken: string; refreshToken: string }> {
    const existingUser = await this.usersRepo.findOneBy({ email: dto.email });
    if (existingUser) throw new BadRequestException('Usuario ya existe');

    const hashedPassword = await argon2.hash(dto.password);
    const user = this.usersRepo.create({ email: dto.email, password: hashedPassword });
    await this.usersRepo.save(user);

    return this.generateTokens(user, req.headers['user-agent']);
  }

  async login(dto: LoginDto, req: Request): Promise<{ accessToken: string; refreshToken: string }> {
    const user = await this.usersRepo.findOneBy({ email: dto.email });
    if (!user) throw new UnauthorizedException('Credenciales inválidas');

    const passwordMatch = await argon2.verify(user.password, dto.password);
    if (!passwordMatch) throw new UnauthorizedException('Credenciales inválidas');

    return this.generateTokens(user, req.headers['user-agent']);
  }

  private async generateTokens(user: User, userAgent?: string): Promise<{ accessToken: string; refreshToken: string }> {
    // SOLUCIÓN DEFINITIVA: Usamos 'as any' para evitar conflictos de tipo
    const accessOptions: JwtSignOptions = {
      secret: this.configService.get<string>('JWT_ACCESS_SECRET') as string,
      expiresIn: (this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m') as any
    };

    const accessToken = this.jwtService.sign<{ email: string; sub: string }>(
      { email: user.email, sub: user.id },
      accessOptions
    );

    const refreshOptions: JwtSignOptions = {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET') as string,
      expiresIn: (this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d') as any
    };

    const refreshTokenId = crypto.randomUUID();
    const refreshToken = this.jwtService.sign<{ sub: string; jti: string }>(
      { sub: user.id, jti: refreshTokenId },
      refreshOptions
    );

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.refreshTokensRepo.save({
      sessionId: refreshTokenId,
      userId: user.id,
      hashedToken: await argon2.hash(refreshToken),
      userAgent: userAgent || '',
      expiresAt,
    });

    return { accessToken, refreshToken };
  }

  setRefreshTokenCookie(token: string): { [key: string]: any } {
    return {
      name: 'refreshToken',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }

  async validateRefreshToken(userId: string, sessionId: string, token: string): Promise<RefreshToken | null> {
    const session = await this.refreshTokensRepo.findOneBy({ sessionId, userId });
    if (!session) return null;

    if (session.expiresAt < new Date() || session.revoked) return null;
    if (!(await argon2.verify(session.hashedToken, token))) {
      await this.revokeAllSessions(userId);
      throw new UnauthorizedException('Token reutilizado - sesiones revocadas');
    }

    return session;
  }

  async refresh(user: any, req: Request): Promise<{ accessToken: string; refreshToken: string }> {
    const oldToken = req.cookies?.refreshToken;
    const oldSession = await this.refreshTokensRepo.findOne({ where: { userId: user.id } });

    if (oldSession) {
      oldSession.revoked = true;
      await this.refreshTokensRepo.save(oldSession);
    }

    const foundUser = await this.usersRepo.findOneBy({ id: user.id });
    if (!foundUser) throw new UnauthorizedException('Usuario no encontrado');
    
    return this.generateTokens(foundUser, req.headers['user-agent']);
  }

  async getMe(userId: string): Promise<Omit<User, 'password'>> {
    const user = await this.usersRepo.findOneBy({ id: userId });
    if (!user) throw new UnauthorizedException('Usuario no encontrado');
    const { password, ...userData } = user;
    return userData;
  }

  async logout(userId: string, req: Request): Promise<void> {
    const token = req.cookies?.refreshToken;
    const session = await this.refreshTokensRepo.findOne({ where: { userId } });

    if (session && token && (await argon2.verify(session.hashedToken, token))) {
      session.revoked = true;
      await this.refreshTokensRepo.save(session);
    }
  }

  private async revokeAllSessions(userId: string): Promise<void> {
    await this.refreshTokensRepo.update({ userId }, { revoked: true });
  }
}