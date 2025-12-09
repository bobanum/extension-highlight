# Demande 1

J'aimerais créer une extension vscode qui surlignera des éléments d'un code pour l'évaluation de mes élèves

L'extension lira un json à la racine du dossier et surlignera en fonction du fichier ouvert

Voici un exemple de json: 
{
    "file_js_global": {
        "extension": ".js|.ts",
        "pattern": ".*",
        "exclude": ["node_modules/.*", "dist/.*"],
        "directory": "src/.*",
        "depth": 3,
        "rules": {
            "conditionals": {
                "name": "Conditionals",
                "pattern": "^(\\s*)(if|else if|else|switch)\\b(.*)$",
                "flags": "gm",
                "decoration": {
                    "backgroundColor": "rgba(255,0,0,0.3)",
                    "border": "1px solid red",
                    "borderRadius": "4px"
                }
            }
        },
    }
    "file_js_index": {
        "pattern": "index.js",
        "directory": "src/.*",
        "rules": {
            "while": {
                "name": "Conditionals",
                "pattern": "^(\\s*)(if|else if|else|switch)\\b(.*)$",
                "flags": "gm",
                "decoration": "file_js_global/rules/conditionals"
            },
            "conditionals": "file_js_global/rules"
        },
    }
    "file_css": {
        "extension": ".css",
        "pattern": ".css",
        "exclude": ["node_modules/.*", "dist/.*"],
        "directory": "css/.*",
        "depth": 2,
        "rules": {
            "important": {
                "name": "!important Declarations",
                "pattern": "!important",
                "flags": "gm",
                "decoration": {
                    "backgroundColor": "rgba(0,0,255,0.3)",
                    "border": "1px solid blue",
                    "borderRadius": "4px"
                }
            }
        },
    }
}
The extension should read this json file at the root of the workspace, and when a file is opened, it should check if the file matches any of the patterns defined in the json. If a match is found, it should apply the corresponding decorations to the matched patterns in the opened file.

Also, the extension should allow to add new rules dynamically through a command palette command, which will prompt the user for the necessary details (file pattern, rule name, regex pattern, decoration options) and update the json file accordingly.


# Demande 2

-   Fais en sorte que les patterns puissent être dans un array.
-   Fais en sorte que lorsque le pattern contient des parenthèses capturantes, seules les parties capturées soient surlignées.

# Demande 3

-   Ajoute une icone dans la barre d'activité de VS Code pour activer ou désactiver le surlignage globalement.
-   Fais en sorte que création d'une nouvelle règle via la palette de commande remplisse automatiquement les champs avec des valeurs par défaut basées sur le fichier actuellement ouvert et le texte sélectionné (par exemple, l'extension du fichier, le répertoire, etc.).
-   Lors de la création d'une règle, crée une décoration aléatoire. Les couleurs devraient être générée s de manière à être visibles (par exemple, éviter les couleurs trop claires ou trop proches du blanc). 

# Demande 4

-   Mets le fichier de config dans le dossier .vscode et ajoute dans le settings.json une option pour spécifier un chemin personnalisé pour le fichier de configuration.
-   Change le nom par défaut d'une règle nouvellement créée pour être un 'slug' du texte sélectionné.
-   Fait afficher le 'name' au lieu de la clé de la règle dans le panneau.
-   Augmente la fonctionnalité du panneau pour permettre la gestion (ajout, modification, suppression) des règles de surlignage directement depuis l'interface utilisateur de VS Code, sans avoir à éditer manuellement le fichier JSON.
-   Ajoute la possibilité de désactiver temporairement des règles spécifiques via le panneau de gestion des règles, sans les supprimer du fichier de configuration.
-   Utilise icon.svg comme icône de l'extension.