// Produit par outils/etats.py : ne pas modifier à la main. Source : 5e-drs.fr, licence OGL.
const ETATS = [
 {
  "id": "a-terre",
  "nom": "À terre",
  "texte": "Une créature à terre n'a plus l'option que de ramper pour se déplacer, à moins de se relever et de mettre ainsi un terme à son état.\nLa créature subit un désavantage lors de ses attaques.\nSi un assaillant est à 1,50 mètre ou moins de la créature, il bénéficie d'un avantage lors de ses attaques contre la créature. Sinon, il subit un désavantage."
 },
 {
  "id": "assourdi",
  "nom": "Assourdi",
  "texte": "Une créature assourdie n'entend plus rien et rate automatiquement tous les tests de caractéristique faisant intervenir des capacités auditives."
 },
 {
  "id": "aveugle",
  "nom": "Aveuglé",
  "texte": "Une créature aveuglée ne voit plus rien et rate automatiquement tout test de caractéristique qui requiert la vue.\nLes jets d'attaque contre la créature bénéficient d'un avantage. Les attaques de la créature subissent un désavantage."
 },
 {
  "id": "charme",
  "nom": "Charmé",
  "texte": "Une créature charmée se trouve dans l'incapacité d'attaquer l'individu qui l'a charmée ou de le cibler avec une capacité ou un effet magique néfaste.\nL'individu qui a charmé la créature bénéficie d'un avantage pour toutes les interactions sociales avec celle-ci."
 },
 {
  "id": "empoigne",
  "nom": "Empoigné",
  "texte": "La vitesse d'une créature empoignée devient 0 et elle ne peut plus bénéficier de ses éventuels bonus de vitesse.\nCet état se termine si l'empoigneur est neutralisé.\nL'état se termine également si un effet emporte la créature empoignée au-delà de l'allonge de l'empoigneur ou de l'effet d'empoignade, comme cela arrive si une créature est projetée au loin par le sort vague tonnante."
 },
 {
  "id": "empoisonne",
  "nom": "Empoisonné",
  "texte": "Une créature empoisonnée souffre d'un désavantage lors de ses jets d'attaque et de ses tests de caractéristique."
 },
 {
  "id": "entrave",
  "nom": "Entravé",
  "texte": "La vitesse de la créature entravée tombe à 0 et elle ne peut plus bénéficier de ses éventuels bonus de vitesse.\nLes attaques qui visent la créature bénéficient d'un avantage, tandis que les attaques de la créature subissent un désavantage.\nLa créature souffre d'un désavantage lors de ses jets de sauvegarde de Dextérité."
 },
 {
  "id": "etourdi",
  "nom": "Étourdi",
  "texte": "Une créature étourdie est neutralisée, incapable de se déplacer et parle en balbutiant.\nLa créature rate automatiquement tous ses jets de sauvegarde de Force et de Dextérité.\nLes jets d'attaque qui visent la créature se font avec un avantage."
 },
 {
  "id": "inconscient",
  "nom": "Inconscient",
  "texte": "Une créature inconsciente est neutralisée, incapable de se déplacer et de parler et n'a pas conscience de ce qui l'entoure.\nLa créature lâche tout ce qu'elle tenait et tombe au sol.\nSi la créature reprend conscience, elle est à terre.\nLa créature rate automatiquement tous ses jets de sauvegarde de Force et de Dextérité.\nLes attaques qui visent la créature bénéficient d'un avantage.\nToute attaque qui touche la créature est obligatoirement un coup critique si l'assaillant se trouve dans un rayon de 1,50 mètre autour d'elle."
 },
 {
  "id": "invisible",
  "nom": "Invisible",
  "texte": "Il est impossible de voir une créature invisible à moins de recourir à la magie ou à un sens spécial. Quand il s'agit de se cacher, la créature est considérée comme en situation de visibilité nulle. Il est possible de détecter l'endroit où se trouve la créature si elle émet des sons ou laisse des traces.\nLes attaques visant une créature invisible souffrent d'un désavantage tandis que les attaques de la créature bénéficient d'un avantage."
 },
 {
  "id": "neutralise",
  "nom": "Neutralisé",
  "texte": "Une créature neutralisée est incapable d'effectuer une action ou une réaction."
 },
 {
  "id": "paralyse",
  "nom": "Paralysé",
  "texte": "Une créature paralysée est neutralisée et ne peut ni parler ni se déplacer.\nLa créature rate automatiquement tous ses jets de sauvegarde de Force et de Dextérité.\nLes attaques visant la créature bénéficient d'un avantage.\nToute attaque qui touche la créature est obligatoirement un coup critique si l'assaillant se trouve dans un rayon de 1,50 mètre autour d'elle."
 },
 {
  "id": "petrifie",
  "nom": "Pétrifié",
  "texte": "Une créature pétrifiée est transformée en substance solide inanimée (généralement en pierre), de même que tous les objets non-magiques qu'elle transporte. Le poids de la créature est multiplié par dix et elle ne vieillit plus.\nLa créature est neutralisée, ne peut plus ni parler ni se déplacer et n'a pas conscience de ce qui se passe autour d'elle.\nLes attaques qui visent la créature bénéficient d'un avantage.\nLa créature rate automatiquement tous ses jets de sauvegarde de Force et de Dextérité.\nLa créature est résistante à tous les types de dégâts.\nLa créature est immunisée contre le poison et les maladies, mais les poisons et maladies qui l'affectent déjà ne sont pas neutralisés, leurs effets sont juste suspendus."
 },
 {
  "id": "repousse",
  "nom": "Repoussé",
  "texte": "Une créature repoussée ne peut pas volontairement s'approcher à moins de 9 mètres de la créature (ou toute autre source) à l'origine de l'effet.\nLa créature ne peut plus utiliser de réaction.\nSes seules actions disponibles sont se précipiter et toute action permettant d'échapper à un effet qui l'empêche de se déplacer.\nSi la créature n'a nulle part où s'enfuir, elle peut utiliser l'action esquiver."
 },
 {
  "id": "sous-silence",
  "nom": "Sous silence",
  "texte": "Aucun son ne peut se créer dans la zone, ni la traverser.\nImpossible de lancer un sort à composante verbale (V).\nLa créature est assourdie tant qu’elle est entièrement dans la zone.\nElle est immunisée contre les dégâts de tonnerre tant qu’elle est entièrement dans la zone."
 },
 {
  "id": "surpris",
  "nom": "Surpris",
  "texte": "Une créature surprise est incapable de se déplacer.\nUne créature surprise ne peut entreprendre ni action ni réaction."
 },
 {
  "id": "terrorise",
  "nom": "Terrorisé",
  "texte": "Une créature terrorisée subit un désavantage lors de ses tests de caractéristique et de ses jets d'attaque tant que la source de sa frayeur se trouve dans son champ de vision.\nLa créature est incapable de se rapprocher de la source de sa frayeur de son plein gré."
 }
];
