// D-050 — Place les photos et la vidéo du propriétaire (dossier « Telegram Desktop ») dans les emplacements
// d'images et de vidéos du modèle. Chaque fichier cible garde son nom et ses dimensions : aucun composant ne change.
// Recadrage : centré sur le sujet (fx, fy en fraction de la source), resserré si besoin pour que le sujet reste
// dans le cadre « cover » le plus étroit et le plus large relevés par photo-slots.mjs (1440/810/390).
// Affiches = première image de leur vidéo. Vidéos (ignorées par git) régénérées ici avec ffmpeg-static.
// Usage : node scripts/rewrite/photos.mjs [--cache=.cache/photos] [--no-videos] [--only=<début de nom>,…  (photos à refaire ; « none » : aucune)]
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const sharp = require('sharp'); const FFMPEG = require('ffmpeg-static');
sharp.cache(false); // sinon libvips garde la cible ouverte et Windows refuse de la réécrire
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const SRC = 'Telegram Desktop', IMG = 'public/assets/images', VID = 'public/assets/videos';
const CACHE = arg('cache', '.cache/photos'); fs.mkdirSync(CACHE, { recursive: true });
const SLOTS = JSON.parse(fs.readFileSync(new URL('./photo-slots.json', import.meta.url), 'utf8'));
const HERE = path.dirname(fileURLToPath(import.meta.url));

