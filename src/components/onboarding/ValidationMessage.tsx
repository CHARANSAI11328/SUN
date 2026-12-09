export function ValidationMessage({
  error,
  info,
  success,
  id,
}: {
  error?: string;
  info?: string;
  success?: string;
  id?: string;
}) {
  if (!error && !info && !success) return null;
  if (error) {
    return (
      <p id={id} role="alert" className="ob-banner-error">
        {error}
      </p>
    );
  }
  if (success) {
    return (
      <p id={id} role="status" className="ob-banner-success">
        {success}
      </p>
    );
  }
  return (
    <p id={id} role="status" className="ob-banner-info">
      {info}
    </p>
  );
}
