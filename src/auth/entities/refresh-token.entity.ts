import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn } from 'typeorm';
import { User } from './user.entity';

@Entity()
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid')
  sessionId!: string;

  @Column()
  userId!: string;

  @Column()
  hashedToken!: string;

  @Column({ nullable: true })
  userAgent!: string;

  @Column({ default: false })
  revoked!: boolean;

  @Column()
  expiresAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => User, (user) => user.refreshTokens)
  user!: User;
}