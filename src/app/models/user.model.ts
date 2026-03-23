export type Role = 'ADMIN' | 'RESPONSABLE' | 'TECHNICIAN';

export interface User {
  id?: number;
  name: string;
  email: string;
  password?: string;
  role: Role;
  address?: string;
  idNumber?: string;
  profilePicture?: string;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  profilePicture?: string;
  token: string;
}
