import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
import "./globals.css";
export const metadata = {
  title: "Кроссик — умный решатель кроссвордов",
  description: "Находите ответы на кроссворды по определению и известным буквам. Словарь и онлайн-поиск.",
  applicationName: "Кроссик",
  openGraph: {
    title: "Кроссик — умный решатель кроссвордов",
    description: "Быстрый поиск слов по определению и буквенной маске.",
    type: "website",
    locale: "ru_RU",
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
