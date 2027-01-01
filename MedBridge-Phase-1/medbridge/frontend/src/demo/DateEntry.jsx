import { useState } from 'react';
export default function DateEntry({ value, onChange, time = false, label = 'Date' }) {
  const [manual, setManual] = useState(false);
  const format = time ? 'YYYY-MM-DDTHH:mm' : 'YYYY-MM-DD';
  return (
    <div className="demo-field">
      <label>
        {label}
        {manual ? ' (' + format + ')' : ''}
        <input
          required
          type={manual ? 'text' : time ? 'datetime-local' : 'date'}
          value={value}
          onChange={onChange}
          {...(manual
            ? {
                pattern: time
                  ? '[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}'
                  : '[0-9]{4}-[0-9]{2}-[0-9]{2}',
                maxLength: format.length,
              }
            : {})}
        />
      </label>
      <span className="demo-date-entry">
        <button type="button" onClick={() => setManual(!manual)}>
          {manual ? 'Use date picker' : 'Enter date manually'}
        </button>
      </span>
    </div>
  );
}
