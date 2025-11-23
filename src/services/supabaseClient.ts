import { createClient } from '@supabase/supabase-js';
import { Student, Seat, FeeTransaction } from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface DBStudent {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  parent_name: string;
  parent_mobile: string;
  address: string | null;
  vehicle_number: string | null;
  photo: string | null;
  seat_number: number | null;
  registration_date: string;
  fee_expiry_date: string;
  last_fee_payment: string | null;
  status: 'active' | 'inactive' | 'expired';
  payment_mode: 'online' | 'offline' | null;
  total_fees_paid: number;
  created_at: string;
  updated_at: string;
}

export interface DBSeat {
  number: number;
  is_occupied: boolean;
  student_id: string | null;
  student_name: string | null;
  assigned_date: string | null;
  updated_at: string;
}

export interface DBTransaction {
  id: string;
  student_id: string;
  student_name: string;
  amount: number;
  payment_mode: 'online' | 'offline';
  payment_method: string;
  transaction_date: string;
  expiry_date: string;
  receipt_number: string;
  created_at: string;
}

export interface DBActivityLog {
  id: string;
  type: 'registration' | 'payment' | 'seat_assignment' | 'reminder' | 'fee_payment';
  message: string;
  student_id: string | null;
  student_name: string | null;
  created_at: string;
}

export interface DBNotificationLog {
  id: string;
  student_id: string;
  student_name: string;
  mobile: string;
  type: 'welcome' | 'fee_confirmation' | 'fee_reminder' | 'goodbye' | 'custom';
  message: string;
  method: string;
  sent_at: string;
}

export const mapDBStudentToStudent = (dbStudent: DBStudent): Student => ({
  id: dbStudent.id,
  name: dbStudent.name,
  mobile: dbStudent.mobile,
  email: dbStudent.email || undefined,
  parentName: dbStudent.parent_name,
  parentMobile: dbStudent.parent_mobile,
  address: dbStudent.address || undefined,
  vehicleNumber: dbStudent.vehicle_number || undefined,
  photo: dbStudent.photo || undefined,
  seatNumber: dbStudent.seat_number || undefined,
  registrationDate: dbStudent.registration_date,
  feeExpiryDate: dbStudent.fee_expiry_date,
  lastFeePayment: dbStudent.last_fee_payment || undefined,
  status: dbStudent.status,
  paymentMode: dbStudent.payment_mode || undefined,
  totalFeesPaid: Number(dbStudent.total_fees_paid),
});

export const mapStudentToDBStudent = (student: Omit<Student, 'id'>): Omit<DBStudent, 'id' | 'created_at' | 'updated_at'> => ({
  name: student.name,
  mobile: student.mobile,
  email: student.email || null,
  parent_name: student.parentName,
  parent_mobile: student.parentMobile,
  address: student.address || null,
  vehicle_number: student.vehicleNumber || null,
  photo: student.photo || null,
  seat_number: student.seatNumber || null,
  registration_date: student.registrationDate,
  fee_expiry_date: student.feeExpiryDate,
  last_fee_payment: student.lastFeePayment || null,
  status: student.status,
  payment_mode: student.paymentMode || null,
  total_fees_paid: student.totalFeesPaid,
});

export const mapDBSeatToSeat = (dbSeat: DBSeat): Seat => ({
  number: dbSeat.number,
  isOccupied: dbSeat.is_occupied,
  studentId: dbSeat.student_id || undefined,
  studentName: dbSeat.student_name || undefined,
  assignedDate: dbSeat.assigned_date || undefined,
});

export const mapDBTransactionToTransaction = (dbTransaction: DBTransaction): FeeTransaction => ({
  id: dbTransaction.id,
  studentId: dbTransaction.student_id,
  studentName: dbTransaction.student_name,
  amount: Number(dbTransaction.amount),
  paymentMode: dbTransaction.payment_mode,
  paymentMethod: dbTransaction.payment_method,
  transactionDate: dbTransaction.transaction_date,
  expiryDate: dbTransaction.expiry_date,
  receiptNumber: dbTransaction.receipt_number,
});
