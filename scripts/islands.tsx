import { hydrateRoot } from "react-dom/client";
import { eligible } from "../src/components/movement";
import Cloth from "../src/components/Cloth";
import Stitches from "../src/components/Stitches";
import { language } from "../src/i18n/locales";
export function enhance() {
  if (!eligible()) return;
  const hero = document.querySelector("#fabric"),
    thread = document.querySelector("#needle");
  if (hero)
    hydrateRoot(
      hero,
      <Cloth
        small={hero.querySelector("source")?.srcset}
        lang={language(document.documentElement.lang)}
      />,
    );
  if (thread) hydrateRoot(thread, <Stitches />);
}
