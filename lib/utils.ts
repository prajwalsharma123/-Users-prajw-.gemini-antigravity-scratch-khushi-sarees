import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount)
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date))
}

export function formatDateInput(date: string | Date): string {
  return new Date(date).toISOString().split('T')[0]
}

export function generateInvoiceNumber(prefix: string, num: number): string {
  return `${prefix}-${String(num).padStart(5, '0')}`
}

export function calculateGST(amount: number, rate: number) {
  const gstAmount = (amount * rate) / 100
  return { cgst: gstAmount / 2, sgst: gstAmount / 2, total: gstAmount }
}
