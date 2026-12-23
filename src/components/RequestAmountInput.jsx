// STEP7: 請求金額入力。画面に渡す値はカンマなしの数字の文字列。
// 表示だけを3桁区切りにし、金額チェックは画面側の validateAmount に任せる。
import { useLayoutEffect, useRef, useState } from 'react';
import './RequestAmountInput.css';

function formatAmount(value) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export default function RequestAmountInput({ value, onChange, error = '', disabled = false, label = '請求金額' }) {
  const inputRef = useRef(null);
  const pendingCaret = useRef(null);
  const displayValue = formatAmount(value);
  // 日本語入力で変換中の文字(変換中でなければ null)。
  // 変換中に半角やカンマ付きへ書き換えると入力が壊れるので、確定するまでそのまま表示する。
  const [composingText, setComposingText] = useState(null);

  useLayoutEffect(() => {
    if (pendingCaret.current === null) return;
    inputRef.current?.setSelectionRange(pendingCaret.current, pendingCaret.current);
    pendingCaret.current = null;
  }, [displayValue]);

  function handleChange(event) {
    if (event.nativeEvent.isComposing) {
      setComposingText(event.target.value);
      return;
    }
    commitInput(event.target);
  }

  function handleCompositionEnd(event) {
    setComposingText(null);
    commitInput(event.currentTarget);
  }

  function commitInput(input) {
    const text = input.value.normalize('NFKC');
    // マイナス・小数・文字を別の金額に変換しない。
    if (!/^[0-9,]*$/.test(text)) return;

    const digits = text.replace(/,/g, '');
    const normalized = digits.replace(/^0+(?=\d)/, '');
    const formatted = formatAmount(normalized);
    const rightDigits = text.slice(input.selectionStart ?? text.length).replace(/,/g, '').length;
    let caret = formatted.length;
    let remaining = rightDigits;
    while (caret > 0 && remaining > 0) {
      caret -= 1;
      if (/\d/.test(formatted[caret])) remaining -= 1;
    }
    // カンマだけ削除された場合など、state が同じでもカーソルを戻す。
    if (normalized === value) {
      input.value = formatted;
      input.setSelectionRange(caret, caret);
      return;
    }
    pendingCaret.current = caret;
    onChange(normalized);
  }

  function handleKeyDown(event) {
    if (event.nativeEvent.isComposing) return;
    const input = event.currentTarget;
    if (input.selectionStart !== input.selectionEnd) return;
    const position = input.selectionStart;
    // カンマを消そうとしたときは、隣の数字を削除できる位置へ移動する。
    if (event.key === 'Backspace' && displayValue[position - 1] === ',') {
      input.setSelectionRange(position - 1, position - 1);
    } else if (event.key === 'Delete' && displayValue[position] === ',') {
      input.setSelectionRange(position + 1, position + 1);
    }
  }

  return (
    <section className="request-amount-input">
      <label htmlFor="request-amount">{label}</label>
      <div className="request-amount-input-box">
        <input
          ref={inputRef}
          id="request-amount"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={composingText ?? displayValue}
          disabled={disabled}
          onChange={handleChange}
          onCompositionEnd={handleCompositionEnd}
          onKeyDown={handleKeyDown}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'request-amount-error' : undefined}
        />
        <span>円</span>
      </div>
      {error && <p id="request-amount-error" className="request-amount-input-error" role="alert">{error}</p>}
    </section>
  );
}
