export function Toast({ message }) {
  return (
    <div id="toast" role="status" className={message ? 'on' : ''}>
      {message}
    </div>
  );
}
