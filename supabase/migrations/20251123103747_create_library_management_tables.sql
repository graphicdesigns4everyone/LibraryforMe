/*
  # Library Management System Database Schema

  ## Overview
  This migration creates the core database structure for a library management system
  that allows multiple library owners to share and manage student data centrally.

  ## New Tables
  
  ### `students`
  Stores all student information including personal details, contact info, and fee status
  - `id` (uuid, primary key) - Unique student identifier
  - `name` (text) - Student's full name
  - `mobile` (text) - Student's mobile number (10 digits)
  - `email` (text, optional) - Student's email address
  - `parent_name` (text) - Parent/guardian's name
  - `parent_mobile` (text) - Parent/guardian's mobile number
  - `address` (text, optional) - Student's residential address
  - `vehicle_number` (text, optional) - Vehicle registration number
  - `photo` (text, optional) - Photo URL or description
  - `seat_number` (integer, optional) - Assigned seat number (1-102)
  - `registration_date` (date) - Date of registration
  - `fee_expiry_date` (date) - When the current fee period expires
  - `last_fee_payment` (date, optional) - Date of last payment
  - `status` (text) - Status: active, inactive, or expired
  - `payment_mode` (text, optional) - online or offline
  - `total_fees_paid` (numeric) - Total amount paid to date
  - `created_at` (timestamptz) - Record creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### `seats`
  Tracks the 102 library seats and their occupancy status
  - `number` (integer, primary key) - Seat number (1-102)
  - `is_occupied` (boolean) - Whether seat is currently occupied
  - `student_id` (uuid, optional) - ID of student occupying the seat
  - `student_name` (text, optional) - Name of student (for quick reference)
  - `assigned_date` (date, optional) - When seat was assigned
  - `updated_at` (timestamptz) - Last update timestamp

  ### `fee_transactions`
  Records all fee payment transactions
  - `id` (uuid, primary key) - Unique transaction identifier
  - `student_id` (uuid) - References students table
  - `student_name` (text) - Student name (denormalized for reporting)
  - `amount` (numeric) - Payment amount
  - `payment_mode` (text) - online or offline
  - `payment_method` (text) - UPI, Cash, Card, Net Banking, etc.
  - `transaction_date` (date) - Date of transaction
  - `expiry_date` (date) - New fee expiry date after this payment
  - `receipt_number` (text) - Unique receipt identifier
  - `created_at` (timestamptz) - Record creation timestamp

  ### `activity_logs`
  Tracks all system activities for audit trail
  - `id` (uuid, primary key) - Unique log identifier
  - `type` (text) - Activity type: registration, payment, seat_assignment, reminder
  - `message` (text) - Activity description
  - `student_id` (uuid, optional) - Related student ID
  - `student_name` (text, optional) - Related student name
  - `created_at` (timestamptz) - When activity occurred

  ### `notification_logs`
  Records all notifications sent to students/parents
  - `id` (uuid, primary key) - Unique notification identifier
  - `student_id` (uuid) - References students table
  - `student_name` (text) - Student name
  - `mobile` (text) - Mobile number where notification was sent
  - `type` (text) - Notification type: welcome, fee_confirmation, fee_reminder, goodbye, custom
  - `message` (text) - Notification content
  - `method` (text) - Delivery method (whatsapp_redirect, sms, email)
  - `sent_at` (timestamptz) - When notification was sent

  ## Security
  - Row Level Security (RLS) enabled on all tables
  - Authenticated users can read all records (shared data model)
  - Authenticated users can insert/update/delete records
  - Public access is completely blocked

  ## Important Notes
  1. Student data is shared across all library owners
  2. Mobile numbers must be exactly 10 digits
  3. Seat numbers range from 1 to 102
  4. Fee dates should be properly managed to avoid expiry
  5. All monetary values use numeric type for precision
*/

-- Create students table
CREATE TABLE IF NOT EXISTS students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  mobile text NOT NULL,
  email text,
  parent_name text NOT NULL,
  parent_mobile text NOT NULL,
  address text,
  vehicle_number text,
  photo text,
  seat_number integer CHECK (seat_number >= 1 AND seat_number <= 102),
  registration_date date NOT NULL DEFAULT CURRENT_DATE,
  fee_expiry_date date NOT NULL,
  last_fee_payment date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'expired')),
  payment_mode text CHECK (payment_mode IN ('online', 'offline')),
  total_fees_paid numeric DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create seats table
CREATE TABLE IF NOT EXISTS seats (
  number integer PRIMARY KEY CHECK (number >= 1 AND number <= 102),
  is_occupied boolean DEFAULT false,
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  student_name text,
  assigned_date date,
  updated_at timestamptz DEFAULT now()
);

-- Create fee_transactions table
CREATE TABLE IF NOT EXISTS fee_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  student_name text NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  payment_mode text NOT NULL CHECK (payment_mode IN ('online', 'offline')),
  payment_method text NOT NULL,
  transaction_date date NOT NULL DEFAULT CURRENT_DATE,
  expiry_date date NOT NULL,
  receipt_number text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create activity_logs table
CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('registration', 'payment', 'seat_assignment', 'reminder', 'fee_payment')),
  message text NOT NULL,
  student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  student_name text,
  created_at timestamptz DEFAULT now()
);

-- Create notification_logs table
CREATE TABLE IF NOT EXISTS notification_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  student_name text NOT NULL,
  mobile text NOT NULL,
  type text NOT NULL CHECK (type IN ('welcome', 'fee_confirmation', 'fee_reminder', 'goodbye', 'custom')),
  message text NOT NULL,
  method text DEFAULT 'whatsapp_redirect',
  sent_at timestamptz DEFAULT now()
);

-- Initialize all 102 seats
DO $$
BEGIN
  FOR i IN 1..102 LOOP
    INSERT INTO seats (number, is_occupied)
    VALUES (i, false)
    ON CONFLICT (number) DO NOTHING;
  END LOOP;
END $$;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_students_mobile ON students(mobile);
CREATE INDEX IF NOT EXISTS idx_students_status ON students(status);
CREATE INDEX IF NOT EXISTS idx_students_seat_number ON students(seat_number);
CREATE INDEX IF NOT EXISTS idx_students_fee_expiry ON students(fee_expiry_date);
CREATE INDEX IF NOT EXISTS idx_seats_student_id ON seats(student_id);
CREATE INDEX IF NOT EXISTS idx_transactions_student_id ON fee_transactions(student_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON fee_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_logs_student ON notification_logs(student_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
DROP TRIGGER IF EXISTS update_students_updated_at ON students;
CREATE TRIGGER update_students_updated_at
  BEFORE UPDATE ON students
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_seats_updated_at ON seats;
CREATE TRIGGER update_seats_updated_at
  BEFORE UPDATE ON seats
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE seats ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for students table
CREATE POLICY "Authenticated users can view all students"
  ON students FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert students"
  ON students FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update students"
  ON students FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete students"
  ON students FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for seats table
CREATE POLICY "Authenticated users can view all seats"
  ON seats FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can update seats"
  ON seats FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for fee_transactions table
CREATE POLICY "Authenticated users can view all transactions"
  ON fee_transactions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert transactions"
  ON fee_transactions FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update transactions"
  ON fee_transactions FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete transactions"
  ON fee_transactions FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for activity_logs table
CREATE POLICY "Authenticated users can view all activity logs"
  ON activity_logs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert activity logs"
  ON activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- RLS Policies for notification_logs table
CREATE POLICY "Authenticated users can view all notification logs"
  ON notification_logs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert notification logs"
  ON notification_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);