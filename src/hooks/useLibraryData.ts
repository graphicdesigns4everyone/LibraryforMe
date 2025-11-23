import { useState, useEffect } from 'react';
import { Student, Seat, FeeTransaction, Notification, DashboardStats } from '../types';
import { fetchStudentsFromCSV } from '../services/csvService';
import { sendWhatsAppMessage, getFeeConfirmationMessage, logNotification } from '../services/notifications';
import {
  supabase,
  mapDBStudentToStudent,
  mapStudentToDBStudent,
  mapDBSeatToSeat,
  mapDBTransactionToTransaction,
  DBStudent,
  DBSeat,
  DBTransaction,
  DBActivityLog,
} from '../services/supabaseClient';

interface ActivityLog {
  id: string;
  type: 'registration' | 'payment' | 'seat_assignment' | 'reminder' | 'fee_payment';
  message: string;
  timestamp: string;
  studentName?: string;
}

export const useLibraryData = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [transactions, setTransactions] = useState<FeeTransaction[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);

      console.log('Loading data from Supabase...');

      const { data: studentsData, error: studentsError } = await supabase
        .from('students')
        .select('*')
        .order('created_at', { ascending: false });

      if (studentsError) {
        console.error('Error loading students:', studentsError);
        throw studentsError;
      }

      const { data: seatsData, error: seatsError } = await supabase
        .from('seats')
        .select('*')
        .order('number', { ascending: true });

      if (seatsError) {
        console.error('Error loading seats:', seatsError);
        throw seatsError;
      }

      const { data: transactionsData, error: transactionsError } = await supabase
        .from('fee_transactions')
        .select('*')
        .order('created_at', { ascending: false });

      if (transactionsError) {
        console.error('Error loading transactions:', transactionsError);
        throw transactionsError;
      }

      const { data: activityData, error: activityError } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (activityError) {
        console.error('Error loading activity logs:', activityError);
        throw activityError;
      }

      const mappedStudents = (studentsData || []).map(mapDBStudentToStudent);
      const mappedSeats = (seatsData || []).map(mapDBSeatToSeat);
      const mappedTransactions = (transactionsData || []).map(mapDBTransactionToTransaction);
      const mappedActivity = (activityData || []).map((log: DBActivityLog) => ({
        id: log.id,
        type: log.type,
        message: log.message,
        timestamp: log.created_at,
        studentName: log.student_name || undefined,
      }));

      setStudents(mappedStudents);
      setSeats(mappedSeats);
      setTransactions(mappedTransactions);
      setActivityLog(mappedActivity);

      console.log(`Loaded ${mappedStudents.length} students from Supabase`);

    } catch (error) {
      console.error('Error loading data from Supabase:', error);
      setError(error instanceof Error ? error.message : 'Failed to load data');

      setStudents([]);
      setSeats([]);
      setTransactions([]);
      setActivityLog([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const addActivity = async (activity: Omit<ActivityLog, 'id' | 'timestamp'>) => {
    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .insert({
          type: activity.type,
          message: activity.message,
          student_name: activity.studentName || null,
        })
        .select()
        .single();

      if (error) throw error;

      const newActivity: ActivityLog = {
        id: data.id,
        type: data.type,
        message: data.message,
        timestamp: data.created_at,
        studentName: data.student_name || undefined,
      };

      setActivityLog(prev => [newActivity, ...prev.slice(0, 49)]);
    } catch (error) {
      console.error('Error adding activity log:', error);
    }
  };

  const addStudent = async (studentData: Omit<Student, 'id'>) => {
    try {
      const dbStudent = mapStudentToDBStudent(studentData);

      const { data, error } = await supabase
        .from('students')
        .insert(dbStudent)
        .select()
        .single();

      if (error) throw error;

      const newStudent = mapDBStudentToStudent(data as DBStudent);
      setStudents(prev => [newStudent, ...prev]);

      await addActivity({
        type: 'registration',
        message: `New student ${newStudent.name} registered successfully`,
        studentName: newStudent.name,
      });

    } catch (error) {
      console.error('Error adding student:', error);
      throw error;
    }
  };

  const updateStudent = async (id: string, updates: Partial<Student>) => {
    try {
      const student = students.find(s => s.id === id);
      if (!student) return;

      const dbUpdates: any = {};
      if (updates.name !== undefined) dbUpdates.name = updates.name;
      if (updates.mobile !== undefined) dbUpdates.mobile = updates.mobile;
      if (updates.email !== undefined) dbUpdates.email = updates.email || null;
      if (updates.parentName !== undefined) dbUpdates.parent_name = updates.parentName;
      if (updates.parentMobile !== undefined) dbUpdates.parent_mobile = updates.parentMobile;
      if (updates.address !== undefined) dbUpdates.address = updates.address || null;
      if (updates.vehicleNumber !== undefined) dbUpdates.vehicle_number = updates.vehicleNumber || null;
      if (updates.photo !== undefined) dbUpdates.photo = updates.photo || null;
      if (updates.seatNumber !== undefined) dbUpdates.seat_number = updates.seatNumber || null;
      if (updates.registrationDate !== undefined) dbUpdates.registration_date = updates.registrationDate;
      if (updates.feeExpiryDate !== undefined) dbUpdates.fee_expiry_date = updates.feeExpiryDate;
      if (updates.lastFeePayment !== undefined) dbUpdates.last_fee_payment = updates.lastFeePayment || null;
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.paymentMode !== undefined) dbUpdates.payment_mode = updates.paymentMode || null;
      if (updates.totalFeesPaid !== undefined) dbUpdates.total_fees_paid = updates.totalFeesPaid;

      const { data, error } = await supabase
        .from('students')
        .update(dbUpdates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      const updatedStudent = mapDBStudentToStudent(data as DBStudent);
      setStudents(prev => prev.map(s => s.id === id ? updatedStudent : s));

      if (updates.status && updates.status !== student.status) {
        await addActivity({
          type: 'registration',
          message: `Student ${student.name} status changed to ${updates.status}`,
          studentName: student.name,
        });
      }

    } catch (error) {
      console.error('Error updating student:', error);
      throw error;
    }
  };

  const deleteStudent = async (id: string) => {
    try {
      const student = students.find(s => s.id === id);
      if (!student) return;

      if (student.seatNumber) {
        await releaseSeat(student.seatNumber);
      }

      const { error } = await supabase
        .from('students')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setStudents(prev => prev.filter(s => s.id !== id));

      await addActivity({
        type: 'registration',
        message: `Student ${student.name} removed from system`,
        studentName: student.name,
      });
    } catch (error) {
      console.error('Error deleting student:', error);
      throw error;
    }
  };

  const assignSeat = async (seatNumber: number, studentId: string) => {
    try {
      const student = students.find(s => s.id === studentId);
      if (!student) return;

      const assignedDate = new Date().toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('seats')
        .update({
          is_occupied: true,
          student_id: studentId,
          student_name: student.name,
          assigned_date: assignedDate,
        })
        .eq('number', seatNumber)
        .select()
        .single();

      if (error) throw error;

      const updatedSeat = mapDBSeatToSeat(data as DBSeat);
      setSeats(prev => prev.map(s => s.number === seatNumber ? updatedSeat : s));

      await updateStudent(studentId, { seatNumber });

      await addActivity({
        type: 'seat_assignment',
        message: `Seat ${seatNumber} assigned to ${student.name}`,
        studentName: student.name,
      });
    } catch (error) {
      console.error('Error assigning seat:', error);
      throw error;
    }
  };

  const releaseSeat = async (seatNumber: number) => {
    try {
      const seat = seats.find(s => s.number === seatNumber);
      if (!seat?.studentId) return;

      const { data, error } = await supabase
        .from('seats')
        .update({
          is_occupied: false,
          student_id: null,
          student_name: null,
          assigned_date: null,
        })
        .eq('number', seatNumber)
        .select()
        .single();

      if (error) throw error;

      const updatedSeat = mapDBSeatToSeat(data as DBSeat);
      setSeats(prev => prev.map(s => s.number === seatNumber ? updatedSeat : s));

      await updateStudent(seat.studentId, { seatNumber: undefined });

      const student = students.find(s => s.id === seat.studentId);
      if (student) {
        await addActivity({
          type: 'seat_assignment',
          message: `Seat ${seatNumber} released from ${student.name}`,
          studentName: student.name,
        });
      }
    } catch (error) {
      console.error('Error releasing seat:', error);
      throw error;
    }
  };

  const addTransaction = async (transactionData: Omit<FeeTransaction, 'id' | 'receiptNumber'>) => {
    try {
      const { data: lastTransaction } = await supabase
        .from('fee_transactions')
        .select('receipt_number')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      let receiptNumber = 'RCP001';
      if (lastTransaction?.receipt_number) {
        const lastNumber = parseInt(lastTransaction.receipt_number.replace('RCP', ''));
        receiptNumber = `RCP${String(lastNumber + 1).padStart(3, '0')}`;
      }

      const { data, error } = await supabase
        .from('fee_transactions')
        .insert({
          student_id: transactionData.studentId,
          student_name: transactionData.studentName,
          amount: transactionData.amount,
          payment_mode: transactionData.paymentMode,
          payment_method: transactionData.paymentMethod,
          transaction_date: transactionData.transactionDate,
          expiry_date: transactionData.expiryDate,
          receipt_number: receiptNumber,
        })
        .select()
        .single();

      if (error) throw error;

      const newTransaction = mapDBTransactionToTransaction(data as DBTransaction);
      setTransactions(prev => [newTransaction, ...prev]);

      const student = students.find(s => s.id === transactionData.studentId);
      const updatedTotalFees = (student?.totalFeesPaid || 0) + transactionData.amount;

      await updateStudent(transactionData.studentId, {
        feeExpiryDate: transactionData.expiryDate,
        lastFeePayment: transactionData.transactionDate,
        paymentMode: transactionData.paymentMode,
        totalFeesPaid: updatedTotalFees,
      });

      await addActivity({
        type: 'payment',
        message: `Fee payment of ₹${transactionData.amount} received from ${transactionData.studentName}`,
        studentName: transactionData.studentName,
      });

      if (student) {
        try {
          const message = getFeeConfirmationMessage(
            student.name,
            transactionData.amount,
            new Date(transactionData.expiryDate).toLocaleDateString('en-IN')
          );
          sendWhatsAppMessage(student.mobile, message);
          logNotification(student.id, student.name, student.mobile, 'fee_confirmation', message);
        } catch (error) {
          console.error('Error sending fee confirmation WhatsApp message:', error);
        }
      }
    } catch (error) {
      console.error('Error adding transaction:', error);
      throw error;
    }
  };

  const getDashboardStats = (): DashboardStats => {
    const activeStudents = students.filter(s => s.status === 'active').length;
    const occupiedSeats = seats.filter(s => s.isOccupied).length;
    const currentMonth = new Date().toISOString().slice(0, 7);
    const monthlyTransactions = transactions.filter(t => t.transactionDate.startsWith(currentMonth));
    const monthlyRevenue = monthlyTransactions.reduce((sum, t) => sum + t.amount, 0);

    const today = new Date().toISOString().split('T')[0];
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const expiringToday = students.filter(s => s.feeExpiryDate === today).length;
    const expiringThisWeek = students.filter(s => s.feeExpiryDate <= nextWeek && s.feeExpiryDate >= today).length;
    const pendingFees = students.filter(s => new Date(s.feeExpiryDate) < new Date()).length;

    return {
      totalStudents: students.length,
      activeStudents,
      occupiedSeats,
      availableSeats: 102 - occupiedSeats,
      monthlyRevenue,
      pendingFees,
      expiringToday,
      expiringThisWeek,
    };
  };

  const getRecentActivity = (limit: number = 10) => {
    return activityLog
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit)
      .map(activity => ({
        id: activity.id,
        type: activity.type,
        message: activity.message,
        timestamp: new Date(activity.timestamp).toLocaleString('en-IN'),
        studentName: activity.studentName,
      }));
  };

  return {
    students,
    seats,
    transactions,
    notifications,
    activityLog,
    isLoading,
    addStudent,
    updateStudent,
    deleteStudent,
    assignSeat,
    releaseSeat,
    addTransaction,
    getDashboardStats,
    getRecentActivity,
    error,
  };
};
