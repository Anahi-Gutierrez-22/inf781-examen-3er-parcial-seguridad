import { Controller, Post, Get, Req, UseGuards, Res, Body, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Response, Request } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dtos/register.dto';
import { LoginDto } from './dtos/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken } = await this.authService.register(dto, req);
    const cookieOptions = this.authService.setRefreshTokenCookie(refreshToken);
    res.cookie(cookieOptions.name, cookieOptions.value, cookieOptions);
    return { accessToken };
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken } = await this.authService.login(dto, req);
    const cookieOptions = this.authService.setRefreshTokenCookie(refreshToken);
    res.cookie(cookieOptions.name, cookieOptions.value, cookieOptions);
    return { accessToken };
  }

  @Post('refresh')
  @UseGuards(AuthGuard('jwt-refresh'))
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!req.user) throw new UnauthorizedException('Usuario no autenticado');
    const { accessToken, refreshToken } = await this.authService.refresh(req.user, req);
    const cookieOptions = this.authService.setRefreshTokenCookie(refreshToken);
    res.cookie(cookieOptions.name, cookieOptions.value, cookieOptions);
    return { accessToken };
  }

  @Get('me')
  @UseGuards(AuthGuard('jwt-access'))
  getMe(@Req() req: Request) {
    if (!req.user) throw new UnauthorizedException('Usuario no autenticado');
    return this.authService.getMe(req.user['id']);
  }

  @Post('logout')
  @UseGuards(AuthGuard('jwt-refresh'))
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!req.user) throw new UnauthorizedException('Usuario no autenticado');
    await this.authService.logout(req.user['id'], req);
    res.clearCookie('refreshToken', { path: '/auth' });
    return { message: 'Sesión cerrada correctamente' };
  }
}