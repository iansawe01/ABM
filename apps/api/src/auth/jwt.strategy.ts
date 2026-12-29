import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import jwksRsa from 'jwks-rsa';
import { ExtractJwt, Strategy, SecretOrKeyProvider } from 'passport-jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountEntity } from '../database/entities/account.entity';

interface TokenPayload {
  sub?: unknown;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
  ) {
    const issuer = config.get<string>('AUTH_ISSUER');
    const audience = config.get<string>('AUTH_AUDIENCE');
    const jwksUri = config.get<string>('AUTH_JWKS_URI');
    const isConfigured = Boolean(issuer && audience && jwksUri);

    const secretOrKeyProvider: SecretOrKeyProvider = isConfigured
      ? jwksRsa.passportJwtSecret({
          cache: true,
          rateLimit: true,
          jwksRequestsPerMinute: 5,
          jwksUri: jwksUri!,
        })
      : (_request, _rawJwt, done) =>
          done(new Error('JWT authentication is not configured.'));

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKeyProvider,
      issuer,
      audience,
      algorithms: ['RS256', 'ES256'],
    });
  }

  async validate(payload: TokenPayload): Promise<AccountEntity> {
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new UnauthorizedException('Token subject is missing.');
    }

    const account = await this.accounts.findOneBy({
      subject: payload.sub,
      state: 'active',
    });

    if (!account) {
      throw new UnauthorizedException('Account is not active.');
    }

    return account;
  }
}
