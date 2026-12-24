import { useState } from "react";
import { questions } from "../rules-quiz/questions.json";
import "./RulesQuiz.css";

const all = "Все темы";
const changes = "★ Изменения";
const topics = [all, changes, ...new Set(questions.map(q => q.topic))];
const sets = topics.map(topic => questions.filter(q =>
  topic === all || (topic === changes ? q.question.startsWith("★") : q.topic === topic)
));

function getQuestions(mode: number) {
  const pool = [...sets[mode]];
  const sampleSize = Math.min(20, pool.length);
  for (let i = 0; i < sampleSize; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, sampleSize);
}

export default function RulesQuiz() {
  const [mode, setMode] = useState(0);
  const [list, setList] = useState<typeof questions>([]);
  const [index, setIndex] = useState(0);
  const [errors, setErrors] = useState<typeof questions>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const item = list[index];
  const correct = item?.answer.every((option, i) => option.is_correct === selected.includes(i));
  const completed = index + Number(checked);
  const score = completed - errors.length;

  function goTo(next: number) {
    setIndex(next);
    setChecked(false);
    setSelected([]);
    window.scrollTo(0, 0);
  }

  function start(next: typeof questions) {
    setList(next);
    setErrors([]);
    goTo(0);
  }

  function submit() {
    if (checked) return goTo(index + 1);
    if (!correct) setErrors([...errors, item]);
    setChecked(true);
  }

  return (
    <div className="rules-quiz">
      <div className="rq-row">
        <h1>Проверь свои знания по правилам игры</h1>
        <select aria-label="Выбор темы" value={mode} onChange={event => {
          const next = Number(event.target.value);
          setMode(next);
          if (list.length) start(getQuestions(next));
        }}>
          {topics.map((topic, i) => <option key={topic} value={i}>{topic} · {sets[i].length}</option>)}
        </select>
      </div>
      {!list.length ? (
        <article className="text-center">
          <h2>Добро пожаловать в квиз по правилам петанка!</h2>
          <p>
            Выберите конкретную тему или оставьте «Все темы», чтобы получить
            вопросы из разных разделов. В каждом раунде — <strong>20 случайных вопросов</strong> без повторений.
          </p>
          <p className="mt-3">
            Отметьте все верные варианты из трёх и нажмите «Проверить».                       
          </p>
          <p className="mt-3">
            Правильных ответов может быть от одного до трёх. 
          </p>
          <p className="mt-3">
            После каждого ответа вы увидите правильный ответ с пояснением.
          </p>
          <p className="mt-3">
            А в конце сможете повторить вопросы, в которых ошиблись.
          </p>
          <button onClick={() => start(getQuestions(mode))}>Начать квиз</button>
        </article>
      ) : item ? (
        <article>
          <div className="rq-row">
            <b>{item.topic}</b>
            <small>{index + 1} / {list.length} · Верно {score}</small>
          </div>
          <progress aria-label="Отвечено" max={list.length} value={completed} />
          <fieldset>
            <legend>{item.question}</legend>
            <small>Выберите все верные ответы. Их может быть от одного до трёх.</small>
            {item.answer.map((option, i) => {
              const active = selected.includes(i);
              const status = option.is_correct ? "ok" : active ? "bad" : "";
              return (
                <label key={i} className={checked ? status : active ? "selected" : ""}>
                  <input type="checkbox" checked={active} disabled={checked}
                    onChange={() => setSelected(active ? selected.filter(n => n !== i) : [...selected, i])} />
                  <span>{"АБВ"[i]}. {option.answer}</span>
                  {checked && status && <b>{option.is_correct ? "✓" : "✕"}</b>}
                </label>
              );
            })}
          </fieldset>
          <div aria-live="polite">
            {checked && (
              <section className={correct ? "ok" : "bad"}>
                <b>{correct ? "Верно!" : "Верные варианты — " + item.answer
                  .map((option, i) => option.is_correct ? "АБВ"[i] : "").filter(Boolean).join(", ")}</b>
                <p>{item.hint}</p>
                <small>{item.reference}</small>
              </section>
            )}
          </div>
          <button className="block mx-auto" disabled={!selected.length} onClick={submit}>
            {!checked ? "Проверить" : index + 1 === list.length ? "Результат" : "Далее"}
          </button>
        </article>
      ) : (
        <article aria-live="polite">
          <small>Результат</small>
          <h2>{score} из {list.length} верно</h2>
          <div className="rq-row">
            <button onClick={() => start(getQuestions(mode))}>Пройти заново</button>
            {errors.length > 0 && <button onClick={() => start(errors)}>Повторить ошибки ({errors.length})</button>}
          </div>
        </article>
      )}
      <small>★ — изменения правил. При смене темы счёт начинается заново.</small>
      <details>
        <summary>Документы</summary>
        <small>«Правила петанка 2027» (редакция декабря 2026 года), «Комментарии к правилам» РФП,
          «Основные изменения в правилах игры в петанк с 2027 года», редакция декабря 2020 года.</small>
      </details>
    </div>
  );
}
