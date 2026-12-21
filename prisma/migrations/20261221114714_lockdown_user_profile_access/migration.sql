-- User and profile data are accessed through the trusted NestJS/Prisma API only.
-- Deny direct PostgREST access to phone numbers, addresses, and postal codes.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.users, public.user_profiles FROM anon, authenticated;
