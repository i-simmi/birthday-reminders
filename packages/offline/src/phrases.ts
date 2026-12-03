import type { Language, Relationship, Tone } from "@birthday/shared";

/**
 * The sentences a template greeting is built from. `{name}`, `{age}` and `{interest}` are filled in
 * by greetings.ts. The wording avoids adjectives that agree with the person's gender, because the
 * app does not ask for one: Hindi uses "आप", and Spanish and French use phrasing that fits anyone.
 */
export interface Phrases {
  openers: readonly string[];
  wishes: readonly string[];
  interest: readonly string[];
  age: readonly string[];
  milestone: readonly string[];
  closers: readonly string[];
}

export const PHRASES: Record<Language, Record<Tone, Phrases>> = {
  en: {
    warm: {
      openers: [
        "Happy birthday, {name}!",
        "Wishing you the happiest of birthdays, {name}.",
        "{name}, happy birthday!",
      ],
      wishes: [
        "I hope today is full of the people and things you love.",
        "May the year ahead be kind to you and bring plenty of good days.",
        "I hope you feel as loved today as you make everyone else feel.",
      ],
      interest: [
        "I hope there is time for {interest} today.",
        "May the coming year bring even more {interest}.",
      ],
      age: ["{age} looks good on you.", "Here's to everything {age} has in store."],
      milestone: [
        "Turning {age} is a big one, and you have earned every bit of the celebration.",
        "{age}! A milestone worth a proper party.",
      ],
      closers: ["Thinking of you today.", "With lots of love."],
    },
    funny: {
      openers: [
        "Happy birthday, {name}! Another lap around the sun, and you barely look dizzy.",
        "{name}, it's your birthday! The cake has been warned.",
        "Happy birthday, {name}! You're not older, you're a limited edition.",
      ],
      wishes: [
        "May your cake be large and your candle count stay a secret.",
        "Eat the cake first today. Rules are for the other 364 days.",
        "I'd tell a joke about your age, but I respect my elders.",
      ],
      interest: [
        "Go on, spend the whole day on {interest}. Doctor's orders.",
        "May nobody interrupt your {interest} today.",
      ],
      age: [
        "{age} already? Clearly the calendar is wrong.",
        "{age} is just a number. A slightly bigger one than last year.",
      ],
      milestone: [
        "{age}! That calls for a cake with structural support.",
        "Officially {age}: vintage, not old.",
      ],
      closers: ["Have a ridiculous amount of fun.", "Save me a slice."],
    },
    formal: {
      openers: [
        "Dear {name}, I wish you a very happy birthday.",
        "Dear {name}, many happy returns of the day.",
        "Dear {name}, please accept my warmest wishes on your birthday.",
      ],
      wishes: [
        "May the coming year bring you good health, happiness and success.",
        "I wish you a year of good health and continued success.",
        "May this year bring you every happiness.",
      ],
      interest: [
        "I hope the year ahead leaves you plenty of time for {interest}.",
        "May you find time to enjoy {interest} in the months ahead.",
      ],
      age: ["Congratulations on turning {age}.", "My best wishes as you turn {age}."],
      milestone: [
        "Congratulations on reaching {age}, a milestone well worth celebrating.",
        "Turning {age} is a fine occasion, and I send my sincere congratulations.",
      ],
      closers: ["With kind regards.", "With best wishes."],
    },
    poetic: {
      openers: [
        "Happy birthday, {name}. Another year has turned like a page.",
        "{name}, the sun has come round again to the day that is yours.",
        "For {name}, on the day the year begins again.",
      ],
      wishes: [
        "May your days be bright as candle flames and your nights be calm.",
        "May the year open slowly, like a door onto a garden.",
        "May what you hope for find its way to you, quietly, like morning light.",
      ],
      interest: [
        "May there be long, unhurried hours for {interest}.",
        "And may {interest} keep its small magic for you.",
      ],
      age: ["{age} years, each one a ring in a strong tree.", "{age} candles, and every one a small sun."],
      milestone: [
        "{age}: a hilltop with a long view both ways.",
        "At {age} the road widens, and the light is good.",
      ],
      closers: ["Happy birthday, with all my heart.", "May the day be gentle and the year be kind."],
    },
    text: {
      openers: [
        "Happy birthday {name}! Hope it's a great one!",
        "HBD {name}! Have the best day!",
        "Happy bday {name}! Thinking of you today!",
      ],
      wishes: ["Enjoy every minute.", "Cake soon?", "Celebrate properly!"],
      interest: ["Hope there's some {interest} in it.", "Go enjoy some {interest}!"],
      age: ["{age} suits you.", "Welcome to {age}!"],
      milestone: ["The big {age}!", "{age}! Huge."],
      closers: ["Talk soon.", "See you soon!"],
    },
  },
  hi: {
    warm: {
      openers: [
        "जन्मदिन की बहुत-बहुत शुभकामनाएँ, {name}!",
        "{name}, आपको जन्मदिन की ढेर सारी बधाई!",
        "जन्मदिन मुबारक हो, {name}!",
      ],
      wishes: [
        "आज का दिन आपके लिए ढेर सारी ख़ुशियाँ लेकर आए।",
        "आने वाला साल आपके लिए सुख और सेहत से भरा रहे।",
        "आप हमेशा ऐसे ही मुस्कुराते रहें।",
      ],
      interest: ["उम्मीद है आज {interest} के लिए भी समय मिलेगा।", "नए साल में {interest} का आनंद और बढ़े।"],
      age: ["{age} साल पूरे होने की बधाई।", "{age} की उम्र आप पर खूब जँचती है।"],
      milestone: ["{age}वाँ जन्मदिन बहुत ख़ास होता है, इसे खूब धूमधाम से मनाइए।", "{age} साल का यह पड़ाव मुबारक हो।"],
      closers: ["ढेर सारा प्यार।", "आज आपकी बहुत याद आ रही है।"],
    },
    funny: {
      openers: [
        "जन्मदिन मुबारक, {name}! एक साल और बीत गया और आप पर ज़रा भी असर नहीं।",
        "{name}, आज आपका दिन है! केक को ख़बर कर दी गई है।",
        "हैप्पी बर्थडे, {name}! आप पुराने नहीं हुए, बस और अनमोल हो गए हैं।",
      ],
      wishes: [
        "केक बड़ा हो और मोमबत्तियों की गिनती राज़ ही रहे।",
        "आज पहले केक, बाक़ी सब बाद में।",
        "उम्र पूछना मना है, केक खाना ज़रूरी है।",
      ],
      interest: ["आज पूरा दिन {interest} के नाम, कोई रोक-टोक नहीं।", "आज {interest} के बीच कोई आपको परेशान न करे।"],
      age: ["{age} साल? ज़रूर कैलेंडर में कोई गड़बड़ है।", "{age} तो बस एक संख्या है, पिछले साल से थोड़ी बड़ी।"],
      milestone: ["{age}! इतनी मोमबत्तियों के लिए बड़ा केक चाहिए।", "{age} साल: पुराने नहीं, क्लासिक।"],
      closers: ["खूब मस्ती कीजिए।", "मेरे लिए केक का एक टुकड़ा बचाकर रखिए।"],
    },
    formal: {
      openers: [
        "आदरणीय {name}, आपको जन्मदिन की हार्दिक शुभकामनाएँ।",
        "प्रिय {name}, जन्मदिन के शुभ अवसर पर आपको हार्दिक बधाई।",
        "आदरणीय {name}, आपके जन्मदिन पर मेरी शुभकामनाएँ स्वीकार करें।",
      ],
      wishes: [
        "ईश्वर करे आने वाला वर्ष आपके लिए स्वास्थ्य, सुख और सफलता लेकर आए।",
        "आपके उत्तम स्वास्थ्य और निरंतर सफलता की कामना है।",
        "यह वर्ष आपके जीवन में हर ख़ुशी लेकर आए।",
      ],
      interest: [
        "आशा है आने वाले वर्ष में आपको {interest} के लिए पर्याप्त समय मिलेगा।",
        "आने वाले महीनों में {interest} का आनंद बना रहे।",
      ],
      age: ["{age} वर्ष पूर्ण करने पर आपको बधाई।", "{age} वर्ष के होने पर शुभकामनाएँ।"],
      milestone: [
        "{age} वर्ष पूर्ण करना एक विशेष उपलब्धि है, इसके लिए हार्दिक बधाई।",
        "{age} वर्ष के इस महत्वपूर्ण पड़ाव पर आपको बधाई।",
      ],
      closers: ["सादर।", "शुभकामनाओं सहित।"],
    },
    poetic: {
      openers: [
        "जन्मदिन मुबारक, {name}। एक और साल किसी पन्ने की तरह पलट गया।",
        "{name}, सूरज फिर उसी दिन लौट आया है जो आपका है।",
        "{name} के लिए, उस दिन जब साल फिर से शुरू होता है।",
      ],
      wishes: [
        "आपके दिन दीयों की तरह रोशन रहें और रातें सुकून भरी हों।",
        "नया साल धीरे-धीरे खुले, जैसे किसी बाग़ का दरवाज़ा।",
        "जो भी आपकी चाह है, वह सुबह की धूप की तरह चुपचाप आप तक पहुँचे।",
      ],
      interest: ["{interest} के लिए लंबी, फ़ुर्सत भरी घड़ियाँ मिलें।", "और {interest} का जादू आपके लिए बना रहे।"],
      age: ["{age} साल, जैसे किसी मज़बूत पेड़ के {age} घेरे।", "{age} मोमबत्तियाँ, हर एक नन्हा सूरज।"],
      milestone: [
        "{age}: एक ऊँची पहाड़ी, जहाँ से दोनों ओर दूर तक दिखता है।",
        "{age} पर रास्ता चौड़ा होता है और रोशनी अच्छी।",
      ],
      closers: ["दिल से जन्मदिन की बधाई।", "दिन कोमल हो और साल मेहरबान।"],
    },
    text: {
      openers: [
        "हैप्पी बर्थडे {name}! आज का दिन शानदार रहे!",
        "जन्मदिन मुबारक {name}! खूब मज़े कीजिए!",
        "{name}, बर्थडे की ढेर सारी बधाई!",
      ],
      wishes: ["हर पल का मज़ा लीजिए।", "केक कब मिलेगा?", "आज जमकर जश्न मनाइए!"],
      interest: ["थोड़ा {interest} भी हो जाए।", "आज {interest} का मज़ा लीजिए!"],
      age: ["{age} आप पर जँचता है।", "{age} में स्वागत है!"],
      milestone: ["पूरे {age}!", "{age}! कमाल है।"],
      closers: ["जल्द बात करते हैं।", "जल्द मिलते हैं!"],
    },
  },
  es: {
    warm: {
      openers: [
        "¡Feliz cumpleaños, {name}!",
        "{name}, te deseo un cumpleaños muy feliz.",
        "¡Muchas felicidades en tu día, {name}!",
      ],
      wishes: [
        "Espero que hoy estés con la gente y las cosas que más quieres.",
        "Que el año que empieza te traiga muchos días buenos.",
        "Ojalá hoy sientas todo el cariño que das a los demás.",
      ],
      interest: [
        "Espero que hoy haya tiempo para {interest}.",
        "Que este año te traiga todavía más {interest}.",
      ],
      age: ["Los {age} te sientan muy bien.", "Brindo por todo lo que traen los {age}."],
      milestone: [
        "Cumplir {age} es algo grande, y mereces celebrarlo a lo grande.",
        "¡{age} años! Una fecha que merece una buena fiesta.",
      ],
      closers: ["Hoy pienso mucho en ti.", "Con mucho cariño."],
    },
    funny: {
      openers: [
        "¡Feliz cumpleaños, {name}! Otra vuelta al sol y ni te has mareado.",
        "{name}, ¡es tu cumpleaños! La tarta ya está avisada.",
        "¡Feliz cumpleaños, {name}! No cumples años, subes de nivel.",
      ],
      wishes: [
        "Que la tarta sea grande y el número de velas siga siendo un secreto.",
        "Hoy primero el postre. Las reglas son para los otros 364 días.",
        "Haría un chiste sobre tu edad, pero respeto a mis mayores.",
      ],
      interest: [
        "Dedica el día entero a {interest}. Receta médica.",
        "Que nadie interrumpa hoy tu rato de {interest}.",
      ],
      age: [
        "¿{age} ya? Seguro que el calendario se equivoca.",
        "{age} es solo un número. Un poco más grande que el del año pasado.",
      ],
      milestone: [
        "¡{age}! Eso pide una tarta con refuerzo estructural.",
        "Oficialmente {age}: de colección, no de segunda mano.",
      ],
      closers: ["Pásalo en grande.", "Guárdame un trozo de tarta."],
    },
    formal: {
      openers: [
        "{name}, le deseo un muy feliz cumpleaños.",
        "{name}, reciba mis mejores deseos en el día de su cumpleaños.",
        "{name}, muchas felicidades en su cumpleaños.",
      ],
      wishes: [
        "Que el próximo año le traiga salud, felicidad y éxito.",
        "Le deseo un año de buena salud y muchos logros.",
        "Que este año le traiga toda la felicidad posible.",
      ],
      interest: [
        "Espero que el año le deje tiempo de sobra para {interest}.",
        "Que en los próximos meses pueda disfrutar de {interest}.",
      ],
      age: ["Felicidades por sus {age} años.", "Mis mejores deseos al cumplir {age} años."],
      milestone: [
        "Felicidades por llegar a los {age}, una fecha que merece celebrarse.",
        "Cumplir {age} años es una gran ocasión; reciba mi más sincera felicitación.",
      ],
      closers: ["Un cordial saludo.", "Con mis mejores deseos."],
    },
    poetic: {
      openers: [
        "Feliz cumpleaños, {name}. Otro año ha pasado como una página.",
        "{name}, el sol ha vuelto al día que es tuyo.",
        "Para {name}, en el día en que el año vuelve a empezar.",
      ],
      wishes: [
        "Que tus días brillen como velas encendidas y tus noches sean tranquilas.",
        "Que el año se abra despacio, como una puerta a un jardín.",
        "Que lo que esperas llegue hasta ti en silencio, como la luz de la mañana.",
      ],
      interest: [
        "Que haya horas largas y sin prisa para {interest}.",
        "Y que {interest} conserve para ti su pequeña magia.",
      ],
      age: ["{age} años, cada uno un anillo en un árbol fuerte.", "{age} velas, y cada una un pequeño sol."],
      milestone: [
        "{age}: una colina con vistas largas hacia los dos lados.",
        "A los {age} el camino se ensancha y la luz es buena.",
      ],
      closers: ["Feliz cumpleaños, de todo corazón.", "Que el día sea amable y el año generoso."],
    },
    text: {
      openers: [
        "¡Feliz cumple {name}! ¡Que tengas un día genial!",
        "¡Felicidades {name}! ¡A disfrutar!",
        "¡Feliz cumple {name}! ¡Hoy me acuerdo mucho de ti!",
      ],
      wishes: ["Disfruta cada minuto.", "¿Para cuándo la tarta?", "¡Celébralo bien!"],
      interest: ["Que no falte {interest}.", "¡A disfrutar de {interest}!"],
      age: ["Los {age} te quedan genial.", "¡Ya son {age}!"],
      milestone: ["¡Los {age}, nada menos!", "¡{age}! Qué grande."],
      closers: ["Hablamos pronto.", "¡Nos vemos pronto!"],
    },
  },
  fr: {
    warm: {
      openers: [
        "Joyeux anniversaire, {name} !",
        "{name}, je te souhaite un très bel anniversaire.",
        "Bon anniversaire, {name} !",
      ],
      wishes: [
        "J'espère que cette journée sera remplie de tout ce que tu aimes.",
        "Que l'année qui commence t'apporte beaucoup de beaux jours.",
        "J'espère que tu recevras aujourd'hui autant d'affection que tu en donnes.",
      ],
      // The interest follows a colon so no article or elision has to agree with it ("de escalade" would be wrong).
      interest: [
        "J'espère qu'il y aura du temps aujourd'hui pour ce que tu aimes : {interest}.",
        "Que cette nouvelle année fasse une belle place à ta passion : {interest}.",
      ],
      age: ["{age} ans, ça te va très bien.", "À tout ce que tes {age} ans te réservent."],
      milestone: [
        "{age} ans, c'est un grand cap, et tu mérites une belle fête.",
        "{age} ans ! Un anniversaire qui mérite une vraie fête.",
      ],
      closers: ["Je pense fort à toi aujourd'hui.", "Avec toute mon affection."],
    },
    funny: {
      openers: [
        "Joyeux anniversaire, {name} ! Encore un tour du soleil, et même pas le tournis.",
        "{name}, c'est ton anniversaire ! Le gâteau a été prévenu.",
        "Joyeux anniversaire, {name} ! Tu ne vieillis pas, tu prends de la valeur.",
      ],
      wishes: [
        "Que le gâteau soit grand et que le nombre de bougies reste secret.",
        "Aujourd'hui, le dessert d'abord. Les règles, c'est pour les 364 autres jours.",
        "Je ferais bien une blague sur ton âge, mais je respecte mes aînés.",
      ],
      interest: [
        "Ordonnance du jour : une journée entière pour ta passion ({interest}).",
        "Que personne ne vienne déranger ton moment préféré : {interest}.",
      ],
      age: [
        "Déjà {age} ans ? Le calendrier se trompe sûrement.",
        "{age}, ce n'est qu'un chiffre. Un peu plus grand que l'an dernier.",
      ],
      milestone: [
        "{age} ans ! Il va falloir un gâteau renforcé.",
        "Officiellement {age} ans : un grand cru, pas une antiquité.",
      ],
      closers: ["Amuse-toi comme jamais.", "Garde-moi une part de gâteau."],
    },
    formal: {
      openers: [
        "{name}, je vous souhaite un très joyeux anniversaire.",
        "{name}, je vous adresse tous mes vœux à l'occasion de votre anniversaire.",
        "{name}, recevez mes meilleurs vœux pour votre anniversaire.",
      ],
      wishes: [
        "Que l'année à venir vous apporte santé, bonheur et réussite.",
        "Je vous souhaite une année de bonne santé et de belles réussites.",
        "Que cette année vous apporte toutes les joies possibles.",
      ],
      interest: [
        "J'espère que l'année vous laissera du temps pour ce qui vous tient à cœur : {interest}.",
        "Puissiez-vous profiter pleinement, dans les mois à venir, de ce que vous aimez : {interest}.",
      ],
      age: ["Toutes mes félicitations pour vos {age} ans.", "Mes meilleurs vœux pour vos {age} ans."],
      milestone: [
        "Félicitations pour vos {age} ans, une étape qui mérite d'être célébrée.",
        "Vos {age} ans sont une belle occasion ; recevez mes sincères félicitations.",
      ],
      closers: ["Bien cordialement.", "Avec mes meilleurs vœux."],
    },
    poetic: {
      openers: [
        "Joyeux anniversaire, {name}. Une année de plus s'est tournée comme une page.",
        "{name}, le soleil est revenu au jour qui est le tien.",
        "Pour {name}, au jour où l'année recommence.",
      ],
      wishes: [
        "Que tes jours brillent comme des bougies et que tes nuits soient calmes.",
        "Que l'année s'ouvre doucement, comme une porte sur un jardin.",
        "Que ce que tu espères vienne à toi sans bruit, comme la lumière du matin.",
      ],
      interest: [
        "Qu'il y ait de longues heures tranquilles pour ce que tu aimes : {interest}.",
        "Et que ta passion garde pour toi sa petite magie : {interest}.",
      ],
      age: [
        "{age} ans, comme autant d'anneaux dans un arbre solide.",
        "{age} bougies, et chacune est un petit soleil.",
      ],
      milestone: [
        "{age} ans : une colline d'où l'on voit loin des deux côtés.",
        "À {age} ans, le chemin s'élargit et la lumière est belle.",
      ],
      closers: ["Joyeux anniversaire, de tout cœur.", "Que la journée soit douce et l'année généreuse."],
    },
    text: {
      openers: [
        "Joyeux anniv {name} ! Passe une super journée !",
        "Bon anniversaire {name} ! Profite bien !",
        "Joyeux anniv {name} ! Je pense à toi aujourd'hui !",
      ],
      wishes: ["Profite de chaque minute.", "On le mange quand, ce gâteau ?", "Fête ça comme il faut !"],
      interest: ["Avec un peu de temps pour toi : {interest}.", "Au programme, j'espère : {interest} !"],
      age: ["{age} ans, ça te va bien.", "Bienvenue dans le club des {age} ans !"],
      milestone: ["{age} ans, rien que ça !", "{age} ans ! Énorme."],
      closers: ["On s'appelle vite.", "À très vite !"],
    },
  },
};

