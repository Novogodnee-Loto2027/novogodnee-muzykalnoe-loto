
const express = require("express");
const http = require("http");
const os = require("os");
const QRCode = require("qrcode");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.set("trust proxy", 1);

app.use(express.static("public"));
app.use("/tracks", express.static("tracks"));

const songs = [
  "ABBA — Happy New Year", "Wham! — Last Christmas",
  "Bobby Helms — Jingle Bell Rock", "Frank Sinatra — Let It Snow",
  "Кино — Звезда по имени Солнце", "Руки Вверх! — Крошка моя",
  "Иванушки International — Тополиный пух", "Земфира — Искала",
  "Гости из будущего — Беги от меня", "t.A.T.u. — Нас не догонят",
  "Shakira — Waka Waka", "Lady Gaga — Bad Romance",
  "Каста — Вокруг шум", "Ёлка — Прованс",
  "Maroon 5 — Moves Like Jagger", "Adele — Rolling in the Deep",
  "The Weeknd — Blinding Lights", "Dua Lipa — Levitating",
  "Harry Styles — As It Was", "Miley Cyrus — Flowers",
  "Руки Вверх! — 18 мне уже", "Дискотека Авария — Новогодняя",
  "Ленинград — Экспонат", "Zivert — Life",
  "МакSим — Знаешь ли ты", "Мумий Тролль — Владивосток 2000",
  "Король и Шут — Лесник", "Браво — Этот город",
  "Queen — Don't Stop Me Now", "Bon Jovi — It's My Life",
  "Britney Spears — Toxic", "OutKast — Hey Ya!",
  "Pharrell Williams — Happy", "Ed Sheeran — Shape of You",
  "Imagine Dragons — Believer", "Sia — Cheap Thrills",
  "Ани Лорак — Солнце", "Полина Гагарина — Спектакль окончен",
  "Моя Мишель — Зима в сердце", "Клава Кока — Покинула чат"
];

const players = new Map();
let deck = [];
let current = null;
let started = false;

function shuffle(a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

function makeCard() {
  return shuffle(songs).slice(0, 16);
}

function publicState() {
  return {
    players: [...players.values()].map(p => ({
      id: p.id,
      name: p.name,
      marks: p.marks
    })),
    current,
    started,
    remaining: deck.length
  };
}

function broadcast() {
  io.emit("state", publicState());
}

// QR-код для гостей с правильной публичной HTTPS-ссылкой
app.get("/qr", async (req, res) => {
  const protocol =
    req.get("x-forwarded-proto") === "https" ? "https" : req.protocol;

  const url = `${protocol}://${req.get("host")}/?guest=1`;

  try {
    const png = await QRCode.toBuffer(url, {
      type: "png",
      width: 300,
      margin: 2
    });

    res.type("png").send(png);
  } catch (e) {
    console.error("Ошибка QR-кода:", e);
    res.status(500).send("Не удалось создать QR-код");
  }
});

io.on("connection", socket => {
  socket.emit("state", publicState());

  socket.on("join", name => {
    name = String(name || "").trim().slice(0, 24);

    if (!name || players.size >= 10) {
      return socket.emit(
        "joinError",
        "Нужно имя; максимум — 10 игроков."
      );
    }

    const id = socket.id;

    players.set(id, {
      id,
      name,
      card: makeCard(),
      marks: []
    });

    socket.emit("joined", {
      id,
      card: players.get(id).card
    });

    broadcast();
  });

  socket.on("mark", song => {
    const p = players.get(socket.id);

    if (!p || !songs.includes(song)) return;

    p.marks = p.marks.includes(song)
      ? p.marks.filter(x => x !== song)
      : [...p.marks, song];

    broadcast();
  });

  socket.on("start", () => {
    if (!started) {
      deck = shuffle(songs);
      started = true;
      current = null;
      broadcast();
    }
  });

  socket.on("nextSong", () => {
    if (!started || !deck.length) return;

    current = deck.pop();
    io.emit("song", current);
    broadcast();
  });

  socket.on("reset", () => {
    players.clear();
    deck = [];
    current = null;
    started = false;
    io.emit("reset");
    broadcast();
  });

  socket.on("disconnect", () => {
    players.delete(socket.id);
    broadcast();
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  const ips = Object.values(os.networkInterfaces())
    .flat()
    .filter(x => x && x.family === "IPv4" && !x.internal)
    .map(x => x.address);

  console.log(`Игра запущена: порт ${PORT}`);
  console.log(
    "Локальные адреса:",
    ips.map(ip => `http://${ip}:${PORT}`).join(" | ")
  );
});
