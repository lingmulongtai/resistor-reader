(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.ResistorI18n = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'resistor-reader:lang';
  const SUPPORTED_LANGS = ['ja', 'en'];

  const MESSAGES = {
    ja: {
      meta: {
        title: '抵抗カラーコード読み取り',
        description:
          '抵抗器の写真に線を引くだけでカラーコードを読み取るWebアプリ。AIを使わずブラウザ内の画像処理のみで動作し、4・5・6本帯と手動計算に対応。',
      },
      header: {
        title: '抵抗カラーコード読み取り',
        subtitle: '写真から線をなぞって推定・手動入力にも対応',
        langSwitchLabel: '言語切替',
        langJaLabel: '日本語に切り替え',
        langEnLabel: '英語に切り替え',
        githubAriaLabel: 'GitHubでスターを付ける（新しいタブで開く）',
        githubFull: 'GitHubでスター',
        githubShort: 'Star',
        tipsBtn: '撮影のコツ',
      },
      tips: {
        regionLabel: '撮影のコツ',
        heading: 'きれいに読むための4つのコツ',
        colon: '：',
        items: [
          {
            lead: '明るい場所',
            detail: '影や強い反射を避け、均一な光の下で撮影',
          },
          {
            lead: '白い背景',
            detail: 'コピー用紙など白く無地の上に置く',
          },
          {
            lead: '抵抗を水平に',
            detail: '帯が縦に並ぶ向きでまっすぐ撮る',
          },
          {
            lead: '大きく写す',
            detail: 'ピントを合わせ、抵抗を画面いっぱいに',
          },
        ],
        inline: ['明るい場所', '白い背景', '抵抗を水平に', '大きく写す'],
      },
      photo: {
        cardLabel: '写真入力と指定ライン',
        dropZoneLabel: '写真の読み込み',
        mascotAriaLabel: '抵抗キャラクター（押すと小ネタが変わります）',
        mascotTitle: '押すと小ネタが変わります',
        dropTitle: '抵抗の写真を読み込む',
        dropDesc: '写真なしでも下の色チップから手動計算できます',
        cameraBtn: 'カメラで撮影',
        fileBtn: '画像を選択',
        dropHintDesktop: 'または画像をここにドラッグ＆ドロップ',
        jokeNextAriaLabel: '次のひとことを表示',
        jokeNextTitle: '次のひとこと',
        clearLineBtn: '線を消す',
        replacePhotoBtn: '別の写真',
        canvasLabel: '抵抗写真の操作キャンバス',
        zoomGroupLabel: '拡大縮小コントロール',
        zoomInLabel: '拡大',
        zoomOutLabel: '縮小',
        zoomResetBtn: 'フィット',
        zoomResetLabel: '全体表示に戻す',
        canvasGuide: '抵抗の左端から右端へドラッグ',
      },
      status: {
        tracePrompt: '抵抗本体の端から端へなぞってください',
        tapSecondEnd: '反対側の端をタップしてください',
        loadError: '画像を読み込めませんでした。別のファイルをお試しください。',
        lineTooShort: '線が短すぎます。抵抗の端から端まで長めになぞってください。',
        detectedBandOne: '1本の帯を検出（端点ドラッグで微調整可）',
        detectedBands: '{count}本の帯を検出（端点ドラッグで微調整可）',
      },
      analysisMeta: {
        bodyPrefix: '本体色',
        detectedCount: '検出帯数: {count}本',
        bodyTypes: {
          beige: 'ベージュ系',
          blue: '青系（金属皮膜）',
          green: '薄緑系',
          gray: '灰・無彩色系',
          default: '標準',
        },
        orientation: {
          'tolerance-metallic': '金/銀帯から向き自動判定',
          'gap-asymmetry': '帯間隔から向き自動判定',
          'color-rules': '色規則から向き推定',
          ambiguous: '向き曖昧（反転で切替可）',
        },
      },
      result: {
        cardLabel: '読み取り結果と色帯の編集',
        bandCountLabel: '帯の本数',
        bandCountOption: '{count}本',
        reverseBtn: '反転',
        reverseTitle: '帯の並びを左右反転',
        bandsLabel: '色帯（タップして修正）',
        bandChipsLabel: '各帯の色設定',
        modeManual: '手動',
        modePhoto: '写真から検出',
        eSeriesExactBadge: '一致',
        eSeriesNearest: '{series}最寄り: {value} ({sign}{diff}%)',
        nonStandard: '非標準',
        chipAriaLabel: '{role}: {color}（{meaning}）',
        closeCallTitle: '色の判定が僅差です',
        dropdownAriaLabel: '{role}の色を選択',
      },
      roles: {
        digit1: '第1帯',
        digit2: '第2帯',
        digit3: '第3帯',
        multiplier: '乗数',
        tolerance: '許容差',
        tempco: '温度係数',
      },
      colors: {
        black: '黒',
        brown: '茶',
        red: '赤',
        orange: '橙',
        yellow: '黄',
        green: '緑',
        blue: '青',
        violet: '紫',
        gray: '灰',
        white: '白',
        gold: '金',
        silver: '銀',
      },
      errors: {
        invalidBandCount: '帯の本数は4本・5本・6本のいずれかにしてください。',
        unknownColor: '不明な色が含まれています。',
        invalidDigitColor: '{role}に「{color}」は指定できません。',
        invalidMultiplierColor: '乗数帯に「{color}」は指定できません。',
      },
      warnings: {
        leadingBlack: '第1帯が黒（0）になっています。向きが逆の可能性があります。',
        nonstandardTolerance: '許容差帯の「{color}」は標準の許容差色ではありません。',
        nonstandardTempco: '温度係数帯の「{color}」は標準の温度係数色ではありません。',
      },
      hints: {
        unexpectedCountOne:
          '検出された帯は 1 本でした。線を抵抗の端から端まで引き直すか、色チップを手動修正してください。',
        unexpectedCount:
          '検出された帯は {count} 本でした。線を抵抗の端から端まで引き直すか、色チップを手動修正してください。',
        closeCallItem: '{role}（{c1} / {c2}）',
        listSep: '、',
        closeCall: '判定が僅差の帯があります：{items}。必要に応じてタップして修正してください。',
        ambiguousOrientation:
          '帯の向きが曖昧です。値が不自然な場合は「反転」ボタンを押してください。',
      },
      idleJokes: [
        {
          setup: '「茶・黒・赤・金…これ 1kΩ ですよね？」',
          punch: '「はい、電子工作界の『とりあえず生』です。」',
        },
        {
          setup: '「あれ、赤と茶の見分けがつきません！」',
          punch: '「安心してください、熟練者も最後にはテスターを出します。」',
        },
        {
          setup: '「抵抗の向きってどっちが前ですか？」',
          punch: '「金や銀がだいたいお尻です。たまに両端が茶色で裏切られます。」',
        },
        {
          setup: '「パーツ箱から出てきた謎の抵抗…」',
          punch: '「袋に戻さなかった過去の自分に、100Ωくらい抵抗したい。」',
        },
        {
          setup: '「白紙の上に置くと読みやすいらしいですよ」',
          punch: '「机の上のジャンパ線ジャングルから、まず救出してください。」',
        },
        {
          setup: '「AIで読んでるんですか？」',
          punch: '「いいえ、ただの算数の塊です。写真は外に1ピクセルも出しません。」',
        },
        {
          setup: '「黄・紫・赤… 4.7kΩ ですね！」',
          punch: '「I2Cのプルアップに呼ばれすぎて、過労気味の定番メンバーです。」',
        },
        {
          setup: '「1MΩ の抵抗を触りながら測ったら値が変です」',
          punch: '「あなたの指も、だいたい数MΩの並列抵抗になっています。」',
        },
      ],
    },
    en: {
      meta: {
        title: 'Resistor Color Code Reader',
        description:
          'Read resistor color bands from a photo by drawing a line across the body. Runs 100% in your browser with classical image processing—no AI, no uploads.',
      },
      header: {
        title: 'Resistor Color Code Reader',
        subtitle: 'Trace a photo to decode bands, or pick colors manually',
        langSwitchLabel: 'Language switch',
        langJaLabel: 'Switch to Japanese',
        langEnLabel: 'Switch to English',
        githubAriaLabel: 'Star on GitHub (opens in new tab)',
        githubFull: 'Star on GitHub',
        githubShort: 'Star',
        tipsBtn: 'Photo Tips',
      },
      tips: {
        regionLabel: 'Photo Tips',
        heading: '4 tips for accurate reads',
        colon: ': ',
        items: [
          {
            lead: 'Even lighting',
            detail: 'Avoid harsh shadows and glossy glare; use soft, uniform light',
          },
          {
            lead: 'White background',
            detail: 'Place the resistor on plain white paper',
          },
          {
            lead: 'Keep it horizontal',
            detail: 'Align the body horizontally so the bands stand vertically',
          },
          {
            lead: 'Fill the frame',
            detail: 'Focus sharply and shoot close so the resistor fills the view',
          },
        ],
        inline: ['Even lighting', 'White background', 'Keep horizontal', 'Fill the frame'],
      },
      photo: {
        cardLabel: 'Photo input and trace line',
        dropZoneLabel: 'Load a photo',
        mascotAriaLabel: 'Resistor mascot (tap for another electronics joke)',
        mascotTitle: 'Tap for another joke',
        dropTitle: 'Load a resistor photo',
        dropDesc: 'No photo? Pick band colors manually below',
        cameraBtn: 'Take photo',
        fileBtn: 'Choose image',
        dropHintDesktop: 'Or drag and drop an image here',
        jokeNextAriaLabel: 'Show next joke',
        jokeNextTitle: 'Next joke',
        clearLineBtn: 'Clear line',
        replacePhotoBtn: 'Change photo',
        canvasLabel: 'Interactive resistor photo canvas',
        zoomGroupLabel: 'Zoom controls',
        zoomInLabel: 'Zoom in',
        zoomOutLabel: 'Zoom out',
        zoomResetBtn: 'Fit',
        zoomResetLabel: 'Reset zoom to fit',
        canvasGuide: 'Drag from one end of the resistor to the other',
      },
      status: {
        tracePrompt: 'Trace across the resistor body from end to end',
        tapSecondEnd: 'Tap the opposite end of the resistor',
        loadError: 'Could not load the image. Please try another file.',
        lineTooShort: 'Line is too short. Trace further across the full resistor body.',
        detectedBandOne: '1 band detected (drag ends to fine-tune)',
        detectedBands: '{count} bands detected (drag ends to fine-tune)',
      },
      analysisMeta: {
        bodyPrefix: 'Body',
        detectedCount: 'Bands found: {count}',
        bodyTypes: {
          beige: 'Beige (carbon film)',
          blue: 'Blue (metal film)',
          green: 'Pale green',
          gray: 'Gray / neutral',
          default: 'Standard',
        },
        orientation: {
          'tolerance-metallic': 'Auto-oriented via gold/silver band',
          'gap-asymmetry': 'Auto-oriented via band spacing',
          'color-rules': 'Oriented via color rules',
          ambiguous: 'Orientation uncertain (tap Flip to reverse)',
        },
      },
      result: {
        cardLabel: 'Decoded resistance and band editor',
        bandCountLabel: 'Number of bands',
        bandCountOption: '{count}-band',
        reverseBtn: 'Flip',
        reverseTitle: 'Reverse band order',
        bandsLabel: 'Color bands (tap to edit)',
        bandChipsLabel: 'Band color selectors',
        modeManual: 'Manual',
        modePhoto: 'From photo',
        eSeriesExactBadge: 'Match',
        eSeriesNearest: 'Nearest {series}: {value} ({sign}{diff}%)',
        nonStandard: 'Non-std',
        chipAriaLabel: '{role}: {color} ({meaning})',
        closeCallTitle: 'Close color match',
        dropdownAriaLabel: 'Select color for {role}',
      },
      roles: {
        digit1: 'Band 1',
        digit2: 'Band 2',
        digit3: 'Band 3',
        multiplier: 'Multiplier',
        tolerance: 'Tolerance',
        tempco: 'Temp. coefficient',
      },
      colors: {
        black: 'Black',
        brown: 'Brown',
        red: 'Red',
        orange: 'Orange',
        yellow: 'Yellow',
        green: 'Green',
        blue: 'Blue',
        violet: 'Violet',
        gray: 'Gray',
        white: 'White',
        gold: 'Gold',
        silver: 'Silver',
      },
      errors: {
        invalidBandCount: 'Band count must be 4, 5, or 6.',
        unknownColor: 'Contains an unknown band color.',
        invalidDigitColor: '{color} cannot be used for {role}.',
        invalidMultiplierColor: '{color} cannot be used for the multiplier band.',
      },
      warnings: {
        leadingBlack: 'Band 1 is Black (0). The resistor orientation may be reversed.',
        nonstandardTolerance: '{color} is not a standard tolerance band color.',
        nonstandardTempco: '{color} is not a standard temperature coefficient color.',
      },
      hints: {
        unexpectedCountOne:
          'Detected 1 band. Redraw the line across the full resistor body, or edit the color chips manually.',
        unexpectedCount:
          'Detected {count} bands. Redraw the line across the full resistor body, or edit the color chips manually.',
        closeCallItem: '{role} ({c1} / {c2})',
        listSep: ', ',
        closeCall: 'Close color calls on: {items}. Tap a chip to adjust if needed.',
        ambiguousOrientation:
          'Band orientation is uncertain. Tap "Flip" if the reading looks backwards.',
      },
      idleJokes: [
        {
          setup: '"Brown, black, red, gold… 1 kΩ again?"',
          punch: '"Yep—the \'usual\' order at every electronics workbench on Earth."',
        },
        {
          setup: '"Wait, is that band red, brown, or orange?!"',
          punch: '"Don\'t worry—even veteran engineers eventually surrender and grab the multimeter."',
        },
        {
          setup: '"Which end of a resistor am I supposed to read from?"',
          punch: '"Usually gold or silver goes last. Until a 1% metal-film hits you with brown on both ends."',
        },
        {
          setup: '"Mystery resistor found loose at the bottom of the parts bin…"',
          punch: '"I\'d offer at least 100 Ω of resistance to my past self for not labeling the bag."',
        },
        {
          setup: '"The tips say to place it on plain white paper."',
          punch: '"Step one: rescue it from the jumper-wire jungle on your desk."',
        },
        {
          setup: '"So, which AI model is decoding my photo?"',
          punch: '"None! Pure math and color spaces—not a single pixel leaves your browser."',
        },
        {
          setup: '"Yellow, violet, red… 4.7 kΩ!"',
          punch: '"The overworked workhorse pulled up to duty on every I2C bus in town."',
        },
        {
          setup: '"Why does my 1 MΩ resistor read wrong when I hold the leads?"',
          punch: '"Congratulations—your fingers are now a couple-megaohm resistor wired in parallel."',
        },
      ],
    },
  };

  function normalizeLang(lang) {
    if (typeof lang !== 'string') return null;
    const lower = lang.trim().toLowerCase();
    if (lower === 'ja' || lower.startsWith('ja-')) return 'ja';
    if (lower === 'en' || lower.startsWith('en-')) return 'en';
    return null;
  }

  function detectInitialLang(savedLang, navigatorLanguages, navigatorLanguage) {
    const saved = normalizeLang(savedLang);
    if (saved) return saved;

    const list =
      Array.isArray(navigatorLanguages) && navigatorLanguages.length > 0
        ? navigatorLanguages
        : navigatorLanguage
          ? [navigatorLanguage]
          : [];

    if (list.length > 0) {
      const primary = String(list[0] || '').trim().toLowerCase();
      if (primary === 'ja' || primary.startsWith('ja-')) return 'ja';
      return 'en';
    }
    return 'en';
  }

  function getValue(lang, keyPath) {
    const dict = MESSAGES[lang] || MESSAGES.ja;
    const parts = String(keyPath).split('.');
    let cur = dict;
    for (const part of parts) {
      if (cur && Object.prototype.hasOwnProperty.call(cur, part)) {
        cur = cur[part];
      } else {
        return undefined;
      }
    }
    return cur;
  }

  function format(template, params) {
    if (typeof template !== 'string' || !params) return template;
    return template.replace(/\{(\w+)\}/g, (match, key) =>
      Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
    );
  }

  function t(lang, keyPath, params) {
    const val = getValue(lang, keyPath);
    if (typeof val === 'string') return format(val, params);
    return val;
  }

  return {
    STORAGE_KEY,
    SUPPORTED_LANGS,
    MESSAGES,
    normalizeLang,
    detectInitialLang,
    getValue,
    format,
    t,
  };
});