type Register = "informal" | "formal";

/** One sentence about the relationship. Formal greetings say "vous" and "usted", so they get their own wording. */
export const RELATION_LINES: Record<
  Language,
  Record<Register, Record<Exclude<Relationship, "other">, string>>
> = {
  en: {
    informal: {
      family: "I'm so glad we're family.",
      friend: "I'm lucky to have you as a friend.",
      colleague: "It's a pleasure to work with you.",
    },
    formal: {
      family: "I am grateful to have you in the family.",
      friend: "I am grateful for your friendship.",
      colleague: "It is a pleasure to work with you.",
    },
  },
  hi: {
    informal: {
      family: "आप हमारे परिवार की रौनक हैं।",
      friend: "आप जैसा दोस्त मिलना खुशकिस्मती है।",
      colleague: "आपके साथ काम करना हमेशा अच्छा लगता है।",
    },
    formal: {
      family: "आपका परिवार में होना हमारा सौभाग्य है।",
      friend: "आपकी मित्रता मेरे लिए बहुत मूल्यवान है।",
      colleague: "आपके साथ काम करना सदैव सुखद रहा है।",
    },
  },
  es: {
    informal: {
      family: "Qué suerte tenerte en la familia.",
      friend: "Qué suerte contar con tu amistad.",
      colleague: "Es un gusto trabajar contigo.",
    },
    formal: {
      family: "Es una suerte tenerle en la familia.",
      friend: "Agradezco mucho su amistad.",
      colleague: "Es un placer trabajar con usted.",
    },
  },
  fr: {
    informal: {
      family: "Quelle chance de t'avoir dans la famille.",
      friend: "Ton amitié compte beaucoup pour moi.",
      colleague: "C'est un plaisir de travailler avec toi.",
    },
    formal: {
      family: "C'est une chance de vous compter dans la famille.",
      friend: "Votre amitié compte beaucoup pour moi.",
      colleague: "C'est un plaisir de travailler avec vous.",
    },
  },
};
