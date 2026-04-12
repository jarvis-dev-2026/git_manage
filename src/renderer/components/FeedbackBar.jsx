import React from 'react';

export default function FeedbackBar({ busy, progress, message, messageType }) {
  if (!busy && !message) return null;

  return (
    <div className={`feedback ${messageType ?? 'info'}`}>
      <div className="feedback-main">
        {busy ? <span className="spinner" aria-hidden /> : null}
        <span className="feedback-text">{message ?? 'Ejecutando…'}</span>
      </div>
      {progress ? <div className="feedback-progress">{progress}</div> : null}
    </div>
  );
}

