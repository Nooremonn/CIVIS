export type User = {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  token?: string;
};

export type SignupInput = {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
};