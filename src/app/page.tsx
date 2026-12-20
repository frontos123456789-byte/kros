"use client";

import { useState } from "react";
import { Search, RotateCcw, Globe2, BookOpen, Copy, Check } from "lucide-react";
import { local, type Answer } from "./search";

export default function Home() {
  const [clue, setClue] = useState("");
  const [mask, setMask] = useState(".....");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(true);
  const [copied, setCopied] = useState("");

  async function search() {
    if (!clue.trim() && !/[а-яё]/i.test(mask)) {
      setStatus("Введите определение или известные буквы.");
      return;
    }
    setBusy(true);
    setAnswers([]);
    setStatus("Ищем в словаре…");
    try {
      const found = await local({ clue, mask });
      if (found.length) {
        setAnswers(found);
        setStatus("Варианты из встроенного словаря");
        setBusy(false);
        return;
      }
    } catch {}
    if (!online) {
      setStatus("В словаре совпадений нет.");
      setBusy(false);
      return;
    }
    setStatus("Ищем в интернете…");
    try {
      const params = new URLSearchParams({ clue, mask });
      const response = await fetch("/api/search?" + params);
      if (!response.ok) throw new Error("Search unavailable");
      const data = await response.json();
      setAnswers(Array.isArray(data.answers) ? data.answers : []);
      setStatus(data.answers?.length ? "Варианты из интернета" : "Совпадений не найдено.");
    } catch {
      setStatus("Онлайн-поиск временно недоступен.");
    } finally {
      setBusy(false);
    }
  }

  function updateLetter(index: number, value: string) {
    const chars = [...mask];
    chars[index] = value.toLowerCase().replace(/[^а-яё]/g, "").slice(-1) || ".";
    setMask(chars.join(""));
  }

  async function copyWord(word: string) {
    try {
      await navigator.clipboard.writeText(word);
      setCopied(word);
      window.setTimeout(() => setCopied(""), 1400);
    } catch {}
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/">Кроссик<span>✳</span></a>
        <span className="topnote"><BookOpen size={16}/> Решатель русских кроссвордов</span>
      </header>
      <section className="hero">
        <div className="eyebrow">УМНЫЙ ПОИСК СЛОВ</div>
        <h1>Решатель <em>кроссвордов</em></h1>
        <p>Найдите ответ по определению и буквам, которые уже известны.</p>
      </section>
      <section className="panel">
        <label htmlFor="clue">Определение</label>
        <input id="clue" className="clue" value={clue} maxLength={240}
          onChange={e => setClue(e.target.value)} onKeyDown={e => { if(e.key==="Enter") search(); }}
          placeholder="Например, столица Франции" />
        <div className="maskhead"><label>Известные буквы</label><span>Точка — неизвестная буква</span></div>
        <div className="letters">
          {[...mask].map((letter, i) => <input key={i} aria-label={`Буква ${i+1}`}
            value={letter === "." ? "" : letter} placeholder="·" maxLength={1}
            onChange={e => updateLetter(i,e.target.value)} />)}
          <button className="length" onClick={() => setMask(mask.length >= 23 ? "....." : mask + ".")}>
            {mask.length} букв · изменить длину
          </button>
        </div>
        <div className="actions">
          <button className="primary" onClick={search} disabled={busy}><Search size={19}/>{busy ? "Ищем…" : "Найти слово"}</button>
          <button className="secondary" onClick={() => {setClue("");setMask(".....");setAnswers([]);setStatus("");}}><RotateCcw size={16}/> Сбросить</button>
        </div>
        <label className="toggle"><input type="checkbox" checked={online} onChange={e=>setOnline(e.target.checked)}/><Globe2 size={17}/> Искать онлайн, если нет в словаре</label>
      </section>
      {status && <section className="results" aria-live="polite"><h2>{status}</h2>
        {answers.map((a,i)=><article className="answer" key={a.word+i}>
          <div><strong>{a.word.toUpperCase()}</strong><p>{a.text}</p>{a.source && <small>{a.source}</small>}</div>
          <button className="copy" onClick={()=>copyWord(a.word)} aria-label="Копировать ответ">{copied===a.word?<Check size={18}/>:<Copy size={18}/>}</button>
        </article>)}
      </section>}
      <footer>Кроссик · Подсказки могут требовать проверки по источнику.</footer>
    </main>
  );
}
