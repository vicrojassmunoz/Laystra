// Copia de backend/app/schemas/auth.py.
export type User = { id: number; username: string };

export type SignedIn = { token: string; user: User };