// cible → [source, fx, fy, largeur du cadrage en fraction de la source (portraits ronds/carrés)]
const PHOTOS = {
  // global : avatar de Lys (contact, auteur), photo du bouton contact du menu, avatars communauté, partage, icône
  'I0Zin8u1THTGGeYzoOdXdo8LGQ8.jpg': ['IMG_1157', 0.49, 0.47],
  'Jfjs0nvrWkQ5vWOcalwIPI1ovEU.jpeg': ['IMG_8003', 0.43, 0.66, 0.62],
  'jnuF1GFrbXtojrngr7MkxH565Q.jpg': ['IMG_5084', 0.42, 0.32, 0.32],
  'r24iki3ocpS0eDELKDxFqrtWvE.jpg': ['IMG_5089', 0.3, 0.44, 0.32],
  'NgND3aThhFzx3wouexK6EF7Wm4.jpg': ['IMG_9344', 0.5, 0.27],
  // couvertures des 6 projets (FInAB, Royal Fashion Event, podcast, pagne, coulisses, ゆめ)
  'uQzt05iescwLlC6DKg4M1qwR6o.jpg': ['IMG_9346', 0.47, 0.24],
  '7lmRyzySl3tRUJAR0FTAuBtPBtM.jpg': ['IMG_2510', 0.55, 0.29],
  'NuuceAGvddP5JL0LEhEjp8bdnM.jpg': ['IMG_2519', 0.5, 0.5],
  'r7Srjn5YojuM8eQrAW1Mlzsb4.jpg': ['IMG_5105', 0.4, 0.22],
  'KAdttoufdbmENPnQbvgvJksBwm4.jpg': ['IMG_0957', 0.48, 0.3],
  'mDP6cFLJa8AkD35JWeKaC5TpHA.jpg': ['IMG_8001', 0.42, 0.6],
  // accueil
  'TuRLGK3mEZRYyPgrKdtjwj6TKxM.jpeg': ['IMG_0960', 0.45, 0.45],
  'BOaxMUc8EHCGgQUwQ0NELClE1U.jpg': ['IMG_5092', 0.5, 0.36],
  'Pvg65dRGYEkffGzS24z71aAheT0.jpg': ['IMG_5300', 0.4, 0.45],
  'kP9y3f68sbv1icRVUmBXDlIfu0I.png': ['IMG_2888', 0.44, 0.45],
  'AgAKhYFyXNgfrvcXhbkrSnOv8.jpg': ['LS09725', 0.62, 0.45],
  'HBR3eOr0XBTGww0Lb6ZuOVFmics.jpg': ['IMG_5102', 0.5, 0.35],
  'Q2yUtgoIkkiZN1HbPx6lDdzQ5MM.jpg': ['IMG_1099', 0.45, 0.38],
  '7A9ugBPbexLNiH3INz3cZ7U8xtI.jpg': ['IMG_4633', 0.5, 0.4],
  'PS60XMyUZk3sS97cmhWOwmpR1o.jpg': ['IMG_1233', 0.53, 0.48],
  'mYGjKrp0gW5PReDsl8CDmODKzoc.jpeg': ['IMG_8002', 0.45, 0.55],
  'O83WqKF5apvVU9qmpgDRLbAvWyo.jpg': ['IMG_0955', 0.45, 0.42],
  'OJ7FFbgKuSOxXFrM0pc3gbYUoBI.jpg': ['IMG_1299', 0.52, 0.4],
  'h0uF4ecVvj33A97za3PYY3KMg.jpg': ['IMG_4329', 0.42, 0.45],
  'aln56RYSsLI44dsw9rKWKszI.jpg': ['IMG_4641', 0.5, 0.45],
  'qFx0jVWZOTXHIO7pJZv4u9II6pc.jpg': ['IMG_4629', 0.47, 0.35],
  'oFVfmzxyuOiWHh75wpJjFBD4v30.jpg': ['IMG_4640', 0.43, 0.4],
  'KbaOaL2nPH8aFx7C9W4y1tSaK0I.jpg': ['IMG_0956', 0.5, 0.45],
  'gWmaJhufEDCtHLXnEYjX9fqOykM.webp': ['LS09727', 0.45, 0.42],
  'XCY5hpPBRBS6cdWzaAWas5dffkA.jpg': ['IMG_0614', 0.42, 0.36, 0.8],
  'foJh1zwI8ZAzyJVfsEgIaSkdMjk.jpg': ['IMG_1297', 0.48, 0.31, 0.65],
  'qV50KoxOEdTy8EP8lnobhyGqbzE.jpg': ['IMG_2891', 0.5, 0.15, 0.5],
  'EYivEG50p7YL92jdB9h51wLz4iU.jpg': ['IMG_2502', 0.5, 0.4],
  // studio
  'Fcz0H6OyRLSzO1j6CmBZCeoCrYA.jpg': ['IMG_4625', 0.47, 0.42],
  'nSbtH034kMtV4RIIQvLQWKUqNE.jpg': ['IMG_2513', 0.5, 0.5],
  '0d8RfpcfGGwdXWT0Qp7kuUbdgo.png': ['LS09724', 0.33, 0.45, 0.7],
  // journal
  'QScxeG0hFA9OqTSpKLf3gz2xrk.jpeg': ['IMG_2512', 0.47, 0.32],
  'flVP3AWr4maQWn3qiFyeFYgkc.jpeg': ['IMG_3054', 0.45, 0.45],
  'ZpxY6EqIMMqzzyJ6gL7tXpVEO5E.jpg': ['IMG_0609', 0.5, 0.36],
  '6oZOHgmZZVkcK3G0Wiee0kkF5AI.jpg': ['IMG_2889', 0.5, 0.44],
  'k15t4NH13VUuxLJcDCP4aIums.jpg': ['IMG_1541', 0.42, 0.5],
  '3WFEUak51uY8vHBvH8hhaIvI.jpg': ['IMG_4630', 0.55, 0.45],
  '1I2rFExVypdmLtMAuiNjBMIHg.jpg': ['IMG_5090', 0.5, 0.45],
  '2eiFPxAgnGHeZbpcEWbmMREckg.jpg': ['IMG_4647', 0.55, 0.4],
  // projet FInAB (gucci)
  'h3icUTnWizQdQsVQGnkVb5Z3l8o.jpg': ['IMG_0612', 0.45, 0.4],
  '0WiQ2gVQdA7SXFYMVwJfrQjc6sc.jpg': ['IMG_0035', 0.45, 0.4],
  '7rrGQ6Ge1y1mkQ6b5OhhcbQqCrA.jpg': ['IMG_0610', 0.5, 0.28],
  '29UyMzSDohFSQILssUMmUdYWbrc.webp': ['IMG_0611', 0.47, 0.35],
  'cjIzGb0vpxH9qirVkdq3Jxwew.webp': ['IMG_0613', 0.47, 0.3],
  'LhL3rQBqjBSuTVI4j8fZ98TMz8.jpg': ['IMG_9347', 0.48, 0.3],
  // projet Royal Fashion Event (chanel)
  'zZkUNfhYvO9rkG9BUPcqRnwaES4.jpg': ['IMG_2507', 0.55, 0.45],
  'AkfkAZg7VDUSHERrsXGu1ocBVLw.jpg': ['IMG_2503', 0.42, 0.33],
  'BwJuRkmVii0M79EIpuKU7pMF2k.jpg': ['IMG_2504', 0.48, 0.33],
  'GcvKkDO27IsRDlJfH0UVKmmgzcs.jpg': ['IMG_2506', 0.47, 0.33],
  'IF3nI7pZx5dx9jaOz7RrjwLDWSE.jpg': ['IMG_2508', 0.4, 0.38],
  'aV7Bvg4B8UKAz38yRHkjPEmiQYo.jpg': ['IMG_2505', 0.42, 0.33],
  'kmNPpdMzKtgnYgsr9piGQpLv0.jpg': ['IMG_4632', 0.5, 0.22, 0.3],
  // projet podcast (puma)
  'TWooaK1PsmP1qXlywA1eIbMcKs.jpg': ['IMG_1293', 0.5, 0.32],
  '2l2yYUNhrZuSLH81bcy3HzmFhA.jpg': ['IMG_1298', 0.5, 0.35],
  '6nQxdCnqBlCbBOZC10XrYQvlq8.webp': ['IMG_1292', 0.5, 0.38],
  'B5jitr5HBvgcH1U5u21XIHsAs.webp': ['IMG_1294', 0.5, 0.4],
  'RkznuFvbN0ALlDcHmuky94YkT0.webp': ['IMG_1295', 0.47, 0.4],
  'uYLuy42TqqjASzD3H8fhGGMwWok.webp': ['IMG_1296', 0.5, 0.36],
  // projet pagne (adidas)
  'hm4zWE7UjPJyIilngXJFvImwCsI.jpg': ['IMG_5101', 0.5, 0.3],
  'pwrWsR60wFQDNk9bGB1AIhga3fw.jpg': ['IMG_5094', 0.47, 0.5],
  'fg1lKx6Ci7azevbzMDWHd33Zfto.jpg': ['IMG_5100', 0.5, 0.5],
  'ZMqKjTmOjhzdHKOz95Ud1hCkkyE.jpg': ['IMG_5091', 0.5, 0.5],
  'bOH8872QbdPSBh4K65q20cz7wJM.jpg': ['IMG_5104', 0.5, 0.5],
  'cJxBUFwi5GJiHGsZCRFfssKds.jpg': ['IMG_5103', 0.5, 0.45],
  'wmCXxMvLuQShjQDJcUSvgLsm22U.jpg': ['IMG_4631', 0.46, 0.32, 0.5],
  // projet coulisses (nike)
  'uuHYE7vgUVx4UIn6HdeHEtH4TOY.jpg': ['IMG_1230', 0.45, 0.42],
  'mdsEuPaeYjfpZmPN0NdSKpCL4.jpg': ['IMG_1231', 0.5, 0.45],
  '2TVTG9dQO7LJ72x2VIUn7VzLV4.jpg': ['IMG_1235', 0.55, 0.5],
  'C6bwpul41clWAlGAceZHD1HQPjA.jpg': ['IMG_1234', 0.5, 0.55],
  'hm8br9ppRM8ERCQpuw5WVS7bY.jpg': ['IMG_1542', 0.45, 0.55],
  'lRjUmmTomkvk0AJhRiaKSHsNU.jpg': ['IMG_1544', 0.45, 0.55],
  'vYkZKfVlTI2OpUJtQqk7JUKF8.jpg': ['IMG_1545', 0.45, 0.55],
  'ZqBtGmrGoovwEbANFKk2HODU0PA.jpg': ['IMG_1546', 0.45, 0.55],
  'WzkIu8sGLZztBhJ1gSBTrWwzI.jpg': ['IMG_1232', 0.35, 0.4],
  'Kq8enNytXAX3WWNLXgfNsBs3C1M.jpg': ['IMG_1543', 0.43, 0.38, 0.6],
  // projet ゆめ (under-armour)
  'vnm9m0Uei6UhjZqXwDd1J8XX77c.jpg': ['IMG_8004', 0.45, 0.62],
  'OTjft5MCpe1ZIm83rHxbvtd91Is.jpg': ['IMG_7998', 0.45, 0.58],
  'SG02Z58TlwLtrf5kZ1Ovewhv78.jpg': ['IMG_7999', 0.45, 0.58],
  '8DdK1PW6D47U4dZVHY3BzUAsiQ.jpg': ['IMG_8005', 0.45, 0.58],
  'ADEYBq7Wf4XmgvtnCjS0GtpFhY.jpg': ['IMG_8003', 0.45, 0.58],
  'Qrq41RDwWjYez6cdKCt0QDIqRQw.jpg': ['IMG_2890', 0.5, 0.44],
  'twFq2C702WAlYFgUMOigfzXxmc.jpg': ['IMG_2892', 0.5, 0.45],
  'eXa2q6JhWPIKKCjgvGkAgj0CckI.jpg': ['IMG_0712', 0.5, 0.45],
  'xrmKRvB9dpGe31Rj3chvWIsGjo.jpg': ['IMG_2893', 0.45, 0.45],
};

