(() => {
  const greeting = document.querySelector('.stamp-hello');
  if (!greeting) return;

  const friends = [
    ["honori", "ほのり", "あかり、つけとくね"],
    ["tanu", "たぬちゃん", "ひと休みするぽん"],
    ["kon", "こんちゃん", "いいもの見つけたよ"],
    ["komechi", "こめち", "今日も一粒ぶん、元気！"],
    ["mofune", "もふね", "毛布、半分どうぞ"],
    ["pukari", "ぷかり", "波の音、聞いてみる？"],
    ["mogurin", "もぐりん", "ひょこっ。ただいま！"],
    ["kumakomugi", "くまこむぎ", "おやつ、一緒に食べよ"],
    ["gorimaru", "ごりまる", "まかせて。そーっとね"],
    ["harimochi", "はりもち", "そばにいてもいい？"],
    ["yukipon", "ゆきぽん", "ぽんっ、来たよ！"],
    ["pyokomame", "ぴょこまめ", "傘に入ってく？"],
    ["kururin", "くるりん", "ゆっくり行こ。"],
    ["upachi", "ウパち", "ぷか〜。聞いてるよ"],
    ["dakkomachi", "だっこまち", "へへっ、だっこはあとでいいよ。今はおさんぽ！"],
    ["nejiro", "ねじろ", "巻けば動く。巻くとは言ってない。"],
    ["mochu", "もちゅ", "もちゅ〜、いっしょにいこ？"],
    ["poyonosuke", "ぽよのすけ", "こ、こわくないよ！ 一緒に行こ？"],
    ["bakumochi", "ばくもち", "夢のつづき、一緒に見る？"],
    ["kamopuni", "かもぷに", "ねえ、あの泡、見に行こ！"]
  ];
  // 日本時間で1日1組。開いたままのページでは切り替えない。
  const day = Math.floor((Date.now() + 9 * 3600000) / 86400000);
  const [id, name, words] = friends[day % friends.length];
  const portrait = new Image(64, 64);
  portrait.alt = '';
  portrait.loading = 'lazy';
  portrait.decoding = 'async';
  const label = greeting.querySelector('strong');
  portrait.src = 'assets/stamp-friends/' + id + '.webp' + (id === 'dakkomachi' ? '?v=2' : '');
  greeting.href = 'mascots.html#friend-' + id;
  greeting.prepend(portrait);
  label.textContent = name;
  label.nextElementSibling.textContent = words;
  greeting.setAttribute('aria-label', name + '「' + words + '」紹介へ');
})();
