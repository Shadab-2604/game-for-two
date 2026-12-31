import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/cormorant-garamond/latin-600-italic.css";
import "./style.css";
export const metadata = {
  title: "Midnight Isle · A New Year for Two",
  description:
    "An island for two, a gallery of memories and one last dance before midnight.",
};
export const viewport = { themeColor: "#0e102b", viewportFit: "cover" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
import "./game.css";
