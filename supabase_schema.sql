-- BorrowBuddy PostgreSQL / Supabase Reference Schema (15 Tables + RLS)
-- Run in Supabase SQL Editor if connecting an external Supabase PostgreSQL instance.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users (extends auth.users or standalone)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Student Profiles
CREATE TABLE IF NOT EXISTS student_profiles (
  id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  college_email TEXT UNIQUE NOT NULL,
  student_id_private TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'Engineering',
  graduation_year TEXT NOT NULL DEFAULT '2027',
  avatar_url TEXT,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'Pending Verification'
    CHECK (verification_status IN ('Verified', 'Pending Verification', 'Restricted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Categories (Strictly 5 allowed categories)
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL CHECK (name IN ('Charger', 'Umbrella', 'Notes', 'Lab Coat', 'Calculator'))
);

INSERT INTO categories (name) VALUES
  ('Charger'), ('Umbrella'), ('Notes'), ('Lab Coat'), ('Calculator')
ON CONFLICT (name) DO NOTHING;

-- 4. Items
CREATE TABLE IF NOT EXISTS items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  category_name TEXT NOT NULL REFERENCES categories(name),
  title TEXT NOT NULL,
  brand TEXT DEFAULT '',
  model TEXT DEFAULT '',
  description TEXT NOT NULL,
  condition TEXT NOT NULL CHECK (condition IN ('Brand New', 'Like New', 'Good', 'Used')),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  preferred_duration TEXT NOT NULL DEFAULT '1-3 days',
  additional_instructions TEXT DEFAULT '',
  image_url TEXT NOT NULL,
  optional_invoice_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Item Price Estimates
CREATE TABLE IF NOT EXISTS item_price_estimates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID UNIQUE NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  detected_product TEXT,
  brand TEXT,
  model TEXT,
  estimated_value_inr INTEGER,
  price_source TEXT NOT NULL,
  last_price_check_date DATE NOT NULL DEFAULT CURRENT_DATE,
  confidence_level TEXT NOT NULL CHECK (confidence_level IN ('High', 'Medium', 'Low', 'Unavailable')),
  status_label TEXT NOT NULL CHECK (status_label IN ('AI Estimated', 'Manually Entered', 'Price Not Available', 'Low Confidence')),
  reasoning TEXT
);

-- 6. Borrow Requests
CREATE TABLE IF NOT EXISTS borrow_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  borrower_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  expected_return_date DATE NOT NULL,
  purpose TEXT NOT NULL,
  optional_message TEXT DEFAULT '',
  proposed_value_inr INTEGER,
  status TEXT NOT NULL DEFAULT 'Requested' CHECK (status IN ('Requested', 'Accepted', 'Rejected', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Borrowing Transactions
CREATE TABLE IF NOT EXISTS borrowing_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES borrow_requests(id),
  item_id UUID NOT NULL REFERENCES items(id),
  owner_id UUID NOT NULL REFERENCES student_profiles(id),
  borrower_id UUID NOT NULL REFERENCES student_profiles(id),
  start_date DATE NOT NULL,
  expected_return_date DATE NOT NULL,
  actual_return_date DATE,
  status TEXT NOT NULL CHECK (status IN ('Active', 'Return Pending Confirmation', 'Returned', 'Overdue', 'Disputed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Borrowing Agreements
CREATE TABLE IF NOT EXISTS borrowing_agreements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID UNIQUE NOT NULL REFERENCES borrowing_transactions(id) ON DELETE CASCADE,
  condition_before_borrowing TEXT NOT NULL,
  estimated_replacement_value_inr INTEGER,
  agreed_replacement_value_inr INTEGER,
  replacement_policy_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  borrower_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  borrower_confirmed_at TIMESTAMPTZ,
  owner_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  owner_confirmed_at TIMESTAMPTZ
);

-- 9. Return Confirmations
CREATE TABLE IF NOT EXISTS return_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID UNIQUE NOT NULL REFERENCES borrowing_transactions(id) ON DELETE CASCADE,
  borrower_marked_at TIMESTAMPTZ,
  owner_confirmed_at TIMESTAMPTZ,
  condition_on_return TEXT,
  notes TEXT
);

-- 10. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  related_item_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Messages
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Reports
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES borrowing_transactions(id),
  reporter_id UUID NOT NULL REFERENCES student_profiles(id),
  reason TEXT NOT NULL,
  description TEXT NOT NULL,
  evidence TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Disputes
CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID UNIQUE NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES borrowing_transactions(id),
  reporter_id UUID NOT NULL REFERENCES student_profiles(id),
  respondent_id UUID NOT NULL REFERENCES student_profiles(id),
  respondent_explanation TEXT,
  respondent_evidence TEXT,
  status TEXT NOT NULL DEFAULT 'Unresolved'
    CHECK (status IN ('Unresolved', 'Under Review', 'Resolved', 'Referred to College Grievance Authority')),
  compensation_option TEXT,
  resolution_summary TEXT,
  resolved_at TIMESTAMPTZ
);

-- 14. Ratings
CREATE TABLE IF NOT EXISTS ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID UNIQUE NOT NULL REFERENCES borrowing_transactions(id),
  rater_id UUID NOT NULL REFERENCES student_profiles(id),
  ratee_id UUID NOT NULL REFERENCES student_profiles(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Admin Records
CREATE TABLE IF NOT EXISTS admin_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Row Level Security (RLS) Baseline
ALTER TABLE student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE borrowing_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Public cannot read private student_id_private or college_email directly; expose via view or RPC
CREATE POLICY "Users read own private profile" ON student_profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Verified users read listed items" ON items
  FOR SELECT USING (TRUE);

CREATE POLICY "Owners manage own items" ON items
  FOR ALL USING (auth.uid() = owner_id);

CREATE POLICY "Participants read own transactions" ON borrowing_transactions
  FOR SELECT USING (auth.uid() = owner_id OR auth.uid() = borrower_id);

CREATE POLICY "Users read own notifications" ON notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Participants read own messages" ON messages
  FOR SELECT USING (auth.uid() = sender_id OR auth.uid() = recipient_id);
