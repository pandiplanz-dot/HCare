// All request validation rules in one place (zod).
const { z } = require('zod');

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const timeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24h)');
const id = z.coerce.number().int().positive();
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/\d/, 'Password needs a number');
const optionalText = (max) => z.string().trim().max(max).optional().or(z.literal('').transform(() => undefined));

const register = z.object({
  email: z.string().trim().toLowerCase().email(),
  password,
  fullName: z.string().trim().min(2).max(150),
  phone: optionalText(30),
  dateOfBirth: dateStr.optional().or(z.literal('').transform(() => undefined)),
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('').transform(() => undefined)),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Password is required'),
});

const idParam = z.object({ id });

const doctorListQuery = z.object({
  specialization: optionalText(100),
  search: optionalText(100),
});

const slotsQuery = z.object({ date: dateStr });

const availability = z.object({
  slots: z
    .array(
      z
        .object({
          dayOfWeek: z.number().int().min(0).max(6),
          startTime: timeStr,
          endTime: timeStr,
          slotMinutes: z.number().int().min(10).max(120).default(30),
        })
        .refine((s) => s.endTime > s.startTime, { message: 'endTime must be after startTime' })
    )
    .max(50),
});

const createAppointment = z.object({
  doctorId: id,
  date: dateStr,
  time: timeStr,
  reason: optionalText(500),
});

const appointmentListQuery = z.object({
  status: z.enum(['pending_payment', 'booked', 'completed', 'cancelled']).optional(),
});

const createRecord = z.object({
  appointmentId: id,
  diagnosis: z.string().trim().min(2).max(2000),
  notes: optionalText(5000),
  vitals: z
    .object({
      bloodPressure: optionalText(20),
      heartRate: z.coerce.number().int().min(20).max(250).optional(),
      temperature: z.coerce.number().min(30).max(45).optional(),
      weightKg: z.coerce.number().min(1).max(400).optional(),
    })
    .default({}),
  prescriptions: z
    .array(
      z.object({
        medicine: z.string().trim().min(1).max(150),
        dosage: z.string().trim().min(1).max(100),
        frequency: z.string().trim().min(1).max(100),
        durationDays: z.coerce.number().int().min(1).max(365),
        instructions: optionalText(500),
      })
    )
    .max(20)
    .default([]),
});

const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const fileMeta = {
  patientId: id.optional(),
  fileName: z.string().trim().min(1).max(255),
  contentType: z.enum(ALLOWED_FILE_TYPES, { message: 'Only PDF, JPG and PNG files are allowed' }),
  sizeBytes: z.number().int().positive().max(MAX_FILE_BYTES, 'File must be 10 MB or smaller'),
  category: z.enum(['lab_report', 'scan', 'prescription', 'other']).default('other'),
};
const uploadUrl = z.object(fileMeta);
const confirmUpload = z.object({ ...fileMeta, key: z.string().min(1).max(1024) });

const createDoctor = z.object({
  email: z.string().trim().toLowerCase().email(),
  password,
  fullName: z.string().trim().min(2).max(150),
  phone: optionalText(30),
  specialization: z.string().trim().min(2).max(100),
  licenseNo: z.string().trim().min(2).max(50),
  experienceYears: z.coerce.number().int().min(0).max(70).default(0),
  fee: z.coerce.number().min(1, 'Fee must be at least 1.00').max(10000), // in dollars
  bio: optionalText(2000),
});

const userStatus = z.object({ isActive: z.boolean() });
const userListQuery = z.object({ role: z.enum(['patient', 'doctor', 'admin']).optional() });
const verifyPaymentQuery = z.object({ session_id: z.string().min(1).max(255) });

module.exports = {
  register, login, idParam, doctorListQuery, slotsQuery, availability,
  createAppointment, appointmentListQuery, createRecord, uploadUrl, confirmUpload,
  createDoctor, userStatus, userListQuery, verifyPaymentQuery,
  ALLOWED_FILE_TYPES, MAX_FILE_BYTES,
};
