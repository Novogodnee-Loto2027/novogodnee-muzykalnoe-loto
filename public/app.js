const socket=io();
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const isHost=!params.has("guest");
let myCard=[],myMarks=[],myId=null;
if(!isHost){$("host").classList.add("hidden");$("join").classList.remove("hidden");}
else {
  $("hostUrl").textContent=location.href;
  $("qr").src="/qr?host="+encodeURIComponent(location.hostname);
}
$("joinBtn").onclick=()=>socket.emit("join",$("name").value);
$("startBtn").onclick=()=>socket.emit("start");
$("nextBtn").onclick=()=>socket.emit("nextSong");
$("resetBtn").onclick=()=>{if(confirm("Сбросить текущую игру?"))socket.emit("reset")};
socket.on("joinError",m=>$("joinError").textContent=m);
socket.on("joined",data=>{
  myId=data.id;myCard=data.card;
  $("join").classList.add("hidden");$("cardPanel").classList.remove("hidden");
  $("welcome").textContent="Удачи, "+$("name").value+"! 🎄";
  drawCard();
});
socket.on("state",s=>{
  $("count").textContent=s.players.length+" / 10";
  $("players").innerHTML=s.players.map(p=>`<span class="player">${escapeHtml(p.name)} · ${p.marks.length}/16</span>`).join("");
  if(s.current)$("currentSong").textContent=s.current;
});
socket.on("song",song=>{
  $("currentSong").textContent=song;
  const lines=[
    `О, ${song}! Кто узнал с первых нот — тот явно тренировался в машине!`,
    `Так, ${song} звучит! Не стесняемся, отмечаем. Оливье само себя не заслужит!`,
    `Есть попадание: ${song}. Кто молчит — тот либо поёт про себя, либо не знает слов!`
  ];
  $("maxLine").textContent="«"+lines[Math.floor(Math.random()*lines.length)]+"»";
  speak($("maxLine").textContent);
});
socket.on("reset",()=>location.reload());
function drawCard(){
  $("card").innerHTML=myCard.map(song=>`<button class="tile ${myMarks.includes(song)?"marked":""}" data-song="${encodeURIComponent(song)}">${escapeHtml(song)}</button>`).join("");
  document.querySelectorAll(".tile").forEach(b=>b.onclick=()=>{
    const song=decodeURIComponent(b.dataset.song);
    myMarks=myMarks.includes(song)?myMarks.filter(x=>x!==song):[...myMarks,song];
    socket.emit("mark",song);drawCard();
    $("progress").textContent=`Отмечено: ${myMarks.length} из 16`;
    if(myMarks.length===16){$("maxLine").textContent="«Полная карточка! Вот это музыкальная память. Остальным срочно догонять!»";speak($("maxLine").textContent);}
  });
}
function speak(text){
  if(!("speechSynthesis" in window))return;
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="ru-RU";u.rate=1.02;
  const voices=speechSynthesis.getVoices();const v=voices.find(x=>x.lang.startsWith("ru")&&/male|муж/i.test(x.name));
  if(v)u.voice=v;speechSynthesis.speak(u);
}
$("speakBtn").onclick=()=>speak($("maxLine").textContent);
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
