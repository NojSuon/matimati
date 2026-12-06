import { useStrings } from '../i18n';
import Modal from './Modal';

/** @param {{ onClose: () => void }} props */
export default function PrivacyModal({ onClose }) {
  const t = useStrings().privacy;
  return (
    <Modal title={t.title} onClose={onClose} className="modal-learn">
      <div className="modal-body learn-body">{t.body}</div>
    </Modal>
  );
}
