# README - Warehouse AMR

## Approche générale
J'ai commencé par faire bouger le robot, puis lui faire prendre une palette, avant de le faire aller vers sa cible (la sortie).

## Navigation

### Stratégie de déplacement
J'ai choisi une priorité au plus grand écart, en privilégiant l'axe X.

### Gestion du mur central
Grâce au type de cellule, on peut savoir ce que contient une case.
A chaque itération, on vérifie s'il y a un mur dans la direction voulue.
Si le robot arrive contre un mur, on regarde les cases adjacentes en haut et en bas pour trouver un "trou" ; si on n'en trouve pas et qu'on peut aller vers le haut, le robot y va.

## Axes d'amélioration
On pourrait comparer la position de la cible pour savoir s'il faut aller vers le haut ou vers le bas lorsque le robot est contre un mur, plutôt que de toujours privilégier le haut.

## Bonus batterie
Fait : le robot s'arrête lorsqu'il n'a plus de batterie et essaye de se recharger quand il arrive a 15%

## Bugs rencontrés en cours de route
J'ai eu plusieurs fois des cas de boucle infinie quand j'utilisais un while.
Ensuite j'ai eu des cas particuliers quand j'avais une palette pleine à droite et un mur à gauche, ce qui me donnait une boucle infinie également.
