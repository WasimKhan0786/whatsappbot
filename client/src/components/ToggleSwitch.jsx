import React from 'react';

/**
 * Fluid animated toggle switch inspired by 21st.dev Switch (id 10334)
 * Uses GPU-composited transform and spring cubic-bezier transition.
 */
export default function ToggleSwitch({
  checked = false,
  onChange,
  disabled = false,
  label = '',
  size = 'md',
  accent = 'emerald',
  id,
}) {
  const isSmall = size === 'sm';
  const trackClass = [
    'studio-switch',
    isSmall ? 'studio-switch-sm' : 'studio-switch-md',
    checked ? 'is-on' : 'is-off',
    checked ? `studio-switch-${accent}` : '',
    disabled ? 'is-disabled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || 'Toggle switch'}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled && typeof onChange === 'function') {
          onChange(!checked);
        }
      }}
      className={trackClass}
    >
      <span className="studio-switch-thumb" />
    </button>
  );
}
