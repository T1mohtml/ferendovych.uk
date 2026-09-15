import React, { useState } from 'react';
import { ukrainianToDanish, danishToUkrainian } from '../utils/translator';

export default function Translator() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [direction, setDirection] = useState('uk->da');

  const doTranslate = () => {
    try {
      if (direction === 'uk->da') setOutput(ukrainianToDanish(input));
      else setOutput(danishToUkrainian(input));
    } catch (e) {
      setOutput('Translation error');
    }
  };

  return (
    <div style={{ padding: 24, maxWidth: 900, margin: '0 auto' }}>
      <h1>Translator</h1>
      <div style={{ marginBottom: 12 }}>
        <label style={{ marginRight: 8 }}>Direction:</label>
        <select value={direction} onChange={(e) => setDirection(e.target.value)}>
          <option value="uk->da">Ukrainian → Danish</option>
          <option value="da->uk">Danish → Ukrainian</option>
        </select>
      </div>

      <textarea
        placeholder="Enter text to translate"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        style={{ width: '100%', height: 120, marginBottom: 12 }}
      />

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button onClick={doTranslate}>Translate</button>
        <button onClick={() => { setInput(''); setOutput(''); }}>Clear</button>
      </div>

      <textarea
        readOnly
        placeholder="Translation"
        value={output}
        style={{ width: '100%', height: 120 }}
      />
    </div>
  );
}
