import { mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { controlsLabel, getGames, playersLabel } from "../src/lib/games";
import { GameOg, HomeOg, ogFonts, publicDataUrl } from "./social-card";
import { SOCIAL_IMAGE_SIZE } from "../src/lib/social-image";

async function main() {
  const out = join(process.cwd(), "public", "social");
  const gamesOut = join(out, "games");
  await mkdir(gamesOut, { recursive: true });

  const [fonts, ...covers] = await Promise.all([
    ogFonts(),
    publicDataUrl("/games/coin-clash.svg"),
    publicDataUrl("/games/sushi-paws.svg"),
    publicDataUrl("/games/night-siege.svg"),
  ]);

  async function writeCard(file: string, card: React.ReactElement) {
    const image = new ImageResponse(card, { ...SOCIAL_IMAGE_SIZE, fonts });
    const bytes = await sharp(Buffer.from(await image.arrayBuffer()))
      .flatten({ background: "#120d0b" })
      .jpeg({ quality: 85, mozjpeg: true, chromaSubsampling: "4:4:4" })
      .toBuffer();
    await writeFile(file, bytes);
  }

  const games = getGames();
  const gameFiles = new Set(games.map((game) => `${game.id}.jpg`));
  await writeCard(join(out, "hottake.jpg"), <HomeOg covers={covers} />);
  for (const game of games) {
    await writeCard(
      join(gamesOut, `${game.id}.jpg`),
      <GameOg
        name={game.name}
        tagline={game.tagline}
        players={playersLabel(game)}
        controls={controlsLabel(game)}
        coop={game.coop}
        cover={await publicDataUrl(game.cover)}
      />,
    );
  }

  for (const file of await readdir(gamesOut)) {
    if (file.endsWith(".jpg") && !gameFiles.has(file)) await unlink(join(gamesOut, file));
  }
  console.log(`Generated ${games.length + 1} static social cards`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
