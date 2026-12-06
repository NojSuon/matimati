import { BOTS } from '../bots';
import { PIECE_COLORS } from '../colors';
import { LANGUAGES, useStrings } from '../i18n';
import Modal from './Modal';
/** @typedef {import('../colors').PieceColor} PieceColor */
/** @typedef {import('../i18n').Lang} Lang */

/** @typedef {'random' | string} BotChoice */
/** @typedef {'on' | 'off'} SoundSetting */

/**
 * @typedef {object} Props
 * @property {Lang} lang
 * @property {BotChoice} botChoice
 * @property {SoundSetting} sound
 * @property {PieceColor} color
 * @property {(lang: Lang) => void} onLangChange
 * @property {(color: PieceColor) => void} onColorChange
 * @property {(choice: BotChoice) => void} onBotChoiceChange
 * @property {(sound: SoundSetting) => void} onSoundChange
 * @property {() => void} onClose
 */

/** @param {Props} props */
export default function SettingsModal({
  lang,
  botChoice,
  sound,
  color,
  onLangChange,
  onColorChange,
  onBotChoiceChange,
  onSoundChange,
  onClose,
}) {
  const t = useStrings();
  const soundOptions = [
    { id: 'on', label: t.settingsPanel.soundOn },
    { id: 'off', label: t.settingsPanel.soundOff },
  ];

  return (
    <Modal title={t.settingsPanel.title} onClose={onClose} className="modal-settings">
      <section className="settings-section">
        <h3>{t.settingsPanel.language}</h3>
        <div className="segmented" role="radiogroup" aria-label={t.settingsPanel.language}>
          {LANGUAGES.map((l) => (
            <button
              key={l.id}
              role="radio"
              aria-checked={lang === l.id}
              className={`tab${lang === l.id ? ' tab-active' : ''}`}
              onClick={() => onLangChange(l.id)}
            >
              {l.label}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h3>{t.settingsPanel.sound}</h3>
        <div className="segmented" role="radiogroup" aria-label={t.settingsPanel.sound}>
          {soundOptions.map((o) => (
            <button
              key={o.id}
              role="radio"
              aria-checked={sound === o.id}
              className={`tab${sound === o.id ? ' tab-active' : ''}`}
              onClick={() => onSoundChange(o.id)}
            >
              {o.label}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h3>
          {t.settingsPanel.color}: {t.settingsPanel.colors[color]}
        </h3>
        <p className="settings-hint">{t.settingsPanel.colorHint}</p>
        <div className="color-grid" role="radiogroup" aria-label={t.settingsPanel.color}>
          {PIECE_COLORS.map((c) => (
            <button
              key={c.id}
              role="radio"
              aria-checked={color === c.id}
              aria-label={t.settingsPanel.colors[c.id]}
              title={t.settingsPanel.colors[c.id]}
              className={`color-option${color === c.id ? ' color-option-active' : ''}`}
              style={{ background: c.hex }}
              onClick={() => onColorChange(c.id)}
            />
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h3>{t.settingsPanel.opponent}</h3>
        <p className="settings-hint">{t.settingsPanel.opponentHint}</p>
        <div className="bot-grid" role="radiogroup" aria-label={t.settingsPanel.opponent}>
          <button
            role="radio"
            aria-checked={botChoice === 'random'}
            className={`bot-card${botChoice === 'random' ? ' bot-card-active' : ''}`}
            onClick={() => onBotChoiceChange('random')}
          >
            <span className="bot-card-name">{t.settingsPanel.random}</span>
            <span className="bot-card-hint">{t.settingsPanel.randomHint}</span>
          </button>
          {BOTS.map((bot) => (
            <button
              key={bot.id}
              role="radio"
              aria-checked={botChoice === bot.id}
              className={`bot-card${botChoice === bot.id ? ' bot-card-active' : ''}`}
              onClick={() => onBotChoiceChange(bot.id)}
            >
              <span className="bot-card-name">{bot.name}</span>
              <span className={`bot-tag bot-tag-${bot.personality}`}>{t.personality[bot.personality]}</span>
              <span className="bot-card-hint">{t.personalityHint[bot.personality]}</span>
            </button>
          ))}
        </div>
      </section>
    </Modal>
  );
}
