import type { Role } from "../domain/user";

export type LoginInput = {
  email: string;
  password: string;
};

export type StoredUser = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
};

export type LoginResult = {
  id: string;
  name: string;
  email: string;
  role: Role;
};