// vidéos : [fichier, largeur, hauteur, affiche (première image), clips]
const VIDEOS = [
  { out: 'o74zvFwrxG1ofp4gdhRqo1Ujgk.mp4', w: 1920, h: 1080, poster: 'uQzt05iescwLlC6DKg4M1qwR6o.jpg', hold: 1.6, fade: 0.6, stills: [['IMG_9345', 0.47, 0.25], ['IMG_9344', 0.5, 0.27], ['IMG_9347', 0.48, 0.3]] },
  { out: 'P6zBrhqzsUREEaheE1XVmPcM6M.mp4', w: 2048, h: 1080, poster: 'ifw30dMETSOlZDGwqwQVUxIALY.jpg', first: ['IMG_0712', 0.5, 0.45], hold: 1.6, fade: 0.5,
    stills: [['IMG_0612', 0.45, 0.2], ['IMG_0613', 0.47, 0.22], ['IMG_0611', 0.47, 0.25], ['IMG_0713', 0.6, 0.45], ['IMG_0610', 0.5, 0.2], ['IMG_0609', 0.5, 0.3], ['IMG_0035', 0.45, 0.3]] },
  { out: 'V3ybBeZxp5aiQvQwxbsc72F4V4.mp4', w: 1008, h: 1440, poster: 'WigME9FAJdZx9jQu2PhxXL8Pc9M.jpg', first: ['IMG_1095', 0.45, 0.45], hold: 0.45, fade: 0.2,
    stills: ['IMG_1096', 'IMG_1098', 'IMG_1099', 'IMG_1100', 'IMG_1101', 'IMG_1102'].map((id) => [id, 0.45, 0.45]) },
  { out: 'rjNIvMHRogDJaHfneCJlZtXM.mp4', w: 1080, h: 1440, poster: 'FbhJf8mYmDiQSJihxpqFmhRJxU.jpg', first: ['IMG_4321', 0.42, 0.45], hold: 0.35, fade: 0.15,
    stills: ['IMG_4322', 'IMG_4323', 'IMG_4324', 'IMG_4325', 'IMG_4326', 'IMG_4327', 'IMG_4328', 'IMG_4329', 'IMG_4330', 'IMG_4331', 'IMG_4332'].map((id) => [id, 0.42, 0.45]) },
  // coulisses du podcast : la photo IMG_2519 (affiche) se fond dans la vidéo IMG_2520 puis y revient (boucle sans saut)
  { out: 'LYIGz8CY670o999qJep8WeHqgzM.mp4', w: 1080, h: 1350, poster: 'NuuceAGvddP5JL0LEhEjp8bdnM.jpg', hold: 0.6, fade: 0.6, mov: 'IMG_2520.MOV' },
];

