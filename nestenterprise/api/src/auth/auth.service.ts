import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthLoginDTO, AuthRegisterDTO } from './dto/authDTO';
import { PrismaService } from 'src/prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(user: AuthRegisterDTO) {
    const passwordRegex = /^(?=.*[A-Z]).{6,}$/;

    if (!passwordRegex.test(user.password)) {
      throw new UnauthorizedException(
        'A senha deve ter no mínimo 6 caracteres e 1 letra maiúscula',
      );
    }

    const userExists = await this.prisma.user.findUnique({
      where: { email: user.email },
    });

    if (userExists) {
      throw new UnauthorizedException('Usuário já existe');
    }

    const hashPassword = await bcrypt.hash(user.password, 10);

    const userCriado = await this.prisma.user.create({
      data: {
        name: user.name,
        email: user.email,
        password: hashPassword,
      },
    });

    const payload = {
      sub: userCriado.id,
      email: userCriado.email,
    };

    const accessToken = this.jwtService.sign(payload);

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get('JWT_REFRESH_SECRET'),
      expiresIn: this.configService.get('JWT_REFRESH_EXPIRES'),
    });

    const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);

    await this.prisma.user.update({
      where: { id: userCriado.id },
      data: { refreshToken: hashedRefreshToken },
    });

    return {
      message: 'Cadastro realizado com sucesso',
      accessToken,
      refreshToken,
      user: {
        id: userCriado.id,
        name: userCriado.name,
        email: userCriado.email,
      },
    };
  }

  async login(user: AuthLoginDTO) {
    const userExists = await this.prisma.user.findUnique({
      where: { email: user.email },
    });

    if (!userExists) {
      throw new UnauthorizedException('Email ou senha inválidos');
    }

    const passwordCompare = await bcrypt.compare(
      user.password,
      userExists.password,
    );

    if (!passwordCompare) {
      throw new UnauthorizedException('Email ou senha inválidos');
    }

    const payload = {
      sub: userExists.id,
      email: userExists.email,
    };

    const accessToken = this.jwtService.sign(payload);

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get('JWT_REFRESH_SECRET'),
      expiresIn: this.configService.get('JWT_REFRESH_EXPIRES'),
    });

    const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);

    await this.prisma.user.update({
      where: { id: userExists.id },
      data: { refreshToken: hashedRefreshToken },
    });

    return {
      message: 'Login bem-sucedido',
      accessToken,
      refreshToken,
    };
  }

  async refresh(userId: string, refreshToken: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.refreshToken) {
      throw new UnauthorizedException('Acesso negado');
    }

    const isValid = await bcrypt.compare(refreshToken, user.refreshToken);

    if (!isValid) {
      throw new UnauthorizedException('Refresh token inválido');
    }

    const payload = {
      sub: user.id,
      email: user.email,
    };

    const newAccessToken = this.jwtService.sign(payload);

    return {
      accessToken: newAccessToken,
    };
  }
}
