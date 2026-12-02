import { Body, Controller, Get, Header, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, SessionUser } from './current-user.decorator.js';
import { AuthService } from './auth.service.js';
import { GoogleCredentialDto } from './dto/google-credential.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

const SESSION_COOKIE = 'i_lost_session';
const SESSION_MAX_AGE = 12 * 60 * 60 * 1000;

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'none' as const,
    path: '/',
    maxAge: SESSION_MAX_AGE,
  };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('google')
  async signInWithGoogle(
    @Body() data: GoogleCredentialDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.signInWithGoogle(data);
    response.cookie(SESSION_COOKIE, result.sessionToken, cookieOptions());
    return { user: result.user };
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard)
  getCurrentUser(@CurrentUser() user: SessionUser) {
    return user;
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(SESSION_COOKIE, cookieOptions());
    return { status: 'ok' };
  }
}
