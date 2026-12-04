// Lit les messages JSON de cargo (--message-format json) sur l'entrée standard, pour rust/compiler.sh.
//
// Usage : node messages-cargo.mjs erreurs <projet>   le rendu complet de rustc pour le code de l'apprenant
//         node messages-cargo.mjs tests <projet>     « nom<TAB>binaire » pour chaque binaire de tests produit
//
// <projet> est le dossier du Cargo.toml : seuls les messages de ce paquet comptent, pas ceux des dépendances
// (les crates corrigés de correctifs/ sont aussi des dépendances locales, dans des sous-dossiers).
import { readFileSync } from 'node:fs';

const [mode, projet] = process.argv.slice(2);
const paquet = `path+file://${projet}#`;
const messages = readFileSync(0, 'utf8').split('\n').flatMap((ligne) => {
	if (!ligne.startsWith('{')) return [];
	try {
		return [JSON.parse(ligne)];
	} catch {
		return [];
	}
}).filter((m) => m.package_id?.startsWith(paquet));

if (mode === 'erreurs') {
	for (const m of messages) {
		if (m.reason !== 'compiler-message' || !m.message?.rendered) continue;
		// Le rendu « human » de rustc, sans couleur : les « help: » et « note: » y sont, c'est ce qui aide l'apprenant.
		// Sauf les notes qui renvoient à un fichier du serveur, que l'apprenant ne peut pas ouvrir.
		const rendu = m.message.rendered.split('\n')
			.filter((l) => !/= note: the full name for the type has been written to |= note: consider using `--verbose` to print the full type name/.test(l))
			.join('\n');
		process.stdout.write(rendu.endsWith('\n') ? rendu : `${rendu}\n`);
	}
} else if (mode === 'tests') {
	for (const m of messages) {
		if (m.reason === 'compiler-artifact' && m.executable && m.target.kind.includes('test')) console.log(`${m.target.name}\t${m.executable}`);
	}
} else {
	console.error(`Mode inconnu : ${mode}`);
	process.exit(2);
}
