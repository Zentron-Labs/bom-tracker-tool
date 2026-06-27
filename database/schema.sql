-- Run this SQL in your Supabase SQL Editor (https://supabase.com -> SQL Editor)

-- 1. Profiles table (extends Supabase Auth)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'worker' CHECK (role IN ('worker', 'manager')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. BOMs table
CREATE TABLE IF NOT EXISTS boms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  hash TEXT NOT NULL,
  uploaded_by UUID REFERENCES profiles(id),
  total_parts INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Parts table
CREATE TABLE IF NOT EXISTS parts (
  id BIGSERIAL,
  bom_id UUID NOT NULL REFERENCES boms(id) ON DELETE CASCADE,
  part_number TEXT NOT NULL,
  description TEXT DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1,
  assembled_quantity INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Assembled')),
  full_assembly TEXT DEFAULT '',
  sub_assembly TEXT DEFAULT '',
  mini_sub_assembly TEXT DEFAULT '',
  last_updated_by UUID REFERENCES profiles(id),
  last_updated_at TIMESTAMPTZ,
  PRIMARY KEY (bom_id, part_number, sub_assembly)
);

-- 4. Progress logs (audit trail)
CREATE TABLE IF NOT EXISTS progress_logs (
  id BIGSERIAL PRIMARY KEY,
  bom_id UUID NOT NULL REFERENCES boms(id) ON DELETE CASCADE,
  part_number TEXT NOT NULL,
  sub_assembly TEXT DEFAULT '',
  user_id UUID REFERENCES profiles(id),
  old_status TEXT,
  new_status TEXT,
  old_quantity INTEGER DEFAULT 0,
  new_quantity INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE boms ENABLE ROW LEVEL SECURITY;
ALTER TABLE parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE progress_logs ENABLE ROW LEVEL SECURITY;

-- Policies: authenticated users can read all data
CREATE POLICY "Anyone authenticated can read profiles"
  ON profiles FOR SELECT TO authenticated USING (true);

CREATE POLICY "Anyone authenticated can read boms"
  ON boms FOR SELECT TO authenticated USING (true);

CREATE POLICY "Anyone authenticated can read parts"
  ON parts FOR SELECT TO authenticated USING (true);

CREATE POLICY "Anyone authenticated can read progress_logs"
  ON progress_logs FOR SELECT TO authenticated USING (true);

-- Policies: authenticated users can insert/update
CREATE POLICY "Users can insert their own profile"
  ON profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

CREATE POLICY "Users can insert boms"
  ON boms FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Users can insert parts"
  ON parts FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Users can insert progress_logs"
  ON progress_logs FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Users can update parts"
  ON parts FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- Enable realtime (for live updates)
ALTER publication supabase_realtime ADD TABLE parts;
ALTER publication supabase_realtime ADD TABLE progress_logs;

-- Function: auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, display_name, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'username',
    NEW.raw_user_meta_data->>'display_name',
    COALESCE(NEW.raw_user_meta_data->>'role', 'worker')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: run on auth.users insert
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
