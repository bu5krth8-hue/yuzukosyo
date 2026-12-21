(() => {
  const greeting = document.querySelector('.stamp-hello');
  if (!greeting) return;

  const friends = [
    ['tanu', 'たぬちゃん', 'ここでひと休みだぽん。'],
    ['kon', 'こんちゃん', 'こっちにみんながいるよ！'],
    ['komechi', 'こめち', 'いっしょに星を探そっ。'],
    ['mofune', 'もふね', '毛布、かけてあげよっか？'],
    ['pukari', 'ぷかり', 'ぷかぷか、寄り道しよ。'],
    ['harimochi', 'はりもち', 'えへへ、会えてうれしいな。'],
    ['yukipon', 'ゆきぽん', 'ぴっ！ きみもおいでよ♪'],
    ['pyokomame', 'ぴょこまめ', '傘の下、空いてるよ。'],
    ['kururin', 'くるりん', 'ゆっくり行こ。'],
    ['upachi', 'ウパち', 'ぷくっ、目が合ったね！'],
    ['mogurin', 'もぐりん', 'ひょこっ。ぼく、見える？'],
    ['kumakomugi', 'くまこむぎ', 'おやつ、はんぶんこしよ。'],
    ['gorimaru', 'ごりまる', 'あの……来てくれて、ありがと。']
  ];
  // 日本時間で1日1組。開いたままのページでは切り替えない。
  const day = Math.floor((Date.now() + 9 * 3600000) / 86400000);
  const [id, name, words] = friends[day % friends.length];
  const portrait = new Image(64, 64);
  portrait.alt = '';
  portrait.loading = 'lazy';
  portrait.decoding = 'async';
  const label = greeting.querySelector('strong');
  portrait.src = 'assets/stamp-friends/' + id + '.webp';
  greeting.prepend(portrait);
  label.textContent = name;
  label.nextElementSibling.textContent = words;
  greeting.setAttribute('aria-label', name + '「' + words + '」スタンプの仲間たちの紹介へ');
})();