// textes alternatifs du modèle → description des nouvelles photos (les alt vides et « Portrait de Lys Sama » restent)
const ALTS = [
  ['Gros plan d’un mannequin aux lunettes de soleil enveloppantes couvertes de gouttes d’eau', 'Lys Sama en chemise de satin verte et jupe en jean devant un mur de wax'],
  ['Mannequin appliquant une crème sur sa joue devant un fond clair', 'Invitée en hijab et robe imprimée au Royal Fashion Event'],
  ['Coureur en veste de pluie rouge et casquette noire sur une côte brumeuse', 'Lys Sama au micro, béret en jean et téléphone en main'],
  ['Gros plan d’une joueuse de tennis tressée regardant par-dessus sa raquette', 'Mannequin en bustier de pagne bleu et jupe à écailles, en studio'],
  ['Athlète laçant des chaussures orange et blanches sur une piste', 'Vidéaste riant entre des stabilisateurs de caméra, en coulisses'],
  ['Athlète souriante en débardeur noir après l’effort', 'Lys Sama souriante sous un béret en jean, lumière violette'],
  ['Mains tenant des canettes OMG au-dessus d’un billard', 'Mannequin en tenue de pagne bleu, bras levé, en studio'],
  ['Ordinateur portable posé sur une chaise blanche affichant un site', 'Deux invitées au défilé de mode, devant le décor doré'],
  ['Coin d’un téléphone noir imprimé « Made for Creatives »', 'Intervenante expliquant son propos lors du talk « Ta santé, ton choix »'],
  ['Deux mannequins au rouge à lèvres orange posant joue contre joue', 'Jeune femme lisant sur son téléphone au milieu du public'],
  ['Équipe en discussion dans un atelier lumineux', 'Trois participantes réunies devant le décor « Ta santé, ton choix »'],
  ['Photo en noir et blanc d’une équipe posant ensemble', 'Détail d’une robe imprimée turquoise et brune'],
  ['Photo en noir et blanc d’une partie de baby-foot', 'Photo en noir et blanc d’une main tenant un téléphone pendant un concert'],
  ['Black and white photo of the studio team posing together', 'Detail of a turquoise and brown printed dress'],
  ['Black and white photo of the team playing table football', 'Black and white photo of a hand holding a phone at a concert'],
  ['Gros plan de lèvres rouges brillantes', 'Deux invitées posant ensemble au Royal Fashion Event'],
  ['Silhouette en noir et blanc encadrée par des mains tendues', 'Intervenante au micro, assise dans un fauteuil rouge'],
  ['Cheval noir portant une guirlande de fleurs dans un champ', 'Lys Sama posant entre deux vidéastes accrédités au FInAB'],
  ['Main chromée tendue près d’un halo de lumière arc-en-ciel', 'Jeune femme en gilet ajouré violet et jupe en jean dégradé dans un jardin'],
  ['Silhouette en capuche blanche assise en tailleur, une lumière rouge sur les yeux', 'Invitée au bonnet en crochet sur un plateau aux néons verts'],
  ['Femme en tenue blanche marchant avec un sac à main devant un mur blanc', 'Intervenante souriante lors du talk « Ta santé, ton choix »'],
  ['Femme penchée hors d’une voiture ancienne à la montagne', 'Mannequin de dos en corset de pagne bleu, regard par-dessus l’épaule'],
  ['Fleur colorée floue sur fond gris', 'Deux amies souriantes, gâteau et boisson à la main'],
  ['Mannequin aux lunettes de soleil argentées, cheveux mouillés', 'Lys Sama sur le tapis rouge du FInAB, en vert et jean'],
  ['Mannequin aux lunettes enveloppantes, de l’eau jaillissant autour de son visage', 'Lys Sama consultant son téléphone, coiffée d’un calot'],
  ['Trois grands cartons kraft alignés', 'Lys Sama aux côtés d’un vidéaste accrédité au FInAB'],
  ['Cartons kraft éparpillés sur un sol blanc', 'Lys Sama posant avec un photographe au FInAB'],
  ['Vue de dessus de rangées de cartons kraft', 'Lys Sama en haut vert et jupe en jean, mains sur les hanches'],
  ['Pile de cartons d’expédition kraft sur une surface blanche', 'Lys Sama en pied devant des tissus wax colorés'],
  ['Boîtes d’emballage noires empilées, imprimées 006', 'Détail d’une robe imprimée turquoise près d’une chaise dorée'],
  ['Flacon pompe noir posé sur des pierres sombres', 'Invitée en hijab de profil, entourée de photographes'],
  ['Flacon compte-gouttes noir sur des pierres sombres', 'Invitée en hijab et robe sirène imprimée devant le mur du Royal Fashion Event'],
  ['Flacon noir couché sur des pierres sombres', 'Deux invitées posant ensemble, robe imprimée et ensemble orange'],
  ['Petit pot noir parmi des pierres sombres et des fleurs séchées', 'Invitée en hijab aux boucles d’oreilles dorées, en coulisses'],
  ['Pot cosmétique noir sur une pierre dans une brume légère', 'Invitée en robe sirène sur le tapis rouge du Royal Fashion Event'],
  ['Homme en doudoune blanche, flou de mouvement autour de lui', 'Animatrice au micro ajustant son foulard rayé'],
  ['Homme en doudoune blanche entouré de tissu tourbillonnant', 'Animatrice souriante au micro, maillot « Cotonou City »'],
  ['Écran d’ordinateur affichant une affiche noir et blanc au texte rouge', 'Animatrice à lunettes au micro, rideau violet'],
  ['Bureau avec écran, clavier et souris affichant l’affiche', 'Animatrice consultant ses notes au micro'],
  ['Ordinateur portable et téléphone affichant l’affiche de la campagne', 'Animatrice au micro, regard baissé, foulard rayé'],
  ['Téléphone posé contre un mur affichant une affiche rouge et blanche', 'Animatrice au micro face à la caméra, rideau violet'],
  ['Joueuse de tennis allongée sur un court bleu parmi des balles, raquette en main', 'Duo de mannequins en pagne bleu, épaule contre épaule'],
  ['Joueuse de tennis en sweat bleu allongée sur le court, entourée de balles', 'Mannequin en bustier de pagne bleu, main près du visage'],
  ['Joueuse de tennis à visière allongée sur le court, tendant la main vers l’objectif', 'Mannequin en pagne bleu, bras levé, grimace joueuse'],
  ['Joueuse de tennis vue à travers une raquette, des balles au-dessus', 'Trois mannequins de dos en tenues de pagne lacées'],
  ['Joueuse de tennis en sweat bleu assise au bord du court', 'Duo de mannequins en tenues de pagne assorties, en pied'],
  ['Joueuse de tennis allongée sur un court bleu, des balles autour d’elle', 'Mannequin photographiant son partenaire assis au sol'],
  ['Joueur de basket en blouson universitaire et chaussettes à damier, accroupi avec un ballon sur fond rouge', 'Jeune femme filmant avec son téléphone au cœur du public'],
  ['Joueur de basket en maillot à motifs et short en jean posant sur fond rouge', 'Jeune femme debout au milieu du public d’un événement'],
  ['Joueur de basket en bomber noir, agenouillé près d’un ballon sur fond rouge', 'Spectatrice consultant son téléphone dans la foule'],
  ['Joueur de basket en bomber noir assis sur fond rouge', 'Public assis et attentif lors d’un événement'],
  ['Joueur de basket en maillot à motifs tendant la main vers l’objectif sur fond rouge', 'Invitée assise sur un plateau aux néons verts, sourire en coin'],
  ['Joueur de basket accroupi en bomber et chaussettes à damier sur fond rouge', 'Invitée assise sur un plateau aux néons verts, mains croisées'],
  ['Joueur de basket accroupi, mains tendues, sur fond rouge', 'Invitée riant sur un plateau aux néons verts'],
  ['Joueur de basket agenouillé et souriant sur fond rouge', 'Invitée sur une chaise blanche, plateau aux néons verts'],
  ['Joueur de basket en blouson universitaire tenant un ballon sur fond rouge', 'Lys Sama aux tresses cuivrées, téléphone en main dans la foule'],
  ['Gros plan d’un bras d’athlète tenant la poignée d’un rameur', 'Lys Sama ajustant son béret en jean, tête baissée'],
  ["Close-up of an athlete's arm gripping a rowing machine handle", 'Lys Sama adjusting her denim beret, head lowered'],
  ['Poignet levé portant une montre connectée noire sur un ciel pâle', 'Portrait de Lys Sama en béret en jean, lumière violette et verte'],
  ['Montre connectée au poignet dans une lumière douce', 'Lys Sama souriante, béret en jean et tresses cuivrées'],
  ['Poids noirs rangés sur une étagère flottante', 'Lys Sama en béret en jean, regard vers l’objectif'],
  ['Silhouette d’une athlète agenouillée sur un reformer', 'Lys Sama riant sous un béret en jean'],
  ['Athlète s’entraînant sur un reformer', 'Jeune femme en gilet ajouré violet dans une allée de jardin'],
  ['Athlète en gainage latéral au lever du soleil', 'Jeune femme en gilet ajouré violet, mains jointes, dans un jardin'],
  ['Kettlebells et haltères noirs sur un socle noir', 'Intervenante au micro sur un canapé bleu lors d’un talk'],
  ['Sac de sport noir, carnet et casque posés sur une table', 'Jeune femme assise dans un fauteuil en rotin lors d’une discussion'],
  ["alt: 'Rafael Costa'", 'alt: "Portrait de Lys Sama"'],
  ["alt: 'Henrik Vinje'", 'alt: "Portrait de Lys Sama"'],
];

