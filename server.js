```javascript
const socket = io();
const $ = id => document.getElementById(id);

const params = new URLSearchParams(location.search);
const isHost = !params.has("guest");

let myCard = [];
let myMarks = [];
let myId = null;

const audio = $("audioPlayer");
const musicStatus = $("musicStatus");

let musicTimer = null;

// Настройки ведущего
if (!isHost) {
  $("host").classList.add("hidden");
  $("join").classList.remove("hidden");
  $("musicPanel").classList.add("hidden");
} else {
  $("hostUrl").textContent = location.href;
  $("qr").src = "/qr?host=" + encodeURIComponent(location.hostname);
}

// Подключение игроков
$("joinBtn").onclick = () => {
  socket.emit("join", $("name").value);
};

$("startBtn").onclick = () => {
  socket.emit("start");
};

$("nextBtn").onclick = () => {
  socket.emit("nextSong");
};

$("resetBtn").onclick = () => {
  if (confirm("Сбросить текущую игру?")) {
    socket.emit("reset");
  }
};

socket.on("joinError", message => {
  $("joinError").textContent = message;
});

socket.on("joined", data => {
  myId = data.id;
  myCard = data.card;

  $("join").classList.add("hidden");
  $("cardPanel").classList.remove("hidden");

  $("welcome").textContent =
    "Удачи, " + $("name").value + "! 🎄";

  drawCard();
});

// Состояние игры
socket.on("state", state => {
  $("count").textContent =
    state.players.length + " / 10";

  $("players").innerHTML = state.players
    .map(player =>
      `<span class="player">${escapeHtml(player.name)} · ${player.marks.length}/16</span>`
    )
    .join("");

  if (state.current) {
    $("currentSong").textContent = state.current;
  }
});

// Новая песня
socket.on("song", song => {
  $("currentSong").textContent = song;

  const lines = [
    `О, ${song}! Кто узнал с первых нот — тот явно тренировался в машине!`,
    `Так, ${song} звучит! Не стесняемся, отмечаем. Оливье само себя не заслужит!`,
    `Есть попадание: ${song}. Кто молчит — тот либо поёт про себя, либо не знает слов!`
  ];

  $("maxLine").textContent =
    "«" + lines[Math.floor(Math.random() * lines.length)] + "»";

  speak($("maxLine").textContent);

  // Здесь будет автоматический запуск MP3,
  // когда мы добавим музыкальные файлы.
  stopMusic();

  if (isHost) {
    musicStatus.textContent =
      "Выбрана песня: " + song +
      ". Музыкальный файл пока не подключён.";
  }
});

// Сброс игры
socket.on("reset", () => {
  stopMusic();
  location.reload();
});

// Музыкальный плеер
function stopMusic() {
  if (musicTimer) {
    clearTimeout(musicTimer);
    musicTimer = null;
  }

  if (audio) {
    audio.pause();
    audio.currentTime = 0;
  }
}

function playMusic(file) {
  if (!isHost || !audio || !file) return;

  stopMusic();

  audio.src = file;
  audio.currentTime = 0;

  audio.play()
    .then(() => {
      musicStatus.textContent = "🎵 Музыка играет!";

      musicTimer = setTimeout(() => {
        stopMusic();
        musicStatus.textContent =
          "Фрагмент песни завершён. Ждём следующую!";
      }, 30000);
    })
    .catch(() => {
      musicStatus.textContent =
        "Не удалось запустить музыку. Проверьте аудиофайл.";
    });
}

// Карточка игрока
function drawCard() {
  $("card").innerHTML = myCard
    .map(song =>
      `<button class="tile ${myMarks.includes(song) ? "marked" : ""}" data-song="${encodeURIComponent(song)}">${escapeHtml(song)}</button>`
    )
    .join("");

  document.querySelectorAll(".tile").forEach(button => {
    button.onclick = () => {
      const song = decodeURIComponent(button.dataset.song);

      myMarks = myMarks.includes(song)
        ? myMarks.filter(item => item !== song)
        : [...myMarks, song];

      socket.emit("mark", song);

      drawCard();

      $("progress").textContent =
        `Отмечено: ${myMarks.length} из 16`;

      if (myMarks.length === 16) {
        $("maxLine").textContent =
          "«Полная карточка! Вот это музыкальная память. Остальным срочно догонять!»";

        speak($("maxLine").textContent);
      }
    };
  });
}

// Голос Макса
function speak(text) {
  if (!("speechSynthesis" in window)) return;

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ru-RU";
  utterance.rate = 1.02;

  const voices = speechSynthesis.getVoices();

  const voice = voices.find(item =>
    item.lang.startsWith("ru") &&
    /male|муж/i.test(item.name)
  );

  if (voice) utterance.voice = voice;

  speechSynthesis.speak(utterance);
}

$("speakBtn").onclick = () => {
  speak($("maxLine").textContent);
};

// Защита текста
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}
```

    
