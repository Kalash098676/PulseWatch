import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';

const SHOWN_MS = 5000;
const ToastContext = createContext(null);

// Short messages in the corner that confirm an action, for example "Saved."
// Errors stay next to the form or button instead, because they need more time.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const remove = useCallback((id) => {
    setToasts((all) => all.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((message) => {
    const id = nextId.current++;
    setToasts((all) => [...all.slice(-2), { id, message }]); // at most three
    setTimeout(() => remove(id), SHOWN_MS);
  }, [remove]);

  return (
    <ToastContext value={showToast}>
      {children}
      {/* Always present, so that screen readers notice new messages in it. */}
      <div className="toasts" role="status">
        {toasts.map(({ id, message }) => (
          <div key={id} className="toast">
            <Icon name="check" />
            <span>{message}</span>
            <button type="button" aria-label="Close message" onClick={() => remove(id)}>
              <Icon name="cross" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

export const useToast = () => useContext(ToastContext);