// ---------------------------------------------------------------------------------------------------------
// IMG_1292…1299 n'existent qu'en CR3 (lus par sharp) ; « IMG_5300.jpg (1).jpeg » est un doublon
const srcFiles = Object.fromEntries(fs.readdirSync(SRC).filter((f) => !/\.MOV$|\(1\)/i.test(f))
  .map((f) => [f.split('.')[0].replace('LESHANGO-OCULUS-MUSIC-FEST-02-7-', 'LS'), path.join(SRC, f)]));

// source normalisée (orientation EXIF appliquée, sRGB) ; HEIC décodé par heic2png.py (tuiles HEVC → ffmpeg)
async function source(id) {
  const out = path.join(CACHE, id + '.jpg');
  if (fs.existsSync(out)) return out;
  const f = srcFiles[id]; if (!f) throw new Error('source introuvable : ' + id);
  let input = f;
  if (/\.heic$/i.test(f)) { execFileSync('python', [path.join(HERE, 'heic2png.py'), FFMPEG, CACHE, f]); input = path.join(CACHE, id + '.png'); }
  await sharp(input, { failOn: 'none', limitInputPixels: false }).rotate().toColourspace('srgb').jpeg({ quality: 95 }).toFile(out);
  if (input !== f) fs.rmSync(input);
  return out;
}

