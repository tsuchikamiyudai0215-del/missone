// 割り勘を作る画面 URL: /split
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { createSplit } from '../store/splits.js';
import { calculateSplit, SPLIT_MAX_PEOPLE, SPLIT_MIN_PEOPLE, validateAmount } from '../utils.js';
import SplitCreateForm from '../components/SplitCreateForm.jsx';
import './Split.css';

export default function SplitCreate() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [people, setPeople] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  // 集める金額なので、自分の残高を上限にしない
  const validated = validateAmount(amount, Number.MAX_SAFE_INTEGER);
  const peopleCount = Number(people);
  const isPeopleValid = Number.isInteger(peopleCount) && peopleCount >= SPLIT_MIN_PEOPLE && peopleCount <= SPLIT_MAX_PEOPLE;
  const result = calculateSplit(validated.amount, peopleCount);
  let inputError = '';
  if (people !== '' && !isPeopleValid) inputError = `人数は${SPLIT_MIN_PEOPLE}〜${SPLIT_MAX_PEOPLE}人で入力してください。`;
  else if (people !== '' && validated.amount !== null && !result) inputError = '1人分が1円以上になる金額を入力してください。';
  const disabled = !name.trim() || !result || submitting;

  // 入力を直したら、前のエラーを消す
  const change = (setValue) => (value) => {
    setValue(value);
    setError('');
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (disabled || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setError('');
    try {
      const split = await createSplit({ name: name.trim(), totalAmount: validated.amount, peopleCount });
      navigate('/split/' + encodeURIComponent(split.splitId), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <main className="screen split">
      <Link to="/" className="split-back">‹ ホーム</Link>
      <h1>割り勘リンク作成</h1>
      <SplitCreateForm name={name} amount={amount} people={people} result={result}
        amountError={validated.error} inputError={inputError} error={error} disabled={disabled} submitting={submitting}
        onNameChange={change(setName)} onAmountChange={change(setAmount)} onPeopleChange={change(setPeople)}
        onSubmit={handleSubmit} />
    </main>
  );
}
