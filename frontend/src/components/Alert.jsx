const styles = {
  error: 'border-red-200 bg-red-50 text-red-700',
  success: 'border-green-200 bg-green-50 text-green-700',
  info: 'border-sky-200 bg-sky-50 text-sky-700',
};

export default function Alert({ type = 'error', children }) {
  if (!children) return null;
  return (
    <div role="alert" className={`mb-4 rounded-lg border px-4 py-3 text-sm ${styles[type]}`}>
      {children}
    </div>
  );
}