// cadrage : rectangle au rapport de la cible, centré sur (fx, fy) ; resserré (zoom ≤ 1,6, agrandissement ≤ 1,25)
// tant que le sujet s'écarte du centre de plus d'un quart de la partie visible dans le cadre extrême.
export function cropBox(W, H, tw, th, fx, fy, wFrac, [amin, amax] = [tw / th, tw / th]) {
  const A = tw / th;
  let cw = wFrac ? wFrac * W : W / H > A ? H * A : W, ch = cw / A;
  if (ch > H) { ch = H; cw = H * A; }
  const tx = Math.max(0.03, Math.min(1, amin / A) / 4), ty = Math.max(0.03, Math.min(1, A / amax) / 4);
  let best;
  for (let z = 1; z <= 1.6001; z += 0.02) {
    const w = cw / z, h = ch / z;
    if (z > 1 && w < tw / 1.25) break;
    const left = Math.min(Math.max(fx * W - w / 2, 0), W - w), top = Math.min(Math.max(fy * H - h / 2, 0), H - h);
    const dx = (fx * W - left - w / 2) / w, dy = (fy * H - top - h / 2) / h;
    best = { left: Math.round(left), top: Math.round(top), width: Math.round(w), height: Math.round(h), z, dx, dy, ok: Math.abs(dx) <= tx && Math.abs(dy) <= ty };
    if (best.ok) break;
  }
  return best;
}
// self-check : sujet centré, même rapport → image entière ; sujet au bord d'un cadre extrême → recentré par zoom
assert.deepEqual(cropBox(4000, 3000, 400, 300, 0.5, 0.5), { left: 0, top: 0, width: 4000, height: 3000, z: 1, dx: 0, dy: 0, ok: true });
assert.ok(cropBox(6000, 4000, 1600, 900, 0.3, 0.4, 0, [0.5, 1.8]).ok);

