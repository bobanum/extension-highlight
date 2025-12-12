export default class Cocktail {
	/**
	 * fonction main : point d'entrée de la classe Cocktail
	 * @param {Object} objCocktail 
	 */
	static main(objCocktail) {
		const app = document.getElementById('app');
		app.appendChild(this.html_card(objCocktail));
		document.title = `Cocktail: ${objCocktail.nom}`;
	}
	/**
	 * function html_card : Génère et retourne le HTML <article> complet de la carte du cocktail
	 * @param {Object} objCocktail 
	 * @returns HTMLArticleElement
	 */
	static html_card(objCocktail) {
		const result = document.createElement('article');
		result.classList.add('card');
		result.appendChild(this.html_header(objCocktail.nom, objCocktail.categorie, objCocktail.alcool, objCocktail.verre));
		result.appendChild(this.html_serviceInfo(objCocktail.serviceInfo));
		result.appendChild(this.html_image(objCocktail.imageSource, 'Photo de ' + objCocktail.nom));
		// *******************************************************************
		// Appeler la fonction html_panneau ici
		result.appendChild(this.html_panneau(objCocktail.ingredients, objCocktail.instructions));
		// *******************************************************************
		result.appendChild(this.html_introduction(objCocktail.introduction));
		result.appendChild(this.html_profil(objCocktail.profil));
		result.appendChild(this.html_histoire(objCocktail.origine, objCocktail.histoire));
		result.appendChild(this.html_nutrition(objCocktail.nutrition));
		return result;
	}
	/**
	 * function html_panneau : Génère et retourne le HTML <div> pour le panneau déroulant des ingrédients et instructions
	 * @param {Array} ingredients Liste des ingrédients
	 * @param {Array} instructions Liste des instructions de préparation
	 * @returns HTMLDivElement
	 */
	static html_panneau(ingredients, instructions) {
		// *******************************************************************
		// À compléter : générer le panneau déroulant avec les ingrédients et instructions
		// *******************************************************************
		const panneau = document.createElement('div');
		panneau.classList.add('panneau');

		const h1 = document.createElement('h1');
		h1.textContent = 'Recette';
		panneau.appendChild(h1);

		const contenuPanneau = document.createElement('div');
		contenuPanneau.classList.add('contenu-panneau');

		contenuPanneau.appendChild(this.html_ingredients(ingredients));
		contenuPanneau.appendChild(this.html_instructions(instructions));

		panneau.appendChild(contenuPanneau);


		panneau.addEventListener('mouseenter', () => {
			panneau.classList.add('visible');
		});

		panneau.addEventListener('mouseleave', () => {
			panneau.classList.remove('visible');
		});

		return panneau;
	}

	/**
	 * function html_ingredients : Génère et retourne le HTML <section> pour la liste des ingrédients
	 * @param {Array} ingredients Liste des ingrédients
	 * @returns HTMLSectionElement
	 */
	static html_ingredients(ingredients) {
		// *******************************************************************
		// À compléter : générer la section des ingrédients
		// *******************************************************************
		const section = document.createElement('section');
		section.id = 'ingredients';

		const h2 = document.createElement('h2');
		h2.textContent = 'Ingrédients';
		section.appendChild(h2);

		const ul = document.createElement('ul');
		ul.classList.add('ingredients');
		if (!ingredients || ingredients.length === 0) {
			const li = document.createElement('li');
			li.textContent = 'Aucun ingrédient spécifié.';
			ul.appendChild(li);
		}
		for (let i = 0; i < ingredients.length; i++) {
			const li = document.createElement('li');
			li.innerHTML = `<span class="name">${ingredients[i][0]}</span> — ${ingredients[i][1]}`;
			ul.appendChild(li);
		}
		section.appendChild(ul);

		return section;
	}

	/**
	 * function html_instructions : Génère et retourne le HTML <section> pour les instructions de préparation
	 * @param {Array<string>} instructions Liste des instructions de préparation
	 * @returns HTMLSectionElement
	 */
	static html_instructions(instructions) {
		// *******************************************************************
		// À compléter : générer la section des instructions de préparation
		// *******************************************************************
		const section = document.createElement('section');
		section.id = 'instructions';

		const h2 = document.createElement('h2');
		h2.textContent = 'Préparation';
		section.appendChild(h2);

		const ol = document.createElement('ol');
		ol.classList.add('etapes');

		for (let i = 0; i < instructions.length; i++) {
			const li = document.createElement('li');
			li.textContent = instructions[i];
			ol.appendChild(li);
		}
		section.appendChild(ol);

		return section;
	}
	/**
	 * function html_header : Génère et retourne le HTML <header> de la carte du cocktail
	 * @param {string} nom Le nom du cocktail
	 * @param {string} categorie La catégorie du cocktail
	 * @param {string} alcool Le type d'alcool du cocktail
	 * @param {string} verre Le type de verre utilisé
	 * @returns HTMLHeaderElement
	 */
	static html_header(nom, categorie, alcool, verre) {
		const resultat = document.createElement('header');
		const h1 = document.createElement('h1');
		h1.textContent = nom;
		resultat.appendChild(h1);
		const divMeta = document.createElement('div');
		divMeta.classList.add('meta');
		resultat.appendChild(divMeta);
		const spanCategorie = document.createElement('span');
		spanCategorie.classList.add('badge');
		spanCategorie.textContent = categorie || "";
		divMeta.appendChild(spanCategorie);
		const spanAlcool = document.createElement('span');
		spanAlcool.classList.add('badge');
		spanAlcool.textContent = alcool || "";
		divMeta.appendChild(spanAlcool);
		const spanVerre = document.createElement('span');
		spanVerre.classList.add('badge');
		spanVerre.textContent = verre || "";
		divMeta.appendChild(spanVerre);
		return resultat;
	}

	/**
	 * function html_infoItem : Génère et retourne le HTML <span> info-item
	 * @param {string} emoji L'emoji à afficher
	 * @param {string} texte Le texte à afficher
	 * @returns HTMLSpanElement
	*/
	// *******************************************************************
	// À compléter : Ajouter la fonction html_infoItem
	// Le contenu se trouve dans la fonction html_serviceInfo (ci-dessous)
	// Ensuite utiliser cette fonction dans html_serviceInfo
	// *******************************************************************
	static html_infoItem(emoji, texte) {
		const span = document.createElement('span');
		span.classList.add('info-item');
		span.textContent = `${emoji} ${texte}`;
		return span;
	}

	/**
	 * function html_serviceInfo : Génère et retourne le HTML <div> pour les informations de service
	 * @param {Object} serviceInfo 
	 * @returns HTMLDivElement
	 */
	static html_serviceInfo(serviceInfo) {
		const resultat = document.createElement('div');
		resultat.classList.add('service-info');

		// *******************************************************************
		// À compléter : Utiliser la fonction html_infoItem à la place
		// *******************************************************************
		resultat.appendChild(this.html_infoItem('⏱️', serviceInfo.temps));

		// *******************************************************************
		// À compléter : Utiliser la fonction html_infoItem à la place
		// *******************************************************************
		resultat.appendChild(this.html_infoItem('👥', serviceInfo.portions));

		// *******************************************************************
		// À compléter : Utiliser la fonction html_infoItem à la place
		// *******************************************************************
		resultat.appendChild(this.html_infoItem('📊', serviceInfo.difficulte));

		// *******************************************************************
		// À compléter : Utiliser la fonction html_infoItem à la place
		// *******************************************************************
		resultat.appendChild(this.html_infoItem('🎉', serviceInfo.occasion));

		return resultat;
	}

	/**
	 * function html_image : Génère et retourne le HTML <figure> pour l'image du cocktail
	 * @param {string} source
	 * @param {string} alt
	 * @returns HTMLFigureElement
	 */
	static html_image(source, alt = "") {
		const resultat = document.createElement('figure');
		resultat.id = 'image';
		resultat.classList.add('photo');
		const img = document.createElement('img');
		img.src = source;
		img.alt = alt;
		resultat.appendChild(img);
		return resultat;
	}
	/**
	 * function html_profil : Génère et retourne le HTML <section> pour le profil gustatif
	 * @param {Object} profil 
	 * @returns HTMLSectionElement
	 */
	static html_profil(profil) {
		const resultat = document.createElement('section');
		resultat.id = 'profil';
		const h2 = document.createElement('h2');
		h2.textContent = 'Profil gustatif';
		resultat.appendChild(h2);
		const div = document.createElement('div');
		div.classList.add('profil-content');
		const caractereDiv = this.html_caractere(profil.caractere);
		div.appendChild(caractereDiv);
		const puissanceDiv = this.html_puissance(profil.puissance);
		div.appendChild(puissanceDiv);
		const saveursDiv = this.html_saveurs(profil.saveurs);
		div.appendChild(saveursDiv);
		resultat.appendChild(div);
		return resultat;
	}
	/**
	 * function html_caractere : Génère et retourne le HTML <div> pour le caractère du profil gustatif
	 * @param {Array<string>} caractere
	 * @returns HTMLDivElement
	 */
	static html_caractere(caractere) {
		const resultat = document.createElement('div');
		resultat.classList.add('profil-tags');
		const strong = document.createElement('strong');
		strong.textContent = 'Caractère : ';
		resultat.appendChild(strong);
		for (let i = 0; i < caractere.length; i++) {
			const span = document.createElement('span');
			span.classList.add('tag');
			span.textContent = caractere[i];
			resultat.appendChild(span);
		}

		return resultat;
	}
	/**
	 * function html_puissance : Génère et retourne le HTML <div> pour la puissance du profil gustatif
	 * @param {string} puissance
	 * @returns HTMLDivElement
	 */
	static html_puissance(puissance) {
		const resultat = document.createElement('div');
		resultat.classList.add('profil-item');
		const strong = document.createElement('strong');
		strong.textContent = 'Puissance : ';
		resultat.appendChild(strong);
		const span = document.createElement('span');
		span.textContent = puissance;
		resultat.appendChild(span);
		return resultat;
	}
	/**
	 * function html_saveurs : Génère et retourne le HTML <div> pour les saveurs du profil gustatif
	 * @param {Array<string>} saveurs
	 * @returns HTMLDivElement
	 */
	static html_saveurs(saveurs) {
		const resultat = document.createElement('div');
		resultat.classList.add('profil-tags');
		const strong = document.createElement('strong');
		strong.textContent = 'Saveurs : ';
		resultat.appendChild(strong);
		for (let i = 0; i < saveurs.length; i++) {
			const span = document.createElement('span');
			span.classList.add('tag', 'saveur');
			span.textContent = saveurs[i];
			resultat.appendChild(span);
		}
		return resultat;
	}
	/**
	 * function html_histoire : Génère et retourne le HTML <section> pour l'histoire du cocktail
	 * @param {string} origine
	 * @param {string} histoire
	 * @returns HTMLSectionElement
	 */
	static html_histoire(origine, histoire) {
		const resultat = document.createElement('section');
		resultat.id = 'histoire';
		const h2 = document.createElement('h2');
		h2.textContent = 'Histoire';
		resultat.appendChild(h2);
		const pOrigine = document.createElement('p');
		pOrigine.classList.add('origine');
		pOrigine.textContent = `🌍 Origine : ${origine}`;
		resultat.appendChild(pOrigine);
		const pHistoire = document.createElement('p');
		pHistoire.textContent = histoire;
		resultat.appendChild(pHistoire);
		return resultat;
	}
	/**
	 * function html_introduction : Génère et retourne le HTML <section> pour l'introduction du cocktail
	 * @param {string} introduction
	 * @returns HTMLSectionElement
	 */
	static html_introduction(introduction) {
		const resultat = document.createElement('section');
		resultat.id = 'introduction';
		const h2 = document.createElement('h2');
		h2.textContent = 'Introduction';
		resultat.appendChild(h2);
		const p = document.createElement('p');
		p.textContent = introduction;
		resultat.appendChild(p);
		return resultat;
	}
	/**
	 * function html_nutrition : Génère et retourne le HTML <section> pour les informations nutritionnelles
	 * @param {Object} nutrition
	 * @returns HTMLSectionElement
	 */
	static html_nutrition(nutrition) {
		const resultat = document.createElement('section');
		resultat.id = 'nutrition';
		const h2 = document.createElement('h2');
		h2.textContent = 'Informations nutritionnelles';
		resultat.appendChild(h2);
		const ul = document.createElement('ul');
		ul.classList.add('nutrition');
		for (const [key, value] of Object.entries(nutrition)) {
			const li = document.createElement('li');
			const strong = document.createElement('strong');
			strong.textContent = key[0].toUpperCase() + key.slice(1) + ': ';
			li.appendChild(strong);
			li.appendChild(document.createTextNode(value));
			ul.appendChild(li);
		}
		resultat.appendChild(ul);
		return resultat;
	}

}