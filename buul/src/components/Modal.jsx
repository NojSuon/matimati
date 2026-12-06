import { useEffect } from 'react';

import { useStrings } from '../i18n';
/** @typedef {import('react').ReactNode} ReactNode */

/** @typedef {'learn' | 'settings' | 'account' | 'about' | 'privacy' | 'online'} ModalKind */

/**
 * @typedef {object} Props
 * @property {string} title
 * @property {() => void} onClose
 * @property {string} [className]
 * @property {ReactNode} children
 */

/** @param {Props} props */
export default function Modal({ title, onClose, className, children }) {
  const t = useStrings();

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`modal${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="modal-title">{title}</h2>
        {children}
        <button className="pill-button modal-close" onClick={onClose}>
          {t.close}
        </button>
      </div>
    </div>
  );
}