async function render(id, fx, fy, wFrac, tw, th, slot) {
  const file = await source(id);
  const m = await sharp(file).metadata();
  const b = cropBox(m.width, m.height, tw, th, fx, fy, wFrac, slot);
  if (!b.ok) console.warn(`  ! ${id} → ${tw}x${th} : sujet décentré (${b.dx.toFixed(2)}, ${b.dy.toFixed(2)})`);
  return { pipe: sharp(file).extract({ left: b.left, top: b.top, width: b.width, height: b.height }).resize(tw, th, { fit: 'fill' }), b };
}

const encode = (pipe, file) => (/\.webp$/.test(file) ? pipe.webp({ quality: 80 }) : pipe.jpeg({ quality: 82, mozjpeg: true })).toFile(file);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const report = [];

// 1. photos
const ONLY = arg('only')?.split(',');
for (const [target, [id, fx, fy, wFrac]] of Object.entries(PHOTOS)) {
  if (ONLY && !ONLY.some((k) => target.startsWith(k))) continue;
  const out = target.replace(/\.png$/, '.jpg');
  const m = await sharp(fs.readFileSync(path.join(IMG, fs.existsSync(path.join(IMG, target)) ? target : out))).metadata();
  const { pipe, b } = await render(id, fx, fy, wFrac, m.width, m.height, SLOTS[target]);
  await encode(pipe, path.join(IMG, out));
  if (out !== target) fs.rmSync(path.join(IMG, target), { force: true });
  report.push(`${target} ${m.width}x${m.height} ← ${id} [${b.left},${b.top} ${b.width}x${b.height}] z${b.z.toFixed(2)}${b.ok ? '' : ' DÉCENTRÉ'}`);
}

// 2. icône iOS (apple-touch-icon) : le favicon de la charte sur fond blanc
await sharp({ create: { width: 180, height: 180, channels: 4, background: '#ffffff' } })
  .composite([{ input: await sharp('src/app/icon.svg', { density: 300 }).resize(128, 128, { fit: 'contain', background: '#0000' }).toBuffer(), gravity: 'center' }])
  .png().toFile(path.join(IMG, 'eOcgtNAH6AEVa2iRzeqa6k450g.png'));

