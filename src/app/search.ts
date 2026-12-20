export type Answer = {
  word: string;
  text: string;
  source?: string;
  url?: string;
};
export type Query = { clue: string; mask: string };
export const norm = (s: string) => s.toLowerCase().replaceAll("ё", "е");
export function fits(word: string, mask: string) {
  return (
    !mask ||
    (word.length === mask.length &&
      [...norm(mask)].every((c, i) => c === "." || c === norm(word[i])))
  );
}
const hints = `Париж|Столица Франции
Москва|Столица России
Лондон|Столица Великобритании Англии
Рим|Столица Италии
Берлин|Столица Германии
Мадрид|Столица Испании
Токио|Столица Японии
Пекин|Столица Китая
Оттава|Столица Канады
Минск|Столица Беларуси
Астана|Столица Казахстана
Анкара|Столица Турции
Волга|Река в России, самая длинная река Европы
Нева|Река в Санкт-Петербурге
Нил|Река в Египте и Африке
Амазонка|Самая полноводная река мира
Марс|Красная планета
Юпитер|Самая большая планета Солнечной системы
Сатурн|Планета с кольцами
Луна|Естественный спутник Земли
Солнце|Ближайшая к Земле звезда
Лев|Царь зверей
Кит|Самое большое млекопитающее
Гепард|Самое быстрое животное
Жираф|Самое высокое животное
Страус|Самая большая птица
Орёл|Хищная птица
Сокол|Хищная птица
Сова|Ночная хищная птица
Филин|Ночная хищная птица
Слон|Животное с хоботом
Зебра|Полосатая лошадь
Арбуз|Полосатая ягода
Роза|Королева цветов
Сахара|Пустыня в Африке
Байкал|Самое глубокое озеро в мире
Эверест|Самая высокая гора в мире
Гагарин|Первый космонавт
Пушкин|Автор Евгения Онегина, русский поэт
Толстой|Автор романа Война и мир
Карлсон|Живёт на крыше
Буратино|Деревянный мальчик
Шахматы|Игра на доске
Шашки|Настольная игра
Кошка|Домашнее животное
Собака|Домашнее животное, друг человека
Апельсин|Цитрусовый фрукт
Лимон|Кислый цитрусовый фрукт
Банан|Тропический фрукт
Манго|Тропический фрукт`;
let dictionary: Promise<string[]> | undefined;
export function load() {
  return (dictionary ??= fetch("/words.gz", { cache: "force-cache" })
    .then(async (r) => {
      if (!r.ok || !r.body) throw Error();
      return (
        await new Response(
          r.body.pipeThrough(new DecompressionStream("gzip")),
        ).text()
      ).split("\n");
    })
    .catch(() => {
      dictionary = Promise.resolve([]);
      return [];
    }));
}
export async function local({ clue, mask }: Query) {
  const phrase = norm(clue)
    .replace(/[^а-яa-z0-9]+/g, " ")
    .trim();
  const keys = phrase
    .split(" ")
    .filter(
      (w) =>
        w &&
        !["и", "в", "на", "с", "из", "для", "это", "кто", "что"].includes(w),
    )
    .map((w) =>
      w.length > 4
        ? w.replace(/(ого|ая|яя|ые|ый|ой|ий|ых|ую|ое|ов|а|ы|у|е|и|я)$/, "")
        : w,
    );
  const rows: { word: string; text: string; score: number }[] = [];
  function test(line: string, bonus: number) {
    const pos = line.indexOf("\t");
    if (pos < 1) return;
    const word = line.slice(0, pos);
    if (!fits(word, mask)) return;
    const text = line.slice(pos + 1);
    const t = norm(text);
    if (
      phrase &&
      norm(word) !== phrase &&
      (!keys.length ||
        !keys.every((k) => t.includes(k)) ||
        !keys.every((k) =>
          t
            .split(/[^а-яa-z0-9]+/)
            .some((token) =>
              k.length < 4 ? token === k : token.startsWith(k),
            ),
        ))
    )
      return;
    const score = !phrase
      ? bonus
      : bonus +
        (t.includes(phrase) ? 100 : 0) +
        (norm(word) === phrase ? 150 : 0) -
        Math.min(50, t.length / 5) -
        Math.max(0, t.indexOf(keys[0] ?? ""));
    rows.push({ word, text, score });
  }
  hints.split("\n").forEach((l) => test(l.replace("|", "\t"), 200));
  if (!rows.length || !phrase) {
    for (const l of await load()) {
      test(l, 0);
      if (!phrase && rows.length >= 160) break;
    }
  }
  const found = new Map<string, Answer>();
  for (const { word, text } of rows.sort((a, b) => b.score - a.score)) {
    if (!found.has(norm(word))) found.set(norm(word), { word, text });
    if (found.size === 120) break;
  }
  return [...found.values()];
}
