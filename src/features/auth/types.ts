export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  googleLinked: boolean;
  hasPassword?: boolean;
};

export type AuthSessionResponse = {
  user: AuthUser;
};
