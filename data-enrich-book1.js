/* ==========================================================================
   Vocabulary Lab — data-enrich-book1.js   (DỮ LIỆU LÀM GIÀU — BẢN NHÁP)
   Phạm vi: Book 1, Unit 1 (20 từ). Trường: collocations, syn, ant, family, patterns, senses, contrast.
   Trạng thái: soạn bởi trợ lý AI, đã qua công cụ kiểm tra hình thức (tools/validate-data.js --strict)
   nhưng CHƯA được biên tập viên/giáo viên đọc duyệt về nghĩa và độ tự nhiên. Hãy duyệt trước khi mở rộng.
   Chưa có nghĩa tiếng Việt cho cụm từ (trường `vi` bỏ trống có chủ đích).
   Định dạng và quy tắc: docs/DATA_SCHEMA.md. Nạp qua BOOKS[...].enrich trong app.js.
   ========================================================================== */
window.VOCAB_ENRICH = window.VOCAB_ENRICH || {};
window.VOCAB_ENRICH.book1 = {
  "1-1": {
    "collocations": [
      {
        "p": "afraid of the dark",
        "ex": "Many children are afraid of the dark."
      },
      {
        "p": "afraid of heights"
      },
      {
        "p": "be afraid to ask"
      }
    ],
    "syn": [
      "scared",
      "frightened"
    ],
    "ant": [
      "brave",
      "fearless"
    ],
    "family": [
      {
        "w": "fear",
        "pos": "n."
      },
      {
        "w": "fear",
        "pos": "v."
      },
      {
        "w": "fearful",
        "pos": "adj."
      }
    ],
    "patterns": [
      "be afraid of + noun / V-ing",
      "be afraid to + verb"
    ],
    "contrast": [
      {
        "with": "scared",
        "note": "Both mean feeling fear, but we usually say a scared child, not an afraid child; afraid is mostly used after a verb such as be."
      }
    ]
  },
  "1-2": {
    "collocations": [
      {
        "p": "agree with someone"
      },
      {
        "p": "agree on a plan"
      },
      {
        "p": "agree to a request"
      }
    ],
    "syn": [
      "concur"
    ],
    "ant": [
      "disagree"
    ],
    "family": [
      {
        "w": "agreement",
        "pos": "n."
      },
      {
        "w": "disagree",
        "pos": "v."
      },
      {
        "w": "agreeable",
        "pos": "adj."
      }
    ],
    "patterns": [
      "agree with + person / opinion",
      "agree to + verb",
      "agree on + topic"
    ],
    "contrast": [
      {
        "with": "accept",
        "note": "Agree means to share an opinion or say yes; accept means to receive something willingly."
      }
    ]
  },
  "1-3": {
    "collocations": [
      {
        "p": "angry at someone"
      },
      {
        "p": "angry about the delay"
      },
      {
        "p": "get angry"
      }
    ],
    "syn": [
      "mad",
      "furious"
    ],
    "ant": [
      "calm"
    ],
    "family": [
      {
        "w": "anger",
        "pos": "n."
      },
      {
        "w": "angrily",
        "pos": "adv."
      }
    ],
    "patterns": [
      "be angry with / at + person",
      "be angry about + thing"
    ]
  },
  "1-4": {
    "collocations": [
      {
        "p": "arrive at the station"
      },
      {
        "p": "arrive in London"
      },
      {
        "p": "arrive on time"
      },
      {
        "p": "arrive late"
      }
    ],
    "syn": [
      "reach"
    ],
    "ant": [
      "depart",
      "leave"
    ],
    "family": [
      {
        "w": "arrival",
        "pos": "n."
      }
    ],
    "patterns": [
      "arrive at + a place or event",
      "arrive in + a city or country"
    ]
  },
  "1-5": {
    "collocations": [
      {
        "p": "attack the enemy"
      },
      {
        "p": "attack without warning"
      },
      {
        "p": "attack someone"
      }
    ],
    "syn": [
      "assault"
    ],
    "ant": [
      "defend"
    ],
    "family": [
      {
        "w": "attack",
        "pos": "n."
      },
      {
        "w": "attacker",
        "pos": "n."
      }
    ],
    "patterns": [
      "attack + person / place"
    ]
  },
  "1-6": {
    "collocations": [
      {
        "p": "the bottom of the page"
      },
      {
        "p": "at the bottom of the stairs"
      },
      {
        "p": "the bottom of the sea"
      }
    ],
    "syn": [
      "base"
    ],
    "ant": [
      "top"
    ],
    "family": [
      {
        "w": "bottomless",
        "pos": "adj."
      }
    ],
    "patterns": [
      "the bottom of + noun",
      "at the bottom (of)"
    ]
  },
  "1-7": {
    "collocations": [
      {
        "p": "a clever idea"
      },
      {
        "p": "a clever solution"
      },
      {
        "p": "a clever boy"
      }
    ],
    "syn": [
      "smart",
      "intelligent",
      "bright"
    ],
    "ant": [
      "foolish"
    ],
    "family": [
      {
        "w": "cleverly",
        "pos": "adv."
      },
      {
        "w": "cleverness",
        "pos": "n."
      }
    ]
  },
  "1-8": {
    "collocations": [
      {
        "p": "a cruel joke"
      },
      {
        "p": "cruel to animals"
      },
      {
        "p": "a cruel man"
      }
    ],
    "syn": [
      "unkind",
      "heartless"
    ],
    "ant": [
      "kind"
    ],
    "family": [
      {
        "w": "cruelty",
        "pos": "n."
      },
      {
        "w": "cruelly",
        "pos": "adv."
      }
    ],
    "patterns": [
      "be cruel to + person / animal"
    ]
  },
  "1-9": {
    "collocations": [
      {
        "p": "finally arrived"
      },
      {
        "p": "finally decided"
      },
      {
        "p": "finally found"
      }
    ],
    "syn": [
      "at last",
      "eventually"
    ],
    "family": [
      {
        "w": "final",
        "pos": "adj."
      },
      {
        "w": "final",
        "pos": "n."
      }
    ],
    "contrast": [
      {
        "with": "eventually",
        "note": "Finally often shows the end of a wait or the last step; eventually just says something happened after some time, often after a delay."
      }
    ]
  },
  "1-10": {
    "collocations": [
      {
        "p": "hide and seek"
      },
      {
        "p": "hide behind a tree"
      },
      {
        "p": "hid under the bed"
      }
    ],
    "syn": [
      "conceal"
    ],
    "ant": [
      "show",
      "reveal"
    ],
    "family": [
      {
        "w": "hidden",
        "pos": "adj."
      },
      {
        "w": "hideout",
        "pos": "n."
      }
    ],
    "patterns": [
      "hide from + person",
      "hide + thing + from + person"
    ]
  },
  "1-11": {
    "collocations": [
      {
        "p": "hunt for food"
      },
      {
        "p": "hunt for a job"
      },
      {
        "p": "hunt animals"
      }
    ],
    "syn": [
      "chase"
    ],
    "family": [
      {
        "w": "hunter",
        "pos": "n."
      },
      {
        "w": "hunt",
        "pos": "n."
      }
    ],
    "patterns": [
      "hunt for + thing"
    ]
  },
  "1-12": {
    "collocations": [
      {
        "p": "a lot of people"
      },
      {
        "p": "a lot of money"
      },
      {
        "p": "a lot better"
      }
    ],
    "syn": [
      "plenty",
      "many"
    ],
    "patterns": [
      "a lot of + noun",
      "a lot + comparative (a lot better)"
    ],
    "senses": [
      {
        "pos": "n.",
        "def": "An area of land used for a particular purpose, such as parking.",
        "ex": "We left the car in the parking lot."
      }
    ]
  },
  "1-13": {
    "collocations": [
      {
        "p": "in the middle of the road"
      },
      {
        "p": "the middle of the night"
      },
      {
        "p": "in the middle of nowhere"
      }
    ],
    "syn": [
      "center"
    ],
    "family": [
      {
        "w": "middle",
        "pos": "adj."
      }
    ],
    "patterns": [
      "in the middle of + noun / V-ing"
    ]
  },
  "1-14": {
    "collocations": [
      {
        "p": "wait a moment"
      },
      {
        "p": "at the moment"
      },
      {
        "p": "just a moment"
      },
      {
        "p": "for a moment"
      }
    ],
    "syn": [
      "second",
      "instant"
    ],
    "family": [
      {
        "w": "momentary",
        "pos": "adj."
      },
      {
        "w": "momentarily",
        "pos": "adv."
      }
    ],
    "patterns": [
      "for a moment (a short time)",
      "at the moment (now)"
    ]
  },
  "1-15": {
    "collocations": [
      {
        "p": "pleased with the result"
      },
      {
        "p": "pleased to meet you"
      },
      {
        "p": "very pleased"
      }
    ],
    "syn": [
      "happy",
      "glad",
      "delighted"
    ],
    "ant": [
      "displeased",
      "unhappy"
    ],
    "family": [
      {
        "w": "please",
        "pos": "v."
      },
      {
        "w": "pleasure",
        "pos": "n."
      },
      {
        "w": "pleasant",
        "pos": "adj."
      }
    ],
    "patterns": [
      "be pleased with + noun",
      "be pleased to + verb",
      "be pleased that + clause"
    ],
    "contrast": [
      {
        "with": "pleasant",
        "note": "Pleased describes how a person feels; pleasant describes something or someone that gives pleasure, such as a pleasant day."
      }
    ]
  },
  "1-16": {
    "collocations": [
      {
        "p": "promise to return"
      },
      {
        "p": "keep a promise"
      },
      {
        "p": "make a promise"
      },
      {
        "p": "break a promise"
      }
    ],
    "syn": [
      "swear",
      "vow"
    ],
    "family": [
      {
        "w": "promise",
        "pos": "n."
      },
      {
        "w": "promising",
        "pos": "adj."
      }
    ],
    "patterns": [
      "promise to + verb",
      "promise (that) + clause"
    ]
  },
  "1-17": {
    "collocations": [
      {
        "p": "reply to an email"
      },
      {
        "p": "reply to a letter"
      },
      {
        "p": "reply in writing"
      }
    ],
    "syn": [
      "answer",
      "respond"
    ],
    "ant": [
      "ask"
    ],
    "family": [
      {
        "w": "reply",
        "pos": "n."
      }
    ],
    "patterns": [
      "reply to + noun",
      "reply that + clause"
    ]
  },
  "1-18": {
    "collocations": [
      {
        "p": "safe and sound"
      },
      {
        "p": "feel safe"
      },
      {
        "p": "a safe place"
      },
      {
        "p": "play it safe"
      }
    ],
    "syn": [
      "secure",
      "protected"
    ],
    "ant": [
      "dangerous",
      "unsafe"
    ],
    "family": [
      {
        "w": "safety",
        "pos": "n."
      },
      {
        "w": "safely",
        "pos": "adv."
      }
    ],
    "patterns": [
      "be safe from + danger",
      "it is safe to + verb"
    ]
  },
  "1-19": {
    "collocations": [
      {
        "p": "play a trick on someone"
      },
      {
        "p": "a card trick"
      },
      {
        "p": "a magic trick"
      }
    ],
    "syn": [
      "prank"
    ],
    "family": [
      {
        "w": "trick",
        "pos": "v."
      },
      {
        "w": "tricky",
        "pos": "adj."
      }
    ],
    "patterns": [
      "play a trick on + person"
    ]
  },
  "1-20": {
    "collocations": [
      {
        "p": "dance well"
      },
      {
        "p": "well done"
      },
      {
        "p": "get well soon"
      },
      {
        "p": "as well as"
      }
    ],
    "syn": [
      "properly"
    ],
    "ant": [
      "badly",
      "poorly"
    ],
    "family": [
      {
        "w": "good",
        "pos": "adj."
      }
    ],
    "patterns": [
      "verb + well (dance well)",
      "well + past participle (well done)"
    ],
    "senses": [
      {
        "pos": "adj.",
        "def": "In good health.",
        "ex": "I am not feeling well today."
      },
      {
        "pos": "n.",
        "def": "A deep hole in the ground for getting water.",
        "ex": "They drew water from the well."
      }
    ]
  }
};