// 3. vidéos : chaîne de fondus (xfade) entre images fixes, première image = affiche, dernière = retour à l'affiche
function ffmpeg(args) { execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' }); }
if (!process.argv.includes('--no-videos')) {
  const tmp = path.join(CACHE, 'frames'); fs.mkdirSync(tmp, { recursive: true });
  for (const v of VIDEOS) {
    const fps = 30, still = path.join(tmp, v.out + '-0.jpg');
    if (v.first) { const [id, fx, fy] = v.first; const m = await sharp(fs.readFileSync(path.join(IMG, v.poster))).metadata(); await encode((await render(id, fx, fy, 0, m.width, m.height, SLOTS[v.out])).pipe, path.join(IMG, v.poster)); }
    await sharp(fs.readFileSync(path.join(IMG, v.poster))).resize(v.w, v.h, { fit: 'cover' }).jpeg({ quality: 95 }).toFile(still);
    const clips = [{ file: still, dur: v.hold + v.fade }];
    for (const [i, [id, fx, fy]] of (v.stills || []).entries()) {
      const f = path.join(tmp, `${v.out}-${i + 1}.jpg`);
      await (await render(id, fx, fy, 0, v.w, v.h, SLOTS[v.out])).pipe.jpeg({ quality: 95 }).toFile(f);
      clips.push({ file: f, dur: v.hold + v.fade });
    }
    if (v.mov) clips.push({ mov: path.join(SRC, v.mov) });
    clips.push({ file: still, dur: v.fade + 0.04 });
    const inputs = [], pre = [];
    let movDur = 0;
    clips.forEach((c, i) => {
      if (c.mov) {
        movDur = +spawnSync(FFMPEG, ['-hide_banner', '-i', c.mov]).stderr.toString().match(/Duration: (\d+):(\d+):([\d.]+)/)?.slice(1).reduce((a, x) => a * 60 + +x, 0) || 0;
        inputs.push('-i', c.mov);
        // tournée de côté au téléphone : rotation d'un quart de tour, cadrage 4:5 sur la scène
        pre.push(`[${i}:v]transpose=2,crop=1080:1350:0:189,scale=${v.w}:${v.h},fps=${fps},format=yuv420p,setsar=1,setpts=PTS-STARTPTS[c${i}]`);
        c.dur = movDur;
      } else {
        inputs.push('-loop', '1', '-framerate', String(fps), '-t', c.dur.toFixed(3), '-i', c.file);
        pre.push(`[${i}:v]scale=${v.w}:${v.h},fps=${fps},format=yuv420p,setsar=1[c${i}]`);
      }
    });
    let chain = '[c0]', t = clips[0].dur;
    const xf = [];
    for (let i = 1; i < clips.length; i++) {
      const off = t - v.fade, outL = i === clips.length - 1 ? '[vout]' : `[x${i}]`;
      xf.push(`${chain}[c${i}]xfade=transition=fade:duration=${v.fade}:offset=${off.toFixed(3)}${outL}`);
      chain = outL; t = off + clips[i].dur;
    }
    ffmpeg([...inputs, '-filter_complex', [...pre, ...xf].join(';'), '-map', '[vout]', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '27',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(VID, v.out)]);
    report.push(`${v.out} ${v.w}x${v.h} ${t.toFixed(2)} s, ${clips.length} plans, affiche ${v.poster}`);
  }
}

// 4. références : PNG devenus JPEG, affiches distantes de VideoMirror, textes alternatifs
const files = walk('src').filter((f) => /\.(ts|tsx)$/.test(f));
const count = Object.fromEntries(ALTS.map(([o]) => [o, 0]));
for (const f of files) {
  let s = fs.readFileSync(f, 'utf8'); const s0 = s;
  for (const t of Object.keys(PHOTOS).filter((t) => t.endsWith('.png'))) s = s.split(t).join(t.replace(/\.png$/, '.jpg'));
  if (f.includes(path.join('src', 'gen'))) s = s.replace(/https:\/\/framerusercontent\.com\/images\/([A-Za-z0-9]+\.jpg)\?width=\d+&height=\d+/g, (m, n) => (PHOTOS[n] ? '/assets/images/' + n : m));
  for (const [o, n] of ALTS) { const k = s.split(o).length - 1; if (k) { count[o] += k; s = s.split(o).join(n); } }
  if (s !== s0) fs.writeFileSync(f, s);
}
const missing = Object.entries(count).filter(([, k]) => !k).map(([o]) => o);
if (missing.length) console.warn('textes alternatifs non trouvés :', missing);
console.log(report.join('\n'));
console.log(`${Object.keys(PHOTOS).length} photos, ${VIDEOS.length} vidéos, ${ALTS.length - missing.length}/${ALTS.length} textes alternatifs remplacés`);
