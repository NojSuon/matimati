import { useStrings } from '../i18n';
import { ThemeButton } from './LeftSidebar';
/** @typedef {import('./LeftSidebar').Theme} Theme */

/**
 * @typedef {object} Props
 * @property {() => void} onMenu
 * @property {Theme} theme
 * @property {() => void} onToggleTheme
 */

// The phone layout's top bar: the game's name, the dark mode switch and a button that opens the
// menu drawer.
/** @param {Props} props */
export default function MobileBar({ onMenu, theme, onToggleTheme }) {
  const t = useStrings();
  return (
    <header className="mobile-bar">
      <div className="mobile-brand">
        <span className="mobile-title">Buul</span>
        <span className="mobile-subtitle">{t.subtitle}</span>
      </div>
      <div className="mobile-actions">
        <ThemeButton theme={theme} onToggle={onToggleTheme} compact />
        <button className="menu-button" onClick={onMenu} aria-label={t.menu}>
          <span aria-hidden="true">☰</span>
        </button>
      </div>
    </header>
  );
}
