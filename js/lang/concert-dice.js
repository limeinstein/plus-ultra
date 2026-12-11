/* 공연 주사위의 화면 문구. 점수와 인원 단위는 문장째로 옮긴다. */
(function (G) {
  'use strict';
  const lines = [
    '거문고', '꽹과리·북', '저음 비올', '젬베', '아쟁', '르네상스 기타', '바이올린', '공연 주사위', '곡 진행률', '꽝',
    '왼쪽 객석', '가운데 객석', '오른쪽 객석', 'D{type} · 꽝 {blank}/{type}면',
    '공연 점수 {score} / {cap}', '환호 관객 {n}명', '{n}번 주사위 받아치기',
    '{n}번 주사위 받아치기 · 0점 꽝', '꽝 구제', '관객의 손길',
    '붉은 !가 뜬 주사위는 바닥에 닿기 전에 받아치세요.',
    '관객이 손을 뻗어 주사위를 살렸습니다.',
    '최고 점수에 닿았습니다. 곡이 끝나면 결산합니다.',
    '객석을 눌러 주사위 {n}개를 던집니다. 공중에서 클릭하거나 숫자 키 1–5로 받아치세요.',
    '음악이 시작되면 객석을 눌러 주사위를 던질 수 있습니다.',
    '꽝이 정착해 공연이 끝났습니다.', '공연을 건너뛰어 최저 점수로 결산합니다.',
    '객석에서 앵콜을 청합니다.', '앵콜 공연', '본공연으로 마친다', '최종 공연 점수 {score}점 · 환호 관객 {n}명'
  ];
  const languages = {
    en: [
      'Geomungo', 'Kkwaenggwari & drum', 'Bass viol', 'Djembe', 'Ajaeng', 'Renaissance guitar', 'Violin', 'Performance dice', 'Song progress', 'Blank',
      'Left audience', 'Center audience', 'Right audience', 'D{type} · {blank}/{type} blank faces',
      'Score {score} / {cap}', 'Cheering fans: {n}', 'Tap die {n}',
      'Tap die {n} · zero-point blank', 'Blank saved', 'Helping hand',
      'Tap dice marked with a red ! before they land.', 'A fan reached out and saved the die.',
      'Maximum score reached. The result appears when the song ends.',
      'Click the audience to throw {n} dice. Click airborne dice or use number keys 1–5 to tap them.',
      'When the song starts, click the audience to throw dice.',
      'A blank settled and ended the show.', 'The show was skipped and awarded the minimum score.',
      'The audience is calling for an encore.', 'Play an encore', 'End after the main show', 'Final score: {score} · Cheering fans: {n}'
    ],
    ja: [
      'コムンゴ', 'ケンガリ・太鼓', 'バス・ヴィオール', 'ジャンベ', 'アジェン', 'ルネサンス・ギター', 'ヴァイオリン', '公演のサイコロ', '曲の進行', '外れ',
      '左の客席', '中央の客席', '右の客席', 'D{type}・外れ面 {blank}/{type}',
      '公演得点 {score} / {cap}', '歓声を上げる観客 {n}人', 'サイコロ {n} を打ち返す',
      'サイコロ {n} を打ち返す・0 点の外れ', '外れを救済', '観客の助け',
      '赤い！の付いたサイコロを床に着く前に打ち返しましょう。', '観客が手を伸ばし、サイコロを救いました。',
      '最高得点に達しました。曲が終わると結果が出ます。',
      '客席を押すとサイコロを {n} 個投げます。空中でクリックするか、数字キー 1～5 で打ち返します。',
      '音楽が始まったら、客席を押してサイコロを投げられます。',
      '外れが止まり、公演が終わりました。', '公演をスキップしたため、最低得点で終了します。',
      '客席からアンコールの声が上がりました。', 'アンコール公演', '本公演で終える', '最終得点 {score} 点・歓声を上げる観客 {n} 人'
    ],
    'zh-Hans': [
      '玄鹤琴', '小锣和鼓', '低音维奥尔琴', '金贝鼓', '牙筝', '文艺复兴吉他', '小提琴', '演出骰子', '乐曲进度', '空面',
      '左侧观众', '中间观众', '右侧观众', 'D{type} · 空面 {blank}/{type}',
      '演出得分 {score} / {cap}', '欢呼的观众 {n} 人', '弹起 {n} 号骰子',
      '弹起 {n} 号骰子 · 0 分空面', '化解空面', '观众援手',
      '在标有红色 ! 的骰子落地前将它弹起。', '一位观众伸手救起了骰子。',
      '已达到最高分。乐曲结束后结算。',
      '点击观众投出 {n} 颗骰子，再点击空中的骰子或按数字键 1–5 将其弹起。',
      '音乐开始后，点击观众即可投掷骰子。',
      '空面骰子停稳，演出结束。', '跳过演出，按最低分结算。',
      '观众在请求返场。', '返场演出', '结束本场演出', '最终得分 {score} 分 · 欢呼的观众 {n} 人'
    ],
    'zh-Hant': [
      '玄鶴琴', '小鑼和鼓', '低音維奧爾琴', '金貝鼓', '牙箏', '文藝復興吉他', '小提琴', '演出骰子', '樂曲進度', '空面',
      '左側觀眾', '中間觀眾', '右側觀眾', 'D{type} · 空面 {blank}/{type}',
      '演出得分 {score} / {cap}', '歡呼的觀眾 {n} 人', '彈起 {n} 號骰子',
      '彈起 {n} 號骰子 · 0 分空面', '化解空面', '觀眾援手',
      '在標有紅色 ! 的骰子落地前將它彈起。', '一位觀眾伸手救起了骰子。',
      '已達到最高分。樂曲結束後結算。',
      '點擊觀眾擲出 {n} 顆骰子，再點擊空中的骰子或按數字鍵 1–5 將其彈起。',
      '音樂開始後，點擊觀眾即可擲出骰子。',
      '空面骰子停穩，演出結束。', '跳過演出，按最低分結算。',
      '觀眾正在要求安可。', '安可演出', '結束本場演出', '最終得分 {score} 分 · 歡呼的觀眾 {n} 人'
    ],
    vi: [
      'Đàn geomungo', 'Chiêng kkwaenggwari và trống', 'Đàn viola da gamba trầm', 'Trống djembe', 'Đàn ajaeng', 'Ghi-ta Phục hưng', 'Đàn violin', 'Xúc xắc biểu diễn', 'Tiến độ bài hát', 'Mặt trống',
      'Khán giả bên trái', 'Khán giả ở giữa', 'Khán giả bên phải', 'D{type} · Mặt trống: {blank}/{type}',
      'Điểm {score} / {cap}', 'Khán giả cổ vũ: {n}', 'Hất xúc xắc số {n}',
      'Hất xúc xắc số {n} · mặt trống 0 điểm', 'Đã cứu mặt trống', 'Khán giả giúp sức',
      'Hất xúc xắc có dấu ! đỏ trước khi chạm sàn.', 'Một khán giả đưa tay cứu xúc xắc.',
      'Đã đạt điểm tối đa. Kết quả sẽ hiện khi bài hát kết thúc.',
      'Bấm vào khán giả để tung {n} xúc xắc. Bấm xúc xắc trên không hoặc dùng phím 1–5 để hất lên.',
      'Khi nhạc bắt đầu, bấm vào khán giả để tung xúc xắc.',
      'Xúc xắc mặt trống đã dừng, buổi diễn kết thúc.', 'Đã bỏ qua buổi diễn và nhận điểm tối thiểu.',
      'Khán giả yêu cầu diễn thêm.', 'Diễn thêm', 'Kết thúc sau phần chính', 'Điểm cuối: {score} · Khán giả cổ vũ: {n}'
    ],
    es: [
      'Geomungo', 'Kkwaenggwari y tambor', 'Viola da gamba baja', 'Yembé', 'Ajaeng', 'Guitarra renacentista', 'Violín', 'Dados de la actuación', 'Progreso de la canción', 'Vacío',
      'Público a la izquierda', 'Público en el centro', 'Público a la derecha', 'D{type} · {blank}/{type} caras vacías',
      'Puntos {score} / {cap}', 'Público que aclama: {n}', 'Golpear el dado {n}',
      'Golpear el dado {n} · cara vacía de 0 puntos', 'Cara vacía salvada', 'Una mano del público',
      'Golpea los dados con un ! rojo antes de que caigan.', 'Una persona del público salvó el dado con la mano.',
      'Has alcanzado la puntuación máxima. El resultado aparece al terminar la canción.',
      'Pulsa en el público para lanzar {n} dados. Pulsa los dados en el aire o usa las teclas 1–5 para golpearlos.',
      'Cuando empiece la música, pulsa en el público para lanzar los dados.',
      'Un dado vacío se ha detenido y la actuación ha terminado.', 'Actuación omitida. Se concede la puntuación mínima.',
      'El público pide un bis.', 'Tocar un bis', 'Acabar tras la actuación principal', 'Puntuación final: {score} · Público que aclama: {n}'
    ],
    pt: [
      'Geomungo', 'Kkwaenggwari e tambor', 'Viola da gamba grave', 'Djembê', 'Ajaeng', 'Guitarra renascentista', 'Violino', 'Dados da atuação', 'Progresso da canção', 'Vazio',
      'Público à esquerda', 'Público ao centro', 'Público à direita', 'D{type} · {blank}/{type} faces vazias',
      'Pontos {score} / {cap}', 'Público a aclamar: {n}', 'Tocar no dado {n}',
      'Tocar no dado {n} · face vazia de 0 pontos', 'Face vazia salva', 'Uma mão do público',
      'Toque nos dados com ! vermelho antes que caiam.', 'Uma pessoa do público estendeu a mão e salvou o dado.',
      'Pontuação máxima atingida. O resultado surge quando a canção termina.',
      'Clique no público para lançar {n} dados. Clique nos dados no ar ou use as teclas 1–5 para os tocar.',
      'Quando a música começar, clique no público para lançar os dados.',
      'Um dado vazio parou e a atuação terminou.', 'Atuação saltada com a pontuação mínima.',
      'O público pede um bis.', 'Tocar um bis', 'Terminar após a atuação principal', 'Pontuação final: {score} · Público a aclamar: {n}'
    ],
    de: [
      'Geomungo', 'Kkwaenggwari und Trommel', 'Bassgambe', 'Djembe', 'Ajaeng', 'Renaissancegitarre', 'Violine', 'Auftrittswürfel', 'Liedfortschritt', 'Leer',
      'Publikum links', 'Publikum in der Mitte', 'Publikum rechts', 'D{type} · {blank}/{type} leere Seiten',
      'Punkte {score} / {cap}', 'Jubelnde Zuschauer: {n}', 'Würfel {n} anstoßen',
      'Würfel {n} anstoßen · leere Seite mit 0 Punkten', 'Leere Seite gerettet', 'Eine helfende Hand',
      'Stoße Würfel mit rotem ! an, bevor sie landen.', 'Ein Zuschauer hat den Würfel mit der Hand gerettet.',
      'Höchstpunktzahl erreicht. Das Ergebnis erscheint am Ende des Lieds.',
      'Klicke auf das Publikum, um {n} Würfel zu werfen. Stoße Würfel in der Luft per Klick oder mit den Tasten 1–5 an.',
      'Wenn die Musik beginnt, wirf die Würfel mit einem Klick auf das Publikum.',
      'Eine leere Seite ist liegen geblieben. Der Auftritt endet.', 'Auftritt übersprungen. Es gilt die Mindestpunktzahl.',
      'Das Publikum ruft nach einer Zugabe.', 'Zugabe spielen', 'Nach dem Hauptauftritt aufhören', 'Endstand: {score} · Jubelnde Zuschauer: {n}'
    ],
    fr: [
      'Geomungo', 'Kkwaenggwari et tambour', 'Basse de viole', 'Djembé', 'Ajaeng', 'Guitare de la Renaissance', 'Violon', 'Dés du spectacle', 'Progression du morceau', 'Vide',
      'Public à gauche', 'Public au centre', 'Public à droite', 'D{type} · {blank}/{type} faces vides',
      'Score {score} / {cap}', 'Spectateurs en liesse : {n}', 'Relancer le dé {n}',
      'Relancer le dé {n} · face vide à 0 point', 'Face vide sauvée', 'Un coup de main',
      'Relancez les dés marqués d’un ! rouge avant qu’ils ne tombent.', 'Une personne du public a tendu la main pour sauver le dé.',
      'Score maximal atteint. Le résultat s’affiche à la fin du morceau.',
      'Cliquez sur le public pour jeter {n} dés. Cliquez sur un dé en l’air ou utilisez les touches 1 à 5 pour le relancer.',
      'Quand la musique commence, cliquez sur le public pour lancer les dés.',
      'Un dé vide s’est immobilisé et le spectacle prend fin.', 'Spectacle passé, score minimal attribué.',
      'Le public réclame un rappel.', 'Jouer un rappel', 'Terminer après le spectacle principal', 'Score final : {score} · Spectateurs en liesse : {n}'
    ]
  };
  for (const [language, phrases] of Object.entries(languages)) {
    const text = Object.fromEntries(lines.map((ko, i) => [ko, phrases[i]]));
    G.I18N.add(language, { text });
  }
  // 주사위 단추: 한국어는 「6면」, 다른 말은 예전처럼 「D6」 (2026-12-11 한국어 QA)
  ['en', 'ja', 'zh-Hans', 'zh-Hant', 'vi', 'es', 'pt', 'de', 'fr'].forEach(function (language) { G.I18N.add(language, { text: { '{type}면': 'D{type}' } }); });
  G.I18N.add('en', { text: {
    '공연 시작': 'Start show',
    '공연 준비': 'Get ready',
    '음악을 준비하고 있습니다.': 'Preparing the music.',
    '점수·규칙': 'Scoring & rules',
    '균형': 'Balanced',
    '득점 특화': 'High scoring',
    '꽝 구제 특화': 'High rescue chance',
    '득점과 구제의 절충': 'Scoring and rescue',
    '득점 ×{rate} · 꽝 구제 {rescue}%': 'Score ×{rate} · Rescue {rescue}%',
    '{type}면 주사위 · 눈 1–{type} · 꽝 {risk}%': 'D{type} · 1–{type} · {risk}% blank chance',
    '사교 명성 {fame} · 공연 {shows}회 · 누적 관객 {crowd}명 중 하나': 'Any one of: {fame} social fame, {shows} shows, or {crowd} total attendees',
    '{type}면 주사위 해금 · {requirement}': 'Unlock D{type} · {requirement}',
    '해금 진행 · 사교 명성 {fame} / 공연 {shows}회 / 누적 관객 {crowd}명': 'Unlock progress · {fame} social fame / {shows} shows / {crowd} total attendees',
    '주사위가 멈추면 윗면의 눈으로 득점합니다. 4면 주사위는 위쪽 꼭짓점을 읽습니다. 받아쳤다면 악기 배율을 곱해 1점 단위로 올림합니다.':
      'Score the upward face when a die settles. Read the top corner on a D4. For a tapped die, apply the instrument bonus and round up to a whole point.',
    '주사위끼리 부딪치면 서로를 향한 면에만 1을 더합니다. 그 면이 위로 와서 멈추면 늘어난 눈으로 득점합니다.':
      'When dice hit each other, add 1 to each face involved in the hit. A face scores its increased value if it lands upwards.',
    '점선 칸의 숫자는 굴러가는 중에 위를 향한 눈입니다. 멈추면 테두리가 실선으로 바뀝니다.':
      'A dashed badge shows the upward value during the roll. The border turns solid when the die settles.',
    '붉은 0은 숫자 면과 별개인 꽝입니다. 구제되지 않고 멈추면 공연이 끝납니다. 환호 관객은 {points}점마다 1명, 꽝마다 한 번 {chance}% 확률로 손을 뻗습니다.':
      'A red 0 marks a blank independently of the numbered faces. The show ends if it settles without a rescue. One fan cheers per {points} points, and the crowd has one {chance}% rescue chance per blank.',
    '곡 종료까지 한 번에 최대 {batch}개 낙하 · 무대 위 최대 {n}개. 앵콜 기준 {encore}점 · 앵콜 포함 최대 {cap}점.':
      'Up to {batch} dice per drop and {n} on stage until the song ends. Earn {encore} to unlock the encore and up to {cap} in total.',
    '득점 배율과 구제 확률은 다음에 떨어지는 주사위에 적용됩니다. 받아치기 배율은 주사위당 한 번 적용됩니다.':
      'Scoring and rescue rates apply to the next dice dropped. Each die gains the tap bonus once.',
    '받아치면 현재 선택한 악기의 특수 효과가 발동합니다. 특수 효과는 {seconds}초마다 다시 쓸 수 있습니다.':
      'Tap a die to trigger the selected instrument effect. The effects share a {seconds}-second cooldown.',
    '타악기는 판을 흔들어 굴리는 주사위의 모든 면에 1을 더합니다. 관악기는 아래에서 바람을 불어 주사위를 천장 위로 띄웁니다.':
      'Percussion shakes the board and adds 1 to every face on every active die. Winds lift active dice above the ceiling.',
    '현악기는 {seconds}초 동안 주사위를 탱탱볼로 바꿉니다. 굴리는 꽝을 구제하고, 그동안 새로 나오는 주사위에도 꽝이 생기지 않습니다.':
      'Strings turn dice into rubber balls for {seconds} seconds. They save active blanks and prevent new blanks during the effect.',
    '판 흔들기': 'Board shake', '돌풍': 'Updraft', '탱탱볼': 'Rubber balls', '{effect} 발동': '{effect} activated',
    '최근 득점 · 눈 {face} × {rate} → +{earned}점': 'Last score · {face} × {rate} → +{earned} points',
    '공연을 시작하면 주사위가 한 번에 최대 {batch}개씩 떨어집니다.': 'Start the show to drop up to {batch} dice at a time.',
    '윗면으로 득점 · 받아치면 악기 배율 · 맞닿은 면 +1': 'Score the upward face · Tap for an instrument bonus · Contacting faces gain 1',
    '주사위를 클릭하거나 숫자 키 1–{n}로 받아치세요.': 'Click a die or press its number key (1–{n}) to tap it.',
    '{n}번 주사위 받아치기 · 눈 {face}': 'Tap die {n} · face {face}',
    '곡이 끝나 공연을 마쳤습니다.': 'The song ended and the show is over.'
  } });
})(window.G = window.G || {});
