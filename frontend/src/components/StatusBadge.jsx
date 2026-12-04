const styles = {
  pending_payment: 'bg-amber-100 text-amber-800',
  booked: 'bg-sky-100 text-sky-800',
  completed: 'bg-green-100 text-green-800',
  cancelled: 'bg-slate-200 text-slate-600',
  paid: 'bg-green-100 text-green-800',
  refunded: 'bg-purple-100 text-purple-800',
  expired: 'bg-slate-200 text-slate-600',
  pending: 'bg-amber-100 text-amber-800',
};

export default function StatusBadge({ status }) {
  if (!status) return null;
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] || 'bg-slate-100'}`}>
      {status.replace('_', ' ')}
    </span>
  );
}
