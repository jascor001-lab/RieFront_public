import axiosClient from './axiosClient';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface User {
  name: string;
  lastname: string;
  age: number;
  area?: string;
}

export interface LoginResponse {
  user: User;
  token?: string;
}

export const authService = {
  login: async (credentials: LoginRequest): Promise<LoginResponse> => {
    const { data } = await axiosClient.post<LoginResponse>('/login', credentials);
    return data;
  },
};
