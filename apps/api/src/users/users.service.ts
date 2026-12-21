import { Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '@prisma/client';
import { RbacService } from '../rbac/rbac.service';
import { PrismaService } from '../prisma/prisma.service';

function normalizeIranianDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

export interface MeResponse {
  id: number;
  phone: string;
  fullName: string | null;
  avatarUrl: string | null;
  cityId: number | null;
  hasSelectedCity: boolean;
  address: string | null;
  postalCode: string | null;
  status: string;
  roles: string[];
  createdAt: Date;
}

/** Public card shown when tapping a username/avatar on the wall. */
export interface PublicProfile {
  id: number;
  fullName: string | null;
  avatarUrl: string | null;
  cityName: string | null;
  memberSince: Date;
  isSelf: boolean;
}

export interface UpdateProfileDto {
  fullName?: string;
  avatarUrl?: string;
  /** First-run city selection (Phase 3): an active city id. */
  cityId?: number;
  address?: string;
  postalCode?: string;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbac: RbacService,
  ) {}

  async getMe(user: User): Promise<MeResponse> {
    const [roles, profile] = await Promise.all([
      this.rbac.getRoles(user.id),
      this.prisma.userProfile.findUnique({
        where: { userId: user.id },
        select: { address: true, postalCode: true },
      }),
    ]);
    return {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      cityId: user.cityId,
      hasSelectedCity: user.cityId !== null,
      address: profile?.address ?? null,
      postalCode: profile?.postalCode ?? null,
      status: user.status,
      roles,
      createdAt: user.createdAt,
    };
  }

  /** Public profile card — wall username tap → start a private chat. */
  async getPublicProfile(viewer: User, id: number): Promise<PublicProfile> {
    const found = await this.prisma.user.findFirst({
      where: { id, status: 'ACTIVE' },
      select: {
        id: true,
        fullName: true,
        avatarUrl: true,
        createdAt: true,
        city: { select: { name: true } },
      },
    });
    if (!found) throw new NotFoundException('کاربر یافت نشد');
    return {
      id: found.id,
      fullName: found.fullName,
      avatarUrl: found.avatarUrl,
      cityName: found.city?.name ?? null,
      memberSince: found.createdAt,
      isSelf: found.id === viewer.id,
    };
  }

  async updateMe(user: User, dto: UpdateProfileDto): Promise<MeResponse> {
    const data: { fullName?: string; avatarUrl?: string; cityId?: number } = {};
    if (dto.fullName !== undefined) data.fullName = dto.fullName;
    if (dto.avatarUrl !== undefined) data.avatarUrl = dto.avatarUrl;
    if (dto.cityId !== undefined) {
      // Only active cities of active provinces are selectable.
      const city = await this.prisma.city.findFirst({
        where: { id: dto.cityId, isActive: true, province: { isActive: true } },
        select: { id: true },
      });
      if (!city) throw new NotFoundException('شهر انتخاب‌شده یافت نشد');
      data.cityId = city.id;
    }

    const postalCode = typeof dto.postalCode === 'string'
      ? normalizeIranianDigits(dto.postalCode)
      : undefined;
    if (dto.address !== undefined || postalCode !== undefined) {
      await this.prisma.userProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          address: dto.address?.trim() || null,
          postalCode: postalCode ?? null,
        },
        update: {
          ...(dto.address !== undefined ? { address: dto.address.trim() || null } : {}),
          ...(postalCode !== undefined ? { postalCode } : {}),
        },
      });
    }

    const updated = Object.keys(data).length
      ? await this.prisma.user.update({ where: { id: user.id }, data })
      : user;

    return this.getMe(updated);
  }
}
