Vision du Projet
L'objectif est de construire une plateforme personnelle centralisant l'ensemble des données du foyer afin de fournir des indicateurs, des statistiques et une aide à la décision basée sur des données réelles.
À terme, cette plateforme devra permettre de :
•	Centraliser les données domotiques.
•	Suivre les consommations (électricité, eau, chauffage, etc.).
•	Analyser les habitudes de vie.
•	Détecter les anomalies et dérives.
•	Produire des tableaux de bord avancés.
•	Aider à prendre des décisions d'amélioration du confort, de la consommation énergétique et de l'organisation du quotidien.
L'objectif final n'est pas uniquement la domotique mais la création d'un véritable système d'aide à la décision personnel.
 
Architecture Prévue
Infrastructure
Utilisation d'un ancien PC portable dédié fonctionnant comme serveur local 24h/24 et 7j/7.
Pourquoi ce choix ?
•	Coût d'acquisition nul.
•	Contrôle total des données.
•	Évolutivité importante.
•	Adapté à un usage personnel.
•	Hébergement de plusieurs applications et bases de données sur une même machine.
Le cloud n'est pas retenu comme solution principale car :
•	Les offres gratuites sont limitées.
•	Les coûts augmentent fortement avec le stockage.
•	Les données personnelles restent hébergées à domicile.
 
Stack Technique Prévisionnelle
Docker
L'ensemble des services sera exécuté dans des conteneurs Docker afin de :
•	Simplifier les déploiements.
•	Faciliter les mises à jour.
•	Garantir la portabilité du projet.
•	Isoler les différents composants.
 
Home Assistant
Rôle :
•	Centralisation des équipements domotiques.
•	Collecte des données des capteurs.
•	Gestion des intégrations.
Exemples :
•	Température.
•	Consommation électrique.
•	Présence.
•	Chauffage.
•	Éclairage.
•	Qualité de l'air.
 
PostgreSQL
Base de données principale pour les données métier structurées.
Exemples :
•	Consommation énergétique.
•	Dépenses.
•	Historique d'évènements.
•	Données utilisateurs.
•	Paramètres applicatifs.
 
InfluxDB
Base de données spécialisée dans les séries temporelles.
Utilisée pour :
•	Températures.
•	Relevés de consommation.
•	Mesures de capteurs.
•	Historisation à haute fréquence.
 
Grafana
Solution de visualisation des données.
Permettra la création de tableaux de bord avancés :
•	Consommation énergétique.
•	Tendances.
•	Comparatifs.
•	Prévisions.
•	Détection d'anomalies.
 
Node-RED
Moteur d'automatisation et d'orchestration.
Exemples :
•	Déclencher des actions selon le prix de l'électricité.
•	Optimiser automatiquement certains équipements.
•	Créer des scénarios sans développement complexe.
 
Gestion du Stockage
Situation actuelle
•	Volume estimé : ~10 Go.
Objectif long terme
•	1 To minimum.
•	Potentiellement plusieurs To selon l'évolution du projet.
Les bases de données ne représentent généralement qu'une faible partie du stockage.
Les éléments les plus consommateurs d'espace seront :
•	Sauvegardes.
•	Historisation longue durée.
•	Images.
•	Vidéos (optionnel).
 
Sauvegardes
Point critique du projet.
La perte du serveur ne doit jamais entraîner la perte de plusieurs années de données.
Mise en place prévue :
Serveur principal
        ↓
Sauvegarde automatique quotidienne
        ↓
Disque dur externe dédié
Configuration minimale recommandée :
•	SSD principal pour le serveur.
•	Disque dur externe de sauvegarde.
•	Sauvegarde automatique quotidienne.
 
Évolutions Futures
Possibilités envisagées :
•	Suivi énergétique détaillé.
•	Analyse des dépenses.
•	Historique des habitudes de vie.
•	Calcul d'économies réalisées.
•	Maintenance prédictive.
•	Détection automatique des anomalies.
•	Prévisions de consommation.
•	Intégration de production solaire.
•	Recommandations personnalisées.
Exemples de questions auxquelles le système devra répondre :
•	Quelle est la consommation réelle par équipement ?
•	Quels équipements coûtent le plus cher à l'usage ?
•	Quel gain a apporté une automatisation ?
•	Quels facteurs expliquent une hausse de consommation ?
•	Quelles actions permettraient de réduire les coûts du foyer ?
 
Principe Directeur
Construire progressivement une plateforme personnelle de collecte, d'analyse et d'aide à la décision basée sur les données réelles du foyer, tout en conservant la maîtrise complète de l'infrastructure, du stockage et des données.
